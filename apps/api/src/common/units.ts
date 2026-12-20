/** Birim → [boyut, temel birime çarpan]. Farklı boyutlar arası dönüşüm yapılmaz. */
const UNITS = {
  kg: ['mass', 1],
  t: ['mass', 1000],
  g: ['mass', 0.001],
  L: ['volume', 1],
  m3: ['volume', 1000],
  adet: ['count', 1],
  m: ['length', 1],
  m2: ['area', 1],
  kWh: ['energy', 1],
} as const;
export type Unit = keyof typeof UNITS;
export const UNIT_NAMES = Object.keys(UNITS) as [Unit, ...Unit[]];

export function convert(value: number, from: string, to: string): number | null {
  const a = UNITS[from as Unit];
  const b = UNITS[to as Unit];
  if (!a || !b || a[0] !== b[0]) return null;
  return Number(((value * a[1]) / b[1]).toFixed(6));
}
