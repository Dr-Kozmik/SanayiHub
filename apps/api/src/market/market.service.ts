import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { requireCompany, visibleCompanies, type Actor } from '../auth/actor.js';
import { audit } from '../common/audit.js';
import { DbService } from '../db.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MatchingService } from '../matching/matching.service.js';

const include = {
  material: { select: { id: true, name: true, category: true } },
  company: { select: { id: true, name: true, zoneId: true, origin: true } },
} as const;
export type ListingInput = Omit<Prisma.ListingUncheckedCreateInput, 'companyId' | 'origin' | 'status' | 'reservedQuantity' | 'id' | 'externalId'>;

@Injectable()
export class MarketService {
  constructor(private readonly db: DbService, private readonly matching: MatchingService) {}

  /** Ad araması; Türkçe büyük/küçük harf farkı PostgreSQL ILIKE ile, kısa liste. */
  materials(search: string) {
    return this.db.material.findMany({
      where: search ? { name: { contains: search, mode: 'insensitive' } } : {}, orderBy: [{ origin: 'asc' }, { name: 'asc' }], take: 30,
    });
  }

  async listings(actor: Actor, q: { zoneId?: string; kind?: 'SUPPLY' | 'NEED'; search?: string; materialId?: string; mine?: boolean; page: number; pageSize: number }) {
    const where: Prisma.ListingWhereInput = {
      AND: [
        q.mine ? { companyId: requireCompany(actor) } : { status: 'ACTIVE', reservedQuantity: { lt: this.db.listing.fields.quantity }, company: { AND: [visibleCompanies(actor), q.zoneId ? { zoneId: q.zoneId } : {}] } },
        q.kind ? { kind: q.kind } : {},
        q.materialId ? { materialId: q.materialId } : {},
        q.search ? { OR: [{ title: { contains: q.search, mode: 'insensitive' } }, { material: { name: { contains: q.search, mode: 'insensitive' } } }] } : {},
      ],
    };
    const [total, items] = await Promise.all([
      this.db.listing.count({ where }),
      this.db.listing.findMany({ where, include, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    ]);
    return { total, page: q.page, pageSize: q.pageSize, items };
  }

  async listing(actor: Actor, id: string) {
    const row = await this.db.listing.findFirst({
      where: { id, OR: [{ companyId: actor.companyId ?? '00000000-0000-0000-0000-000000000000' }, { status: 'ACTIVE', company: visibleCompanies(actor) }] }, include,
    });
    if (!row) throw new NotFoundException('İlan bulunamadı');
    return { ...row, isOwn: row.companyId === actor.companyId };
  }

  private async assertPublishable(companyId: string) {
    const company = await this.db.company.findUniqueOrThrow({ where: { id: companyId }, select: { status: true } });
    if (company.status !== 'ACTIVE') throw new ConflictException('Firmanız bölge yönetimi onayından sonra ilan yayınlayabilir. İlanı taslak olarak kaydedebilirsiniz.');
  }

  async create(actor: Actor, data: ListingInput, publish: boolean) {
    const companyId = requireCompany(actor);
    if (publish) await this.assertPublishable(companyId);
    if (!(await this.db.material.findUnique({ where: { id: data.materialId } }))) throw new NotFoundException('Malzeme bulunamadı');
    // Sentetik firmanın kaydı da sentetiktir; demo etiketi kaybolmaz.
    const { origin } = await this.db.company.findUniqueOrThrow({ where: { id: companyId }, select: { origin: true } });
    const row = await this.db.$transaction(async (tx) => {
      const created = await tx.listing.create({ data: { ...data, companyId, origin: origin === 'DEMO' ? 'DEMO' : 'USER', status: publish ? 'ACTIVE' : 'DRAFT' } });
      await audit(tx, actor, 'listing.create', created.id);
      return created;
    });
    await this.matching.recompute(row.id);
    return row;
  }

  async update(actor: Actor, id: string, data: Partial<ListingInput> & { status?: 'DRAFT' | 'ACTIVE' | 'CLOSED' }) {
    const companyId = requireCompany(actor);
    const current = await this.db.listing.findFirst({ where: { id, companyId } });
    if (!current) throw new NotFoundException('İlan bulunamadı');
    if (data.status === 'ACTIVE') await this.assertPublishable(companyId);
    if (data.quantity !== undefined && current.reservedQuantity.gt(data.quantity as string)) throw new ConflictException('Miktar, anlaşmaya bağlanmış miktarın altına inemez');
    if (data.unit && data.unit !== current.unit && (await this.db.offer.count({ where: { listingId: id, status: { in: ['PENDING', 'ACCEPTED'] } } })))
      throw new ConflictException('Açık teklif varken birim değiştirilemez');
    const from = data.availableFrom === undefined ? current.availableFrom : data.availableFrom;
    const until = data.availableUntil === undefined ? current.availableUntil : data.availableUntil;
    if (from && until && new Date(from) > new Date(until)) throw new ConflictException('Bitiş tarihi başlangıçtan önce olamaz');
    const row = await this.db.$transaction(async (tx) => {
      const updated = await tx.listing.update({ where: { id }, data });
      await audit(tx, actor, 'listing.update', id);
      return updated;
    });
    await this.matching.recompute(id);
    return row;
  }
}
