import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { requireCompany, requireCompanyAdmin, visibleCompanies, type Actor } from '../auth/actor.js';
import { audit } from '../common/audit.js';
import { DbService } from '../db.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MatchingService } from '../matching/matching.service.js';

type Tx = Prisma.TransactionClient;
const include = {
  listing: { select: { id: true, title: true, kind: true, legalClass: true, origin: true, material: { select: { id: true, name: true } }, companyId: true } },
  agreement: { include: { shipment: true, impact: true } },
} as const;
export const notify = (tx: Tx, companyId: string, text: string, link: string) => tx.notification.create({ data: { companyId, text, link } });

@Injectable()
export class DealsService {
  constructor(private readonly db: DbService, private readonly matching: MatchingService) {}

  private party = (companyId: string): Prisma.OfferWhereInput => ({ OR: [{ sellerId: companyId }, { buyerId: companyId }] });
  private async names<T extends { sellerId: string; buyerId: string }>(rows: T[]) {
    const ids = [...new Set(rows.flatMap((r) => [r.sellerId, r.buyerId]))];
    const map = new Map((await this.db.company.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((c) => [c.id, c]));
    return rows.map((r) => ({ ...r, seller: map.get(r.sellerId)!, buyer: map.get(r.buyerId)! }));
  }

  async list(actor: Actor) {
    const companyId = requireCompany(actor);
    const rows = await this.db.offer.findMany({ where: this.party(companyId), include, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], take: 100 });
    return (await this.names(rows)).map((r) => ({ ...r, myTurn: r.status === 'PENDING' && r.turnCompanyId === companyId }));
  }
  async one(actor: Actor, id: string) {
    const companyId = requireCompany(actor);
    const row = await this.db.offer.findFirst({
      where: { id, ...this.party(companyId) }, include: { ...include, revisions: { orderBy: { version: 'asc' } }, messages: { orderBy: { createdAt: 'asc' }, take: 200 } },
    });
    if (!row) throw new NotFoundException('Teklif bulunamadı');
    const [named] = await this.names([row]);
    return { ...named!, myTurn: row.status === 'PENDING' && row.turnCompanyId === companyId, canDecide: actor.isCompanyAdmin };
  }

  async create(actor: Actor, input: { listingId: string; quantity: string; unitPriceMinor: number; message?: string }, idempotencyKey: string) {
    const companyId = requireCompany(actor);
    const key = { createdById_idempotencyKey: { createdById: actor.userId, idempotencyKey } };
    const replay = async () => {
      const row = await this.db.offer.findUnique({ where: key, include: { revisions: { where: { version: 1 } } } });
      const first = row?.revisions[0];
      if (row && (row.listingId !== input.listingId || !first?.quantity.equals(input.quantity) || first.unitPriceMinor !== input.unitPriceMinor))
        throw new ConflictException('Bu işlem anahtarı farklı bir teklif için kullanılmış');
      return row;
    };
    const previous = await replay();
    if (previous) return previous;
    const own = await this.db.company.findUniqueOrThrow({ where: { id: companyId }, select: { status: true, name: true } });
    if (own.status !== 'ACTIVE') throw new ConflictException('Firmanız onaylandıktan sonra teklif verebilir');
    const listing = await this.db.listing.findFirst({ where: { id: input.listingId, status: 'ACTIVE', company: visibleCompanies(actor) } });
    if (!listing) throw new NotFoundException('İlan bulunamadı');
    if (listing.companyId === companyId) throw new BadRequestException('Kendi ilanınıza teklif veremezsiniz');
    if (listing.quantity.minus(listing.reservedQuantity).lt(input.quantity)) throw new ConflictException('Talep edilen miktar kalan miktarı aşıyor');
    const [sellerId, buyerId] = listing.kind === 'SUPPLY' ? [listing.companyId, companyId] : [companyId, listing.companyId];
    const terms = { quantity: input.quantity, unitPriceMinor: input.unitPriceMinor };
    try {
      return await this.db.$transaction(async (tx) => {
        const offer = await tx.offer.create({
          data: {
            listingId: listing.id, sellerId, buyerId, createdById: actor.userId, turnCompanyId: listing.companyId, ...terms, unit: listing.unit, currency: listing.currency, idempotencyKey,
            revisions: { create: { version: 1, byCompanyId: companyId, ...terms } },
            ...(input.message ? { messages: { create: { companyId, userId: actor.userId, body: input.message } } } : {}),
          },
        });
        await notify(tx, listing.companyId, `${own.name} "${listing.title}" ilanına teklif verdi`, `/operasyonlar/teklif/${offer.id}`);
        await audit(tx, actor, 'offer.create', offer.id);
        return offer;
      });
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const row = await replay();
      if (row) return row;
      throw error;
    }
  }

