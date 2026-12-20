import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { managesZone, visibleCompanies, type Actor } from '../auth/actor.js';
import { mappedPoint } from '../directory/location.js';
import { distanceM } from '../common/geo.js';
import { DbService } from '../db.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { evaluate, RULES_VERSION, type MatchResult, type SupplySide } from './engine.js';

export const facilitySelection = { select: { lat: true, lon: true, geoSource: true, footprint: true }, take: 2 } as const;
const include = {
  material: { select: { id: true, name: true } },
  company: { select: { id: true, name: true, zoneId: true, origin: true, status: true, facilities: facilitySelection } },
} as const;
export type ListingFull = Prisma.ListingGetPayload<{ include: typeof include }>;
function anchor(facilities: ListingFull['company']['facilities'], demo: boolean) {
  const f = facilities.length === 1 ? facilities[0] : undefined;
  return f && (demo || mappedPoint(f)) ? f : undefined;
}
export interface Candidate { listing: ListingFull; result: MatchResult; distanceM: number | null }

const listingRef = {
  select: {
    id: true, kind: true, title: true, quantity: true, reservedQuantity: true, unit: true, grade: true, acceptedGrades: true, origin: true,
    companyId: true, company: { select: { id: true, name: true } }, material: { select: { id: true, name: true } },
  },
} as const;

@Injectable()
export class MatchingService {
  constructor(private readonly db: DbService) {}

  toSupply(l: ListingFull): SupplySide {
    return {
      companyId: l.companyId, zoneId: l.company.zoneId, materialId: l.materialId, materialName: l.material.name, grade: l.grade,
      quantity: Number(l.quantity) - Number(l.reservedQuantity), unit: l.unit,
      availableFrom: l.availableFrom, availableUntil: l.availableUntil, legalClass: l.legalClass,
    };
  }
  private pair(supply: ListingFull | SupplySide, need: ListingFull, from: { lat: number | null; lon: number | null } | undefined, rules: Map<string, string>) {
    const s = 'company' in supply ? this.toSupply(supply) : supply;
    const to = anchor(need.company.facilities, need.company.origin === 'DEMO');
    const distance = from?.lat != null && from.lon != null && to?.lat != null && to.lon != null
      ? distanceM({ lat: from.lat, lon: from.lon }, { lat: to.lat, lon: to.lon }) : null;
    const result = evaluate(s, {
      companyId: need.companyId, zoneId: need.company.zoneId, materialId: need.materialId, materialName: need.material.name,
      acceptedGrades: need.acceptedGrades, quantity: Number(need.quantity) - Number(need.reservedQuantity), unit: need.unit,
      availableFrom: need.availableFrom, availableUntil: need.availableUntil,
    }, { ruleNote: rules.get(`${s.materialId}>${need.materialId}`) ?? null, distanceM: distance });
    return { result, distance };
  }
  private async rules(materialIds: string[]) {
    const rows = await this.db.compatibilityRule.findMany({ where: { OR: [{ fromMaterialId: { in: materialIds } }, { toMaterialId: { in: materialIds } }] } });
    return { rows, map: new Map(rows.map((r) => [`${r.fromMaterialId}>${r.toMaterialId}`, r.note])) };
  }
  /** Aynı malzeme ya da tanımlı kural komşuluğu; tüm çiftler taranmaz. */
  private counterparts(kind: 'SUPPLY' | 'NEED', materialIds: string[], companyId: string, extra: Prisma.ListingWhereInput = {}) {
    return this.db.listing.findMany({
      where: { AND: [{ kind, status: 'ACTIVE', materialId: { in: materialIds }, companyId: { not: companyId }, company: { status: 'ACTIVE' } }, extra] }, include, take: 200,
    });
  }

