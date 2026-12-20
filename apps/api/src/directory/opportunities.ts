import { NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { visibleCompanies, type Actor } from '../auth/actor.js';
import { distanceM, type Point } from '../common/geo.js';
import { pageShape, uuid } from '../common/http.js';
import type { DbService } from '../db.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { mappedPoint } from './location.js';

export const opportunityQuery = z.strictObject({
  zoneId: uuid, companyId: uuid.optional(), materialId: uuid.optional(),
  curatedOnly: z.stringbool().optional(),
  ...pageShape, pageSize: z.coerce.number().int().min(1).max(1000).default(20),
});
export type OpportunityQuery = z.output<typeof opportunityQuery>;
const companyRef = { select: { id: true, name: true } } as const;
const materialRef = { select: { id: true, name: true, category: true, note: true } } as const;
const include = { company: companyRef, material: materialRef } as const;
type Flow = Prisma.ResourceFlowGetPayload<{include: typeof include}>;
const key = (from: string, to: string, material: string) => [from, to, material].join(':');

function inferred(g: Flow, r: Flow) {
  const side = (f: Flow) => ({
    process: f.process, purity: f.purity, quantity: f.quantity, unit: f.unit, period: f.period,
    accessedAt: f.accessedAt, origin: f.origin,
  });
  return {
    id: 'flow:'+g.id+':'+r.id, externalId: null, origin: 'FLOW',
    giver: g.company, receiver: r.company, giverId: g.companyId, receiverId: r.companyId,
    material: g.material, materialId: g.materialId, materialLabel: g.material.name,
    giverMaterial: g.material, receiverMaterial: r.material, giverMaterialId: g.materialId, receiverMaterialId: r.materialId,
    giverEvidence: g.evidence, receiverEvidence: r.evidence, giverForm: g.form, receiverForm: r.form,
    giverScope: g.scope, receiverScope: r.scope, giverSourceUrl: g.sourceUrl, receiverSourceUrl: r.sourceUrl,
    giverFlowType: g.flowType, receiverFlowType: r.flowType, giverFlow: side(g), receiverFlow: side(r),
    status: 'Teknik çıkarım', evidence: 'INFERRED', priority: 'İnceleme gerekli',
    sourceUrl: null, intermediaryFacilityStatus: null, preprocessing: null,
    rationale: 'Çıktı ve girdi aynı standart malzeme kimliğine sahip. Güncel arz veya talep doğrulanmadı.',
    toVerify: 'Ön işlem ve aracı tesis gereksinimi',
  };
}

/** Curated transfers take priority. Exact material agreement only creates a review candidate. */
export async function opportunities(db: DbService, actor: Actor, q: OpportunityQuery) {
  const { zoneId, companyId, materialId, curatedOnly, page, pageSize } = q;
  const company = { AND: [visibleCompanies(actor), { zoneId, status: 'ACTIVE', origin: {not: 'DEMO'} }] } satisfies Prisma.CompanyWhereInput;
  if (!await db.industrialZone.findUnique({ where: { id: zoneId }, select: { id: true } }))
    throw new NotFoundException('Bölge bulunamadı');
  const where = {
    giver: company, receiver: company,
    AND: [
      ...(companyId ? [{ OR: [{ giverId: companyId }, { receiverId: companyId }] }] : []),
      ...(materialId ? [{ OR: [{ giverMaterialId: materialId }, { receiverMaterialId: materialId }] }] : []),
    ],
  };
  const start = (page - 1) * pageSize;
  const [edges, curated, flows, facilities] = await db.$transaction([
    db.researchRelation.findMany({ where, select: {giverId:true, receiverId:true, giverMaterialId:true, receiverMaterialId:true} }),
    db.researchRelation.findMany({
      where, include: { giver: companyRef, receiver: companyRef, material: materialRef, receiverMaterial: materialRef },
      orderBy: [{ priority: 'asc' }, { externalId: 'asc' }], skip: start, take: pageSize,
    }),
    db.resourceFlow.findMany({
      where: { company, visibility: 'PUBLIC', origin: { not: 'DEMO' }, ...(materialId ? { materialId } : {}) },
      orderBy: [{materialId:'asc'}, {companyId:'asc'}, {id:'asc'}], include,
    }),
    db.facility.findMany({ where: { company, geoSource: { not: null } },
      select: { companyId: true, footprint: true, geoSource: true, lat: true, lon: true } }),
  ], {isolationLevel: 'RepeatableRead'});
  const points = new Map<string, Point[]>();
  for (const f of facilities) if (mappedPoint(f)) points.set(f.companyId, [...points.get(f.companyId) ?? [], f]);
  const checks = (from: string, to: string, formA: string|null, formB: string|null) => {
    const a = points.get(from), b = points.get(to);
    const meters = a?.length === 1 && b?.length === 1 ? distanceM(a[0]!, b[0]!) : null;
    return {
      distanceM: meters, distanceType: meters === null ? null : 'straight_line',
      economics: null, impact: null,
      review: ['Malzeme standardı ve kalite', 'Saflık', 'Miktar ve dönem', 'Teslim tarihi', 'Yasal sınıf',
        'Lojistik uygunluk', 'Ekonomik uygunluk', 'Çevresel etki',
        ...(!formA || !formB || formA !== formB ? ['Fiziksel form ve ön işlem'] : []),
        ...(meters === null ? ['Tesis konumu'] : [])],
    };
  };
  const research = curated.map(r => ({...r, materialId:r.giverMaterialId, giverMaterial:r.material, origin:'RESEARCH',
    ...checks(r.giverId,r.receiverId,r.giverForm,r.receiverForm)}));
  if (curatedOnly) return { total: edges.length, page, pageSize, items: research };
  const known = new Set(edges.filter(e => e.giverMaterialId === e.receiverMaterialId)
    .map(e => key(e.giverId,e.receiverId,e.giverMaterialId)));
  const inputs = new Map<string, Flow[]>();
  for (const f of flows) if (f.direction === 'INPUT') {
    const group = inputs.get(f.materialId) ?? [];
    group.push(f);
    inputs.set(f.materialId,group);
  }
  // Count without materializing the Cartesian product. Preserve distinct flow variants.
  let total = edges.length;
  const generated = [];
  for (const g of flows) if (g.direction === 'OUTPUT') {
    for (const r of inputs.get(g.materialId) ?? []) {
      if (g.companyId === r.companyId || (companyId && g.companyId !== companyId && r.companyId !== companyId)) continue;
      if (known.has(key(g.companyId,r.companyId,g.materialId))) continue;
      if (total >= start && total < start + pageSize)
        generated.push({...inferred(g,r), ...checks(g.companyId,r.companyId,g.form,r.form)});
      total++;
    }
  }
  return {total,page,pageSize,items:[...research,...generated]};
}
