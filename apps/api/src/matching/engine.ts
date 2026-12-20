import { createHash } from 'node:crypto';
import { convert } from '../common/units.js';

/** Deterministik eşleştirme (Kaan'ın simbiyoz motoru). Puan sezgiseldir, olasılık değildir. */
export const RULES_VERSION = 'simbiyoz-1.0';
export type CheckStatus = 'pass' | 'review' | 'fail';
export interface Check { code: string; label: string; status: CheckStatus; detail: string }
export type LegalClass = 'PRODUCT' | 'BY_PRODUCT' | 'WASTE' | 'UNKNOWN';

export interface SupplySide {
  companyId: string; zoneId: string; materialId: string; materialName: string; grade: string | null;
  quantity: number; unit: string; availableFrom: Date | null; availableUntil: Date | null; legalClass: LegalClass;
}
export interface NeedSide {
  companyId: string; zoneId: string; materialId: string; materialName: string; acceptedGrades: string[];
  quantity: number; unit: string; availableFrom: Date | null; availableUntil: Date | null;
}
export interface MatchContext { ruleNote: string | null; distanceM: number | null }
export interface Component { code: string; label: string; points: number; max: number }
export interface MatchResult { status: 'ELIGIBLE' | 'NEEDS_REVIEW' | 'REJECTED'; score: number; checks: Check[]; components: Component[]; inputHash: string }

const normalize = (v: string) => v.toLocaleUpperCase('tr').replace(/[\s\-_.]/g, '');
const tr = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 3 });

export function evaluate(s: SupplySide, n: NeedSide, ctx: MatchContext): MatchResult {
  const checks: Check[] = [];
  const add = (code: string, label: string, status: CheckStatus, detail: string) => { checks.push({ code, label, status, detail }); return status; };

  const exact = s.materialId === n.materialId;
  const material = add('material', 'Malzeme', exact ? 'pass' : ctx.ruleNote ? 'review' : 'fail',
    exact ? `Aynı malzeme: ${s.materialName}` : ctx.ruleNote ?? `${s.materialName} → ${n.materialName} için tanımlı uyumluluk kuralı yok`);

  let grade: CheckStatus = 'review';
  let gradeDetail = 'Arz kalitesi bilinmiyor; belge istenmeli';
  if (s.grade && !n.acceptedGrades.length) gradeDetail = 'Alıcının kabul ettiği kalite bilinmiyor';
  else if (s.grade) {
    const ok = n.acceptedGrades.some((g) => normalize(g) === normalize(s.grade!));
    grade = ok ? 'pass' : 'fail';
    gradeDetail = ok ? `${s.grade} kabul ediliyor` : `${s.grade} kabul edilmiyor (istenen: ${n.acceptedGrades.join(', ')})`;
  }
  add('grade', 'Kalite', grade, gradeDetail);

  const supplied = convert(s.quantity, s.unit, n.unit);
  const ratio = supplied === null ? null : Math.min(1, supplied / n.quantity);
  const qty = add('quantity', 'Miktar', ratio === null ? 'fail' : ratio >= 1 ? 'pass' : 'review',
    ratio === null ? `Birimler dönüştürülemez (${s.unit} / ${n.unit})`
      : ratio >= 1 ? `İhtiyacın tamamı karşılanıyor (${tr(n.quantity)} ${n.unit})`
      : `İhtiyacın %${Math.floor(ratio * 100)} kadarı karşılanıyor (${tr(supplied!)} / ${tr(n.quantity)} ${n.unit})`);

  const starts = [s.availableFrom, n.availableFrom].filter((d) => d !== null).map(Number);
  const ends = [s.availableUntil, n.availableUntil].filter((d) => d !== null).map(Number);
  const overlap = !starts.length || !ends.length || Math.max(...starts) <= Math.min(...ends);
  const known = s.availableFrom && s.availableUntil && n.availableFrom && n.availableUntil;
  const time = add('time', 'Zaman', !overlap ? 'fail' : known ? 'pass' : 'review',
    !overlap ? 'Tarih aralıkları kesişmiyor' : known ? 'Tarih aralıkları kesişiyor' : 'Tarih bilgisi eksik');

  add('zone', 'Bölge', s.zoneId === n.zoneId ? 'pass' : 'review',
    s.zoneId === n.zoneId ? 'Aynı bölge içinde' : 'Bölgeler arası transfer; mevzuat ve gümrük kontrolü gerekir');
  add('legal', 'Yasal sınıf', s.legalClass === 'PRODUCT' || s.legalClass === 'BY_PRODUCT' ? 'pass' : 'review',
    s.legalClass === 'PRODUCT' ? 'Ürün olarak beyan edildi'
      : s.legalClass === 'BY_PRODUCT' ? 'Yan ürün olarak beyan edildi'
      : s.legalClass === 'WASTE' ? 'Atık: lisanslı tesis ve taşıyıcı doğrulanmalı' : 'Atık / yan ürün ayrımı yapılmamış');
  if (s.companyId === n.companyId) add('self', 'Taraflar', 'fail', 'Aynı firmanın kayıtları');

  const d = ctx.distanceM;
  const components: Component[] = [
    { code: 'material', label: 'Malzeme', max: 35, points: material === 'pass' ? 35 : material === 'review' ? 18 : 0 },
    { code: 'grade', label: 'Kalite', max: 25, points: grade === 'pass' ? 25 : 0 },
    { code: 'quantity', label: 'Miktar', max: 20, points: qty === 'fail' ? 0 : Math.round(20 * ratio!) },
    { code: 'time', label: 'Zaman', max: 10, points: time === 'pass' ? 10 : 0 },
    { code: 'distance', label: 'Yakınlık', max: 10, points: d === null ? 0 : Math.round(10 * Math.max(0, 1 - d / 2000)) },
  ];
  const failed = checks.some((c) => c.status === 'fail');
  return {
    status: failed ? 'REJECTED' : checks.some((c) => c.status === 'review') ? 'NEEDS_REVIEW' : 'ELIGIBLE',
    score: failed ? 0 : components.reduce((sum, c) => sum + c.points, 0),
    checks, components,
    inputHash: createHash('sha256').update(JSON.stringify([RULES_VERSION, s, n, ctx])).digest('hex'),
  };
}
