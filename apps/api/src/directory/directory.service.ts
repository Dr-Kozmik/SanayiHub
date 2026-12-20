import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { visibleCompanies, type Actor } from '../auth/actor.js';
import { audit } from '../common/audit.js';
import { DbService } from '../db.service.js';
import { opportunities, type OpportunityQuery } from './opportunities.js';
import { locationOf, readCandidates, mappedPoint } from './location.js';
import type { Prisma } from '../generated/prisma/client.js';

const materialRef = { select: { id: true, name: true, category: true } } as const;

@Injectable()
export class DirectoryService {
  private readonly candidates: ReturnType<typeof readCandidates>;
  constructor(private readonly db: DbService) {
    try { this.candidates = readCandidates(); } catch (e) { new Logger('directory').warn(`Adres adayları okunamadı: ${(e as Error).message}`); this.candidates = new Map(); }
  }

  opportunities(actor: Actor, q: OpportunityQuery) {
    return opportunities(this.db, actor, q);
  }

  async zones(actor: Actor) {
    const zones = await this.db.industrialZone.findMany({ orderBy: { name: 'asc' } });
    const counts = await this.db.company.groupBy({ by: ['zoneId', 'origin'], where: visibleCompanies(actor), _count: true });
    return zones.map((z) => ({ ...z, companies: counts.filter((c) => c.zoneId === z.id).map((c) => ({ origin: c.origin, count: c._count })) }));
  }

