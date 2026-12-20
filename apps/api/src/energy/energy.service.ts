import {energyCompany} from './monthly.js';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { managesZone, visibleCompanies, type Actor } from '../auth/actor.js';
import { parseCsv } from '../cli/csv.js';
import { audit } from '../common/audit.js';
import { DbService } from '../db.service.js';
import { analyze, parseReadings } from './analysis.js';

const DAY = 86_400_000;
const MIN_GROUP = 3;

@Injectable()
export class EnergyService {
  constructor(private readonly db: DbService) {}

  /**
   * Firma bazında yalnız sentetik demo verisi ve kullanıcının kendi firması görünür.
   * Bölge yöneticisi diğer firmaları en az 3 firmalık toplam olarak görür.
   */
  async summary(actor: Actor, zoneId: string, days: number, ownOnly = false) {
    const companies = await this.db.company.findMany({ where: { AND: [visibleCompanies(actor), { zoneId }] }, select: { id: true, name: true, origin: true } });
    const own = actor.isCompanyAdmin || actor.specialty === 'ENERGY' ? actor.companyId : null;
    const named = new Map(companies.filter((c) => (!ownOnly && c.origin === 'DEMO') || c.id === own).map((c) => [c.id, c]));
    const where = { companyId: { in: [...named.keys()] }, OR: [{ origin: 'DEMO' as const }, { companyId: own ?? '00000000-0000-0000-0000-000000000000' }] };
    const last = await this.db.energyReading.findFirst({ where, orderBy: { startAt: 'desc' }, select: { startAt: true, minutes: true } });
    const base = { days, unit: 'kWh', companyCount: companies.length };
    const aggregate = !ownOnly && managesZone(actor, zoneId) ? await this.privateAggregate(companies.filter((c) => c.origin !== 'DEMO').map((c) => c.id), days) : null;
    if (!last) return { ...base, from: null, to: null, measuredCount: 0, origins: [], totalKwh: null, daily: [], perCompany: [], anomalies: [], aggregate };
    const end = this.dayEnd(last);
    const rows = await this.db.energyReading.findMany({ where: { AND: [where, { startAt: { gte: new Date(end.getTime() - 2 * days * DAY), lt: end } }] } });
    const result = analyze(rows.map((r) => ({ companyId: r.companyId, startAt: r.startAt, minutes: r.minutes, kwh: Number(r.kwh) })), days, end);
    const name = (id: string) => named.get(id)!.name;
    return {
      ...base, from: new Date(end.getTime() - days * DAY), to: end, measuredCount: result.perCompany.length, origins: [...new Set(rows.map((r) => r.origin))],
      totalKwh: result.totalKwh, daily: result.daily,
      perCompany: result.perCompany.map((c) => ({ ...c, name: name(c.companyId) })), anomalies: result.anomalies.map((a) => ({ ...a, name: name(a.companyId) })), aggregate,
    };
  }
  private dayEnd(last: { startAt: Date; minutes: number }) {
    const local = last.startAt.getTime() + last.minutes * 60_000 + 3 * 3_600_000;
    return new Date(Math.ceil(local / DAY) * DAY - 3 * 3_600_000);
  }
  private async privateAggregate(ids: string[], days: number) {
    const since = new Date(Date.now() - days * DAY);
    const rows = await this.db.energyReading.groupBy({ by: ['companyId'], where: { companyId: { in: ids }, origin: { not: 'DEMO' }, startAt: { gte: since } }, _sum: { kwh: true } });
    return rows.length < MIN_GROUP ? { suppressed: true, minimum: MIN_GROUP } : { suppressed: false, companies: rows.length, kwh: rows.reduce((s, r) => s + Number(r._sum.kwh), 0), since };
  }

  async import(actor: Actor, input: { csv: string; minutes: number; source: string; dryRun: boolean }) {
    const companyId = energyCompany(actor);
    let rows:ReturnType<typeof parseCsv>;
    try { rows=parseCsv(input.csv); } catch { throw new BadRequestException('Geçersiz CSV yapısı'); }
    if(rows.some(r=>Object.keys(r).sort().join(',')!=='kwh,zaman')) throw new BadRequestException('CSV başlıkları zaman,kwh olmalı');
    const { readings, errors } = parseReadings(rows, input.minutes);
    if (!readings.length && !errors.length) throw new BadRequestException('CSV boş. Beklenen başlık: zaman,kwh');
    const existing = await this.db.energyReading.findMany({ where: { companyId, startAt: { in: readings.map((r) => r.startAt) } }, select: { startAt: true } });
    const taken = new Set(existing.map((e) => e.startAt.getTime()));
    const fresh = readings.filter((r) => !taken.has(r.startAt.getTime()));
    const report = { valid: readings.length, duplicates: taken.size, new: fresh.length, errorCount: errors.length, errors: errors.slice(0, 20), totalKwh: fresh.reduce((s, r) => s + Number(r.kwh), 0) };
    if (input.dryRun) return { ...report, written: 0 };
    if (errors.length) throw new ConflictException('Hatalı satırlar düzeltilmeden aktarım yapılmaz');
    const written = await this.db.$transaction(async (tx) => {
      const { count } = await tx.energyReading.createMany({ data: fresh.map((r) => ({ ...r, companyId, origin: 'USER' as const, sourceNote: input.source })), skipDuplicates: true });
      await audit(tx, actor, 'energy.import', companyId);
      return count;
    });
    return { ...report, written };
  }
}
