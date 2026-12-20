// Yerel gösterim için demo-data ve demo-showcase içindeki sentetik katsayılar.
const samples = [
  { title: 'Alüminyum profil', kg: 410, factor: 4 },
  { title: 'Polipropilen kırpık', kg: 350, factor: 1.2 },
  { title: 'Ahşap palet', kg: 240, factor: 0.5 },
  { title: 'Cam elyaf kumaş', kg: 80, factor: null },
];

export const impactExample = {
  deliveredKg: samples.reduce((sum, row) => sum + row.kg, 0),
  avoidedKgCo2e: samples.reduce(
    (sum, row) => (row.factor === null ? sum : sum + row.kg * row.factor),
    0,
  ),
  withoutFactor: samples.filter((row) => row.factor === null).length,
  items: samples.map(({ title, kg, factor }) => ({
    title,
    kg,
    avoidedKgCo2e: factor === null ? null : kg * factor,
    factor,
  })),
};