  async companies(actor: Actor, q: { zoneId?: string; search?: string; sector?: string; materialId?: string; page: number; pageSize: number }) {
    const where: Prisma.CompanyWhereInput = {
      AND: [
        visibleCompanies(actor),
        q.zoneId ? { zoneId: q.zoneId } : {},
        q.sector ? { sector: { contains: q.sector, mode: 'insensitive' } } : {},
        q.materialId ? { flows: { some: { materialId: q.materialId, visibility: 'PUBLIC' } } } : {},
        q.search ? { OR: [{ name: { contains: q.search, mode: 'insensitive' } }, { sector: { contains: q.search, mode: 'insensitive' } }] } : {},
      ],
    };
    const [total, items] = await Promise.all([
      this.db.company.count({ where }),
      this.db.company.findMany({
        where, orderBy: [{ name: 'asc' }, { id: 'asc' }], skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          id: true, name: true, sector: true, activityType: true, origin: true, status: true, zoneId: true,
          facilities: { select: { lat: true, lon:true, footprint:true, geoSource:true } },
          _count: { select: { given: true, received: true } },
        },
      }),
    ]);
    return {
      total, page: q.page, pageSize: q.pageSize,
      items: items.map(({ facilities, _count, ...c }) => ({
        ...c, hasLocation: facilities.some(mappedPoint), relationCount: _count.given + _count.received,
      })),
    };
  }

  async sectors(actor: Actor, zoneId: string) {
    const rows = await this.db.company.groupBy({ by: ['sector'], where: { AND: [visibleCompanies(actor), { zoneId }] }, _count: true });
    return rows.flatMap((r) => (r.sector ? [{ sector: r.sector, count: r._count }] : [])).sort((a, b) => b.count - a.count);
  }

  async company(actor: Actor, id: string) {
    const own = actor.companyId === id;
    const visible = visibleCompanies(actor);
    const company = await this.db.company.findFirst({
      where: { AND: [visible, { id }] },
      include: {
        zone: { select: { id: true, name: true } },
        facilities: true,
        flows: {
          where: own ? {} : { visibility: 'PUBLIC' },
          include: { material: materialRef }, orderBy: [{ direction: 'asc' }, { flowType: 'asc' }], take: 200,
        },
        listings: { where: own ? {} : { status: 'ACTIVE' }, include: { material: materialRef }, orderBy: { createdAt: 'desc' }, take: 50 },
      },
    });
    if (!company) throw new NotFoundException('Firma bulunamadı');
    const relations = await this.db.researchRelation.findMany({
      where: { AND: [{ OR: [{ giverId: id }, { receiverId: id }] }, { giver: visible }, { receiver: visible }] },
      include: { giver: { select: { id: true, name: true } }, receiver: { select: { id: true, name: true } }, receiverMaterial:materialRef, material: materialRef },
      orderBy: [{ priority: 'asc' }, { externalId: 'asc' }], take: 50,
    });
    return { ...company, relations:relations.map(r=>({...r,materialId:r.giverMaterialId,giverMaterial:r.material})), canEdit: own && actor.isCompanyAdmin };
  }

  async updateCompany(actor: Actor, id: string, data: Prisma.CompanyUncheckedUpdateInput) {
    if (actor.companyId !== id || !actor.isCompanyAdmin) throw new ForbiddenException('Yalnız kendi firmanızı düzenleyebilirsiniz');
    return this.db.$transaction(async (tx) => {
      const row = await tx.company.update({ where: { id }, data, select: { id: true } });
      await audit(tx, actor, 'company.update', id);
      return row;
    });
  }

  async addFlow(actor: Actor, data: Omit<Prisma.ResourceFlowUncheckedCreateInput, 'companyId' | 'origin' | 'evidence'>) {
    const companyId = actor.companyId;
    if (!companyId || !actor.isCompanyAdmin) throw new ForbiddenException('Firma yöneticisi yetkisi gerekir');
    if (!(await this.db.material.findUnique({ where: { id: data.materialId } }))) throw new NotFoundException('Malzeme bulunamadı');
    return this.db.$transaction(async (tx) => {
      const flow = await tx.resourceFlow.create({ data: { ...data, companyId, origin: 'USER', evidence: 'REPORTED' } });
      await audit(tx, actor, 'flow.create', flow.id);
      return flow;
    });
  }
  async removeFlow(actor: Actor, id: string) {
    const { count } = await this.db.resourceFlow.deleteMany({
      where: { id, companyId: actor.isCompanyAdmin ? (actor.companyId ?? '') : '00000000-0000-0000-0000-000000000000', origin: 'USER' },
    });
    if (!count) throw new NotFoundException('Kayıt bulunamadı');
    return { ok: true };
  }

  /** Harita: yalnız kaynaklı tabanı olan tesisler geometriyle döner; `companies` bütün görünür firmaları konum durumuyla listeler. */
  async map(actor: Actor, zoneId: string) {
    const zone = await this.db.industrialZone.findUnique({ where: { id: zoneId } });
    if (!zone) throw new NotFoundException('Bölge bulunamadı');
    const visible = visibleCompanies(actor);
    const [rows, companies, matches] = await Promise.all([
      this.db.facility.findMany({
        where: { footprint: { not: { equals: null } as never }, company: { AND: [visible, { zoneId }] } },
        include: { company: { select: { id: true, name: true, sector: true, origin: true } } }, take: 2000,
      }),
      this.db.company.findMany({ where: { AND: [visible, { zoneId }] }, select: { id: true, externalId: true, name: true, sector: true, origin: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }], take: 5000 }),
      this.db.match.findMany({
        where: {
          status: { not: 'REJECTED' },
          supply: { status: 'ACTIVE', company: { AND: [visible, { zoneId }] } },
          need: { status: 'ACTIVE', company: { AND: [visible, { zoneId }] } },
        },
        include: { supply: { select: { companyId: true, material: { select: { name: true } } } }, need: { select: { companyId: true } } }, take: 500,
      }),
    ]);
    const facilities = rows.filter(f => f.company.origin === 'DEMO' || mappedPoint(f));
    const at = new Map(facilities.map((f) => [f.companyId, [f.lon!, f.lat!]]));
    return {
      zone: { id: zone.id, name: zone.name, demoScene: zone.demoScene },
      missingLocation: companies.filter((c) => !at.has(c.id)).length,
      companies: companies.map(({ externalId, ...c }) => {
        const found = (c.origin === 'RESEARCH' && externalId ? this.candidates.get(externalId) : undefined) ?? [];
        return {
          ...c, recordId: externalId, location: locationOf({ origin: c.origin, hasFootprint: at.has(c.id) }, found),
          addresses: found.map((x) => ({ address: x.officialAddress, source: x.officialSource, note: x.evidence })),
        };
      }),
      facilities: {
        type: 'FeatureCollection',
        features: facilities.map((f) => ({
          type: 'Feature', geometry: f.footprint,
          properties: {
            facilityId: f.id, sceneId: f.externalId, companyId: f.companyId, name: f.company.name, sector: f.company.sector, origin: f.company.origin,
            height: f.heightM, lat: f.lat, lon: f.lon, geoSource: f.geoSource,
          },
        })),
      },
      connections: {
        type: 'FeatureCollection',
        features: matches.flatMap((m) => {
          const from = at.get(m.supply.companyId);
          const to = at.get(m.need.companyId);
          return from && to
            ? [{
                type: 'Feature', geometry: { type: 'LineString', coordinates: [from, to] },
                properties: { matchId: m.id, sourceId: m.supply.companyId, targetId: m.need.companyId, status: m.status, material: m.supply.material.name },
              }]
            : [];
        }),
      },
    };
  }
}