  /** Durum geçişi sürüm koşuluyla tek satırda yapılır; eşzamanlı kararların yalnız biri başarılı olur. */
  async decide(actor: Actor, id: string, input: { action: 'counter' | 'accept' | 'reject' | 'withdraw'; version: number; quantity?: string; unitPriceMinor?: number }) {
    const companyId = requireCompanyAdmin(actor);
    const offer = await this.db.offer.findFirst({ where: { id, ...this.party(companyId) }, include: { listing: true } });
    if (!offer) throw new NotFoundException('Teklif bulunamadı');
    const other = offer.sellerId === companyId ? offer.buyerId : offer.sellerId;
    const withdrawing = input.action === 'withdraw';
    if (offer.status !== 'PENDING') throw new ConflictException('Teklif sonuçlanmış');
    if (withdrawing ? offer.turnCompanyId === companyId : offer.turnCompanyId !== companyId)
      throw new ConflictException(withdrawing ? 'Sıra sizde: geri çekmek yerine reddedebilirsiniz' : 'Karar sırası karşı tarafta');
    const terms = { quantity: input.quantity ?? offer.quantity, unitPriceMinor: input.unitPriceMinor ?? offer.unitPriceMinor };
    await this.db.$transaction(async (tx) => {
      const data: Prisma.OfferUpdateManyMutationInput & { turnCompanyId?: string } =
        input.action === 'counter' ? { ...terms, turnCompanyId: other, version: { increment: 1 } }
          : { status: ({ accept: 'ACCEPTED', reject: 'REJECTED', withdraw: 'WITHDRAWN' } as const)[input.action], version: { increment: 1 } };
      const { count } = await tx.offer.updateMany({ where: { id, status: 'PENDING', version: input.version, turnCompanyId: offer.turnCompanyId }, data });
      if (!count) throw new ConflictException('Teklif bu arada değişti; sayfayı yenileyin');
      if (input.action === 'counter') {
        if (offer.listing.quantity.minus(offer.listing.reservedQuantity).lt(terms.quantity)) throw new ConflictException('Miktar kalan miktarı aşıyor');
        await tx.offerRevision.create({ data: { offerId: id, version: input.version + 1, byCompanyId: companyId, ...terms } });
      }
      if (input.action === 'accept') {
        const reserved = await tx.$executeRaw`UPDATE "Listing" SET "reservedQuantity" = "reservedQuantity" + ${offer.quantity}, "updatedAt" = now()
          WHERE id = ${offer.listingId}::uuid AND status = 'ACTIVE' AND "reservedQuantity" + ${offer.quantity} <= quantity`;
        if (!reserved) throw new ConflictException('İlanda yeterli miktar kalmadı');
        await tx.agreement.create({ data: { offerId: id } });
      }
      const label = { counter: 'karşı teklif verdi', accept: 'teklifi kabul etti', reject: 'teklifi reddetti', withdraw: 'teklifini geri çekti' }[input.action];
      await notify(tx, other, `"${offer.listing.title}": karşı taraf ${label}`, `/operasyonlar/teklif/${id}`);
      await audit(tx, actor, `offer.${input.action}`, id);
    });
    if (input.action === 'accept') await this.matching.recompute(offer.listingId);
    return this.one(actor, id);
  }

  async message(actor: Actor, id: string, body: string) {
    const companyId = requireCompany(actor);
    const offer = await this.db.offer.findFirst({ where: { id, ...this.party(companyId) }, include: { listing: { select: { title: true } } } });
    if (!offer) throw new NotFoundException('Teklif bulunamadı');
    return this.db.$transaction(async (tx) => {
      const row = await tx.message.create({ data: { offerId: id, companyId, userId: actor.userId, body } });
      await notify(tx, offer.sellerId === companyId ? offer.buyerId : offer.sellerId, `"${offer.listing.title}" hakkında yeni mesaj`, `/operasyonlar/teklif/${id}`);
      return row;
    });
  }

  async notifications(actor: Actor) {
    if (!actor.companyId) return { unread: 0, items: [] };
    const where = { companyId: actor.companyId };
    const [unread, items] = await Promise.all([
      this.db.notification.count({ where: { ...where, readAt: null } }), this.db.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    return { unread, items };
  }
  async readAll(actor: Actor) {
    await this.db.notification.updateMany({ where: { companyId: requireCompany(actor), readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  }
}