  /** Bir kayıt değişince yalnız onun komşuluğu yeniden hesaplanır. */
  async recompute(listingId: string) {
    const listing = await this.db.listing.findUnique({ where: { id: listingId }, include });
    if (!listing) return;
    const supply = listing.kind === 'SUPPLY';
    const own = supply ? { supplyId: listingId } : { needId: listingId };
    if (listing.status !== 'ACTIVE' || listing.company.status !== 'ACTIVE' || listing.reservedQuantity.gte(listing.quantity)) {
      await this.db.match.deleteMany({ where: own });
      return;
    }
    const { rows, map } = await this.rules([listing.materialId]);
    const ids = [listing.materialId, ...rows.flatMap((r) =>
      supply ? (r.fromMaterialId === listing.materialId ? [r.toMaterialId] : []) : (r.toMaterialId === listing.materialId ? [r.fromMaterialId] : []))];
    const others = (await this.counterparts(supply ? 'NEED' : 'SUPPLY', ids, listing.companyId)).filter((o) => o.reservedQuantity.lt(o.quantity));
    const companyRows = await this.db.company.findMany({ where: { id: { in: [listing.companyId, ...others.map((o) => o.companyId)] } },
      select: { id: true, visibility: true, notifyMatches: true, zoneId: true } });
    const companies = new Map(companyRows.map((c) => [c.id, c]));
    const keep: string[] = [];
    for (const other of others) {
      const [s, n] = supply ? [listing, other] : [other, listing];
      const { result, distance } = this.pair(s, n, anchor(s.company.facilities, s.company.origin === 'DEMO'), map);
      keep.push(other.id);
      const data = {
        status: result.status, score: result.score, checks: result.checks as unknown as Prisma.InputJsonValue,
        components: result.components as unknown as Prisma.InputJsonValue, distanceM: distance, rulesVersion: RULES_VERSION, inputHash: result.inputHash,
      };
      // A parallel recomputation can still hold a copy of a just-closed listing.
      await this.db.$transaction(async tx => {
        const current = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Listing"
          WHERE status = 'ACTIVE' AND "reservedQuantity" < quantity
          AND ((id = ${s.id}::uuid AND "updatedAt" = ${s.updatedAt})
            OR (id = ${n.id}::uuid AND "updatedAt" = ${n.updatedAt}))
          ORDER BY id FOR SHARE`;
        if (current.length !== 2) return;
        const match = await tx.match.upsert({
          where: { supplyId_needId: { supplyId: s.id, needId: n.id } }, create: { supplyId: s.id, needId: n.id, ...data }, update: { ...data, computedAt: new Date() },
        });
        if (result.status === 'ELIGIBLE') {
          const notices = [[s, n], [n, s]] as const;
          await tx.notification.createMany({
            data: notices.flatMap(([recipient, otherSide]) => {
              const otherCompany = companies.get(otherSide.companyId)!;
              if (!companies.get(recipient.companyId)?.notifyMatches || otherCompany.visibility === 'PRIVATE' ||
                  (otherCompany.visibility === 'ZONE' && otherCompany.zoneId !== recipient.company.zoneId)) return [];
              return [{ companyId: recipient.companyId, text: 'İlanınız için yeni bir simbiyoz fırsatı var.',
                link: `/pazar/${recipient.id}`, dedupeKey: `match:${match.id}:${recipient.companyId}` }];
            }), skipDuplicates: true,
          });
        }
      });
    }
    await this.db.match.deleteMany({ where: { ...own, [supply ? 'needId' : 'supplyId']: { notIn: keep } } });
  }

  /** Asistan için kalıcı olmayan sorgu: verilen arz tarafına uygun ihtiyaçlar. */
  async findBuyers(actor: Actor, supply: SupplySide, zoneId: string): Promise<Candidate[]> {
    const { rows, map } = await this.rules([supply.materialId]);
    const ids = [supply.materialId, ...rows.filter((r) => r.fromMaterialId === supply.materialId).map((r) => r.toMaterialId)];
    const source = await this.db.company.findUnique({ where: { id: supply.companyId }, select: { origin: true, facilities: facilitySelection } });
    const from = source ? anchor(source.facilities, source.origin === 'DEMO') : undefined;
    const needs = await this.counterparts('NEED', ids, supply.companyId, { company: { AND: [visibleCompanies(actor), { zoneId }] } });
    return this.rank(needs.map((n) => { const p = this.pair(supply, n, from, map); return { listing: n, result: p.result, distanceM: p.distance }; }));
  }
  /** Verilen ihtiyaca uygun arzlar. */
  async findSuppliers(actor: Actor, need: ListingFull, zoneId: string): Promise<Candidate[]> {
    const { rows, map } = await this.rules([need.materialId]);
    const ids = [need.materialId, ...rows.filter((r) => r.toMaterialId === need.materialId).map((r) => r.fromMaterialId)];
    const supplies = await this.counterparts('SUPPLY', ids, need.companyId, { company: { AND: [visibleCompanies(actor), { zoneId }] } });
    return this.rank(supplies.filter((s) => s.reservedQuantity.lt(s.quantity)).map((s) => {
      const p = this.pair(s, need, anchor(s.company.facilities, s.company.origin === 'DEMO'), map);
      return { listing: s, result: p.result, distanceM: p.distance };
    }));
  }
  private rank(list: Candidate[]) {
    const order = { ELIGIBLE: 0, NEEDS_REVIEW: 1, REJECTED: 2 };
    return list.sort((a, b) => order[a.result.status] - order[b.result.status] || b.result.score - a.result.score || a.listing.id.localeCompare(b.listing.id));
  }

  async list(actor: Actor, q: { listingId?: string; status?: 'ELIGIBLE' | 'NEEDS_REVIEW' | 'REJECTED'; zoneId?: string }) {
    const scope: Prisma.ListingWhereInput = q.zoneId && managesZone(actor, q.zoneId)
      ? { company: { zoneId: q.zoneId } } : { companyId: actor.companyId ?? '00000000-0000-0000-0000-000000000000' };
    const visible = { status: 'ACTIVE' as const, company: visibleCompanies(actor) };
    const rows = await this.db.match.findMany({
      where: {
        AND: [
          { OR: [{ supply: scope }, { need: scope }] }, { supply: visible }, { need: visible },
          q.status ? { status: q.status } : {},
          q.listingId ? { OR: [{ supplyId: q.listingId }, { needId: q.listingId }] } : {},
        ],
      },
      include: { supply: listingRef, need: listingRef, feedback: { where: { userId: actor.userId }, select: { useful: true, reason: true } } },
      orderBy: [{ status: 'asc' }, { score: 'desc' }, { id: 'asc' }], take: 100,
    });
    return rows.map(({ feedback, ...m }) => ({ ...m, feedback: feedback[0] ?? null }));
  }

  async feedback(actor: Actor, matchId: string, useful: boolean, reason?: string) {
    const match = await this.db.match.findUnique({ where: { id: matchId }, select: { supply: { select: { companyId: true } }, need: { select: { companyId: true } } } });
    if (!match) throw new NotFoundException('Eşleşme bulunamadı');
    if (!actor.companyId || ![match.supply.companyId, match.need.companyId].includes(actor.companyId))
      throw new ForbiddenException('Yalnız kendi eşleşmelerinizi değerlendirebilirsiniz');
    const data = { useful, reason: reason ?? null };
    await this.db.matchFeedback.upsert({ where: { matchId_userId: { matchId, userId: actor.userId } }, create: { matchId, userId: actor.userId, ...data }, update: data });
    return { ok: true };
  }
}
