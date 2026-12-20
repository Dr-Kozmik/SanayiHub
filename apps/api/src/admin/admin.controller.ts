import { mappedPoint } from '../directory/location.js';
import { Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, requireZoneManager, type Actor } from '../auth/actor.js';
import { audit } from '../common/audit.js';
import { apiSchema, uuid, ZBody, ZQuery } from '../common/http.js';
import { DbService } from '../db.service.js';
import { notify } from '../deals/deals.service.js';
import { MatchingService } from '../matching/matching.service.js';

const zoneSchema = z.strictObject({ zoneId: uuid });
const companySchema = z.strictObject({ status: z.enum(['PENDING', 'ACTIVE', 'HIDDEN']) });

/** Bölge yöneticisi yalnız yönettiği bölgeyi görür; firmaya özel ham ölçüm ve teklif içeriği dönmez. */
@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly db: DbService, private readonly matching: MatchingService) {}

  @Get('overview')
  async overview(@CurrentActor() actor: Actor, @ZQuery(zoneSchema) { zoneId }: z.output<typeof zoneSchema>) {
    requireZoneManager(actor, zoneId);
    const inZone = { company: { zoneId } };
    const [companies, pending, listings, matches, agreements, evidence, research, logs, usage, listingCount, relations, missingTransferSource, flowDates, missingFlowSource] = await Promise.all([
      this.db.company.groupBy({ by: ['origin', 'status'], where: { zoneId }, _count: true }),
      this.db.company.findMany({ where: { zoneId, status: { not: 'ACTIVE' } }, select: { id: true, name: true, sector: true, status: true, origin: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.db.listing.findMany({ where: { ...inZone, status: 'ACTIVE' }, select: { id: true, title: true, kind: true, origin: true, legalClass: true, company: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.db.match.groupBy({ by: ['status'], where: { supply: inZone }, _count: true }),
      this.db.agreement.groupBy({ by: ['status'], where: { offer: { listing: inZone } }, _count: true }),
      this.db.resourceFlow.groupBy({ by: ['origin', 'evidence'], where: inZone, _count: true }),
      this.db.company.findMany({where:{zoneId,origin:'RESEARCH'},orderBy:{name:'asc'},select:{
        id:true,name:true,duplicateNote:true,sourceUrl:true,
        facilities:{select:{lat:true,lon:true,geoSource:true,footprint:true}}
      }}),
      this.db.auditLog.findMany({ where: { zoneId }, orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, action: true, entityId: true, createdAt: true } }),
      actor.isPlatformAdmin ? this.db.aiUsage.findFirst({ where: { scope: 'global' }, orderBy: { day: 'desc' } }) : null,
      this.db.listing.count({ where: { ...inZone, status: 'ACTIVE' } }),
      this.db.researchRelation.count({where:{giver:{zoneId},receiver:{zoneId}}}),
      this.db.researchRelation.count({where:{giver:{zoneId},receiver:{zoneId},OR:[{giverSourceUrl:null},{receiverSourceUrl:null}]}}),
      this.db.resourceFlow.aggregate({where:{...inZone,origin:'RESEARCH'},_min:{accessedAt:true},_max:{accessedAt:true},_count:{_all:true,accessedAt:true}}),
      this.db.resourceFlow.count({where:{...inZone,origin:'RESEARCH',sourceUrl:null}}),
    ]);
    const count = (rows: { _count: number }[]) => rows.map(({ _count, ...r }) => ({ ...r, count: _count }));
    return {
      withLocation:research.filter(c=>c.facilities.some(mappedPoint)).length,
      research:{
        total:research.length,withoutSource:research.filter(c=>!c.sourceUrl).length,
        duplicates:research.flatMap(c=>c.duplicateNote?[{id:c.id,name:c.name,note:c.duplicateNote}]:[]),
        relations,missingTransferSource,missingFlowSource,undated:flowDates._count._all-flowDates._count.accessedAt,
        earliest:flowDates._min.accessedAt,latest:flowDates._max.accessedAt,
      },
      companies: count(companies), pending, listings, listingCount, matches: count(matches), agreements: count(agreements), evidence: count(evidence), logs,
      ai: { enabled: process.env.GEMINI_ENABLED === 'true' && !!process.env.GEMINI_API_KEY, lastDay: usage?.day ?? null, attempts: actor.isPlatformAdmin ? usage?.attempts ?? 0 : null },
    };
  }

  @Patch('companies/:id') @ApiBody(apiSchema(companySchema))
  async company(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(companySchema) body: z.output<typeof companySchema>) {
    const company = await this.db.company.findUnique({ where: { id }, include: { listings: { where: { status: 'ACTIVE' }, select: { id: true } } } });
    if (!company) throw new NotFoundException('Firma bulunamadı');
    requireZoneManager(actor, company.zoneId);
    await this.db.$transaction(async (tx) => {
      await tx.company.update({ where: { id }, data: body });
      await notify(tx, id, { ACTIVE: 'Firmanız onaylandı', HIDDEN: 'Firmanız yayından kaldırıldı', PENDING: 'Firmanız yeniden incelemeye alındı' }[body.status], '/ayarlar');
      await audit(tx, actor, `company.${body.status.toLowerCase()}`, id, company.zoneId);
    });
    for (const l of company.listings) await this.matching.recompute(l.id);
    return { ok: true };
  }

  @Patch('listings/:id/close')
  async closeListing(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    const listing = await this.db.listing.findUnique({ where: { id }, include: { company: { select: { zoneId: true } } } });
    if (!listing) throw new NotFoundException('İlan bulunamadı');
    requireZoneManager(actor, listing.company.zoneId);
    await this.db.$transaction(async (tx) => {
      await tx.listing.update({ where: { id }, data: { status: 'CLOSED' } });
      await notify(tx, listing.companyId, `"${listing.title}" ilanı bölge yönetimi tarafından kapatıldı`, `/pazar/${id}`);
      await audit(tx, actor, 'listing.moderate', id, listing.company.zoneId);
    });
    await this.matching.recompute(id);
    return { ok: true };
  }
}
