import type { ListingQuery } from './market.controller.js';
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

  async listings(actor: Actor, q: ListingQuery) {
    const where: Prisma.ListingWhereInput = {
      AND: [
        q.mine ? { companyId: requireCompany(actor) } : { status: 'ACTIVE', reservedQuantity: { lt: this.db.listing.fields.quantity }, company: { AND: [visibleCompanies(actor), q.zoneId ? { zoneId: q.zoneId } : {}] } },
        q.saved === 'true' ? { favorites: { some: { userId: actor.userId } } } : {},
        { tradeType: q.tradeType, resourceType: q.resourceType, origin: q.origin },
        q.sector ? { company: { sector: { contains: q.sector, mode: 'insensitive' } } } : {},
        q.grade ? { OR: [{ grade: { equals: q.grade, mode: 'insensitive' } }, { acceptedGrades: { has: q.grade } }] } : {},
        q.maxTry ? { currency: 'TRY', tradeType: 'SALE', unitPriceMinor: { lte: q.maxTry } } : {},
        q.available ? { AND: [{ OR: [{ availableFrom: null }, { availableFrom: { lte: q.available } }] },
          { OR: [{ availableUntil: null }, { availableUntil: { gte: q.available } }] }] } : {},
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
    const favorite = await this.db.listingFavorite.findUnique({ where: { userId_listingId: { userId: actor.userId, listingId: id } } });
    return { ...row, saved: !!favorite, isOwn: row.companyId === actor.companyId };
  }

  async favorite(actor: Actor, listingId: string, saved: boolean) {
    const data = { userId: actor.userId, listingId };
    if (saved) {
      await this.listing(actor, listingId);
      await this.db.listingFavorite.upsert({ where: { userId_listingId: data }, create: data, update: {} });
    } else await this.db.listingFavorite.deleteMany({ where: data });
    return { saved };
  }

  private validateTerms({ tradeType = 'SALE', unitPriceMinor: price, barterTerms }: Pick<ListingInput, 'tradeType' | 'unitPriceMinor' | 'barterTerms'>) {
    if ((tradeType === 'BARTER') !== !!barterTerms) throw new ConflictException('Yalnız takasta karşılık şartı zorunludur');
    if (tradeType === 'SALE' ? price === 0 : price !== 0)
      throw new ConflictException('Satış fiyatı pozitif veya belirsiz, takas ve bedelsiz devir fiyatı sıfır olmalı');
  }

  private async assertPublishable(companyId: string) {
    const company = await this.db.company.findUniqueOrThrow({ where: { id: companyId }, select: { status: true } });
    if (company.status !== 'ACTIVE') throw new ConflictException('Firmanız bölge yönetimi onayından sonra ilan yayınlayabilir. İlanı taslak olarak kaydedebilirsiniz.');
  }

  async create(actor: Actor, data: ListingInput, publish: boolean) {
    const companyId = requireCompany(actor);
    this.validateTerms(data);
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
    this.validateTerms({ ...current, ...data });
    const from = data.availableFrom === undefined ? current.availableFrom : data.availableFrom;
    const until = data.availableUntil === undefined ? current.availableUntil : data.availableUntil;
    if (from && until && new Date(from) > new Date(until)) throw new ConflictException('Bitiş tarihi başlangıçtan önce olamaz');
    const row = await this.db.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Listing" WHERE id = ${id}::uuid AND "updatedAt" = ${current.updatedAt} FOR UPDATE`;
      if (!locked) throw new ConflictException('İlan değişti, sayfayı yenileyin');
      const changed = (['unit', 'currency', 'tradeType', 'barterTerms', 'materialId', 'legalClass', 'lot', 'grade', 'resourceType'] as const)
        .some((field) => data[field] !== undefined && data[field] !== current[field]);
      if (changed && await tx.offer.count({ where: { listingId: id, status: { in: ['PENDING', 'ACCEPTED'] } } }))
        throw new ConflictException('Açık teklif veya anlaşma varken işlem ve ürün koşulları değiştirilemez');
      const updated = await tx.listing.update({ where: { id }, data });
      await audit(tx, actor, 'listing.update', id);
      return updated;
    });
    await this.matching.recompute(id);
    return row;
  }
}
