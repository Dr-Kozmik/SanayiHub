import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { requireCompany, requireCompanyAdmin, visibleCompanies, type Actor } from '../auth/actor.js';
import { audit } from '../common/audit.js';
import { DbService } from '../db.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MatchingService } from '../matching/matching.service.js';

function validateTrade(type: string, price: number, terms?: string | null) {
  if ((type === 'BARTER') !== !!terms || (type === 'SALE' ? price <= 0 : price !== 0))
    throw new BadRequestException('Satışta pozitif tutar, bedelsiz devirde sıfır, takasta sıfır ve karşılık şartı girin');
}

type Tx = Prisma.TransactionClient;
const include = {
  listing: { select: { id: true, title: true, kind: true, legalClass: true, origin: true, material: { select: { id: true, name: true } }, companyId: true } },
  agreement: { include: { shipment: true, impact: true } },
} as const;
const preferenceFields = { notifyMatches: true, notifyMessages: true, notifyLogistics: true } as const;
export async function notify(tx: Tx, companyId: string, text: string, link: string, preference?: 'notifyMessages' | 'notifyLogistics') {
  if (preference && !(await tx.company.findUniqueOrThrow({ where: { id: companyId }, select: preferenceFields }))[preference]) return;
  await tx.notification.create({ data: { companyId, text, link } });
}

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
      where: { id, ...this.party(companyId) }, include: { ...include, revisions: { orderBy: { version: 'asc' } }, messages: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50 } },
    });
    if (!row) throw new NotFoundException('Teklif bulunamadı');
    row.messages.reverse();
    const [named] = await this.names([row]);
    return { ...named!, myTurn: row.status === 'PENDING' && row.turnCompanyId === companyId, canDecide: actor.isCompanyAdmin };
  }

  async create(actor: Actor, input: { listingId: string; quantity: string; unitPriceMinor: number; barterTerms?: string; message?: string }, idempotencyKey: string) {
    const companyId = requireCompany(actor);
    const key = { createdById_idempotencyKey: { createdById: actor.userId, idempotencyKey } };
    const replay = async () => {
      const row = await this.db.offer.findUnique({ where: key, include: { revisions: { where: { version: 1 } } } });
      const first = row?.revisions[0];
      if (row && (first?.byCompanyId !== companyId || first.barterTerms !== (input.barterTerms ?? null) || row.listingId !== input.listingId || !first?.quantity.equals(input.quantity) || first.unitPriceMinor !== input.unitPriceMinor))
        throw new ConflictException('Bu işlem anahtarı farklı bir teklif için kullanılmış');
      return row;
    };
    const previous = await replay();
    if (previous) return previous;
    const own = await this.db.company.findUniqueOrThrow({ where: { id: companyId }, select: { status: true, name: true } });
    if (own.status !== 'ACTIVE') throw new ConflictException('Firmanız onaylandıktan sonra teklif verebilir');
    const listing = await this.db.listing.findFirst({ where: { id: input.listingId, status: 'ACTIVE', company: visibleCompanies(actor) } });
    if (!listing) throw new NotFoundException('İlan bulunamadı');
    if (listing.origin === 'RESEARCH' || !await this.db.company.count({ where: { id: listing.companyId, status: 'ACTIVE', OR: [{ origin: { not: 'RESEARCH' } }, { memberships: { some: { role: 'COMPANY_ADMIN' } } }] } }))
      throw new ConflictException('Doğrulanmamış araştırma kaydına teklif verilemez');
    validateTrade(listing.tradeType, input.unitPriceMinor, input.barterTerms);
    if (listing.companyId === companyId) throw new BadRequestException('Kendi ilanınıza teklif veremezsiniz');
    if (listing.quantity.minus(listing.reservedQuantity).lt(input.quantity)) throw new ConflictException('Talep edilen miktar kalan miktarı aşıyor');
    const [sellerId, buyerId] = listing.kind === 'SUPPLY' ? [listing.companyId, companyId] : [companyId, listing.companyId];
    const terms = { barterTerms: input.barterTerms, quantity: input.quantity, unitPriceMinor: input.unitPriceMinor };
    try {
      return await this.db.$transaction(async (tx) => {
        const [locked] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Listing" WHERE id = ${listing.id}::uuid AND "updatedAt" = ${listing.updatedAt} FOR SHARE`;
        if (!locked) throw new ConflictException('İlan değişti, sayfayı yenileyin');
        const offer = await tx.offer.create({
          data: {
            tradeType: listing.tradeType, listingId: listing.id, sellerId, buyerId, createdById: actor.userId, turnCompanyId: listing.companyId, ...terms, unit: listing.unit, currency: listing.currency, idempotencyKey,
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
  async decide(actor: Actor, id: string, input: { action: 'counter' | 'accept' | 'reject' | 'withdraw'; version: number; quantity?: string; unitPriceMinor?: number; barterTerms?: string }) {
    const companyId = requireCompanyAdmin(actor);
    const offer = await this.db.offer.findFirst({ where: { id, ...this.party(companyId) }, include: { listing: true } });
    if (!offer) throw new NotFoundException('Teklif bulunamadı');
    const other = offer.sellerId === companyId ? offer.buyerId : offer.sellerId;
    const withdrawing = input.action === 'withdraw';
    if (offer.status !== 'PENDING') throw new ConflictException('Teklif sonuçlanmış');
    if (withdrawing ? offer.turnCompanyId === companyId : offer.turnCompanyId !== companyId)
      throw new ConflictException(withdrawing ? 'Sıra sizde: geri çekmek yerine reddedebilirsiniz' : 'Karar sırası karşı tarafta');
    if (input.action === 'counter') validateTrade(offer.tradeType, input.unitPriceMinor!, input.barterTerms);
    const terms = { barterTerms: input.barterTerms ?? null, quantity: input.quantity ?? offer.quantity, unitPriceMinor: input.unitPriceMinor ?? offer.unitPriceMinor };
    await this.db.$transaction(async (tx) => {
      if ((input.action === 'accept' || input.action === 'counter') &&
          (await tx.company.count({ where: { id: { in: [companyId, other] }, status: 'ACTIVE' } })) !== 2)
        throw new ConflictException('İşlem için iki firma da etkin olmalı');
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
      await tx.offer.update({ where: { id }, data: { updatedAt: new Date() } });
      const row = await tx.message.create({ data: { offerId: id, companyId, userId: actor.userId, body } });
      await notify(tx, offer.sellerId === companyId ? offer.buyerId : offer.sellerId, `"${offer.listing.title}" hakkında yeni mesaj`, `/operasyonlar/teklif/${id}`, 'notifyMessages');
      return row;
    });
  }

  async threads(actor: Actor, { page, pageSize, search }: { page: number; pageSize: number; search?: string }) {
    const companyId = requireCompany(actor);
    const where: Prisma.OfferWhereInput = this.party(companyId);
    if (search) {
      const contains = { contains: search, mode: 'insensitive' as const };
      const parties = await this.db.company.findMany({ where: { name: contains, id: { not: companyId } }, select: { id: true } });
      const ids = parties.map((p) => p.id);
      where.AND = [{ OR: [{ sellerId: { in: ids } }, { buyerId: { in: ids } }, { listing: { title: contains } }, { messages: { some: { body: contains } } }] }];
    }
    const [total, rows] = await Promise.all([
      this.db.offer.count({ where }),
      this.db.offer.findMany({
        where, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * pageSize, take: pageSize,
        select: {
          id: true, updatedAt: true, sellerId: true, buyerId: true, listing: { select: { id: true, title: true } },
          messages: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1, select: { body: true, createdAt: true } },
          _count: { select: { messages: { where: { companyId: { not: companyId }, reads: { none: { userId: actor.userId } } } } } },
        },
      }),
    ]);
    const items = (await this.names(rows)).map((r) => ({
      id: r.id, listing: r.listing, counterparty: r.sellerId === companyId ? r.buyer : r.seller,
      latest: r.messages[0] ?? null, unread: r._count.messages, updatedAt: r.updatedAt,
    }));
    return { page, pageSize, total, items };
  }

  private async assertThread(actor: Actor, id: string) {
    const companyId = requireCompany(actor);
    if (!await this.db.offer.count({ where: { id, ...this.party(companyId) } })) throw new NotFoundException('Teklif bulunamadı');
    return companyId;
  }

  async history(actor: Actor, offerId: string, { page, pageSize }: { page: number; pageSize: number }) {
    await this.assertThread(actor, offerId);
    const where = { offerId };
    const [total, items] = await Promise.all([
      this.db.message.count({ where }),
      this.db.message.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize,
        select: { id: true, companyId: true, body: true, createdAt: true } }),
    ]);
    return { total, page, pageSize, items: items.reverse() };
  }

  async read(actor: Actor, offerId: string, ids: string[]) {
    const companyId = await this.assertThread(actor, offerId);
    const messages = await this.db.message.findMany({ where: { offerId, id: { in: ids }, companyId: { not: companyId } }, select: { id: true } });
    return this.db.messageRead.createMany({ data: messages.map(({ id }) => ({ userId: actor.userId, messageId: id })), skipDuplicates: true });
  }

  preferences(actor: Actor, data: { notifyMatches: boolean; notifyMessages: boolean; notifyLogistics: boolean }) {
    return this.db.company.update({ where: { id: requireCompanyAdmin(actor) }, data, select: preferenceFields });
  }

  async notifications(actor: Actor) {
    if (!actor.companyId) return { unread: 0, items: [] };
    const where = { companyId: actor.companyId };
    const [unread, items] = await Promise.all([
      this.db.notification.count({ where: { ...where, readAt: null } }), this.db.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    const preferences = await this.db.company.findUniqueOrThrow({ where: { id: actor.companyId }, select: preferenceFields });
    return { unread, items, preferences };
  }
  async readAll(actor: Actor) {
    await this.db.notification.updateMany({ where: { companyId: requireCompany(actor), readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  }
}
