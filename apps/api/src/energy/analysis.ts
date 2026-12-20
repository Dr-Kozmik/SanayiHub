export interface Reading { companyId: string; startAt: Date; minutes: number; kwh: number }
const OFFSET = 3 * 3_600_000; // Türkiye UTC+3, yaz saati yok
const DAY = 86_400_000;
export const localDay = (d: Date) => new Date(d.getTime() + OFFSET).toISOString().slice(0, 10);
export function isOffHours(d: Date) {
  const l = new Date(d.getTime() + OFFSET);
  return l.getUTCHours() < 8 || l.getUTCHours() >= 18 || [0, 6].includes(l.getUTCDay());
}
const round = (v: number) => Math.round(v * 1000) / 1000;
const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 1000) / 10 : null);

/** Pencere, son ölçüm gününün sonuna sabitlenir; eksik ölçüm sıfır sayılmaz, kapsam olarak bildirilir. */
export function analyze(readings: Reading[], days: number, end: Date) {
  const start = end.getTime() - days * DAY;
  const current = readings.filter((r) => r.startAt.getTime() >= start && r.startAt < end);
  const previous = readings.filter((r) => r.startAt.getTime() >= start - days * DAY && r.startAt.getTime() < start);
  const sum = (rows: Reading[]) => rows.reduce((s, r) => s + r.kwh, 0);
  const coverage = (rows: Reading[], companies: number) => (companies ? rows.reduce((s, r) => s + r.minutes, 0) / (companies * days * 1440) : 0);
  const companies = [...new Set(current.map((r) => r.companyId))];
  const daily = Array.from({ length: days }, (_, i) => {
    const date = localDay(new Date(start + i * DAY));
    const rows = current.filter((r) => localDay(r.startAt) === date);
    return { date, kwh: rows.length ? round(sum(rows)) : null };
  });
  const perCompany = companies.map((companyId) => {
    const rows = current.filter((r) => r.companyId === companyId);
    const before = previous.filter((r) => r.companyId === companyId);
    const peak = rows.reduce((best, r) => (r.kwh / r.minutes > best.kwh / best.minutes ? r : best));
    const off = sum(rows.filter((r) => isOffHours(r.startAt)));
    const comparable = coverage(before, 1) >= 0.9 && coverage(rows, 1) >= 0.9;
    return {
      companyId, kwh: round(sum(rows)), peakKw: round((peak.kwh * 60) / peak.minutes), peakAt: peak.startAt, coverage: Math.min(1, round(coverage(rows, 1))),
      offHoursShare: sum(rows) ? round(off / sum(rows)) : null,
      changePct: comparable ? change(sum(rows), sum(before)) : null,
      offHoursChangePct: comparable ? change(off, sum(before.filter((r) => isOffHours(r.startAt)))) : null,
    };
  }).sort((a, b) => b.kwh - a.kwh);
  const anomalies = perCompany.flatMap((c) => {
    const found: { companyId: string; type: 'off_hours' | 'peak'; detail: string }[] = [];
    if (c.offHoursChangePct !== null && c.offHoursChangePct >= 20)
      found.push({ companyId: c.companyId, type: 'off_hours', detail: `Mesai dışı tüketim önceki döneme göre %${c.offHoursChangePct.toLocaleString('tr-TR')} arttı` });
    const loads = current.filter((r) => r.companyId === c.companyId).map((r) => (r.kwh * 60) / r.minutes);
    const mean = loads.reduce((s, v) => s + v, 0) / loads.length;
    const sd = Math.sqrt(loads.reduce((s, v) => s + (v - mean) ** 2, 0) / loads.length);
    if (loads.length >= 48 && sd > 0 && (c.peakKw - mean) / sd > 4)
      found.push({ companyId: c.companyId, type: 'peak', detail: `Ortalama ${Math.round(mean)} kW iken ${Math.round(c.peakKw)} kW tepe yük görüldü` });
    return found;
  });
  return { totalKwh: current.length ? round(sum(current)) : null, daily, perCompany, anomalies };
}

/** CSV: zaman,kwh. Zaman ISO 8601 ve saat dilimli olmalı; hatalı satır sessizce atlanmaz. */
export function parseReadings(rows: Record<string, string>[], minutes: number) {
  const errors: string[] = [];
  const seen = new Set<number>();
  const readings: { startAt: Date; minutes: number; kwh: string }[] = [];
  rows.forEach((r, i) => {
    const raw = r.zaman ?? '';
    const kwh = (r.kwh ?? '').replace(',', '.');
    const at = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(raw) ? Date.parse(raw) : NaN;
    const problem = Number.isNaN(at) ? 'zaman geçersiz (örn. 2026-12-01T08:00+03:00)'
      : !/^\d{1,9}(\.\d{1,3})?$/.test(kwh) ? 'kwh geçersiz'
      : at % (minutes * 60_000) !== 0 ? `zaman ${minutes} dakikalık aralığa oturmuyor`
      : at > Date.now() ? 'gelecek tarihli ölçüm' : seen.has(at) ? 'yinelenen zaman' : null;
    if (problem) errors.push(`Satır ${i + 2}: ${problem}`);
    else { seen.add(at); readings.push({ startAt: new Date(at), minutes, kwh }); }
  });
  return { readings, errors };
}
