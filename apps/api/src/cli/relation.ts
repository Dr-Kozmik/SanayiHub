import { z } from 'zod';

const text = z.string().trim().min(1);
const unknown = (s: string) => ['', '-', 'bilinmiyor'].includes(s.toLocaleLowerCase('tr'));
const optional = z
  .string()
  .trim()
  .transform((s) => (unknown(s) ? null : s));
const source = optional.pipe(z.url({ protocol: /^https?$/ }).nullable());
const evidence = z
  .enum(['DOĞRUDAN DOĞRULANMIŞ', 'TEKNİK ÇIKARIM', 'BİLİNMİYOR'])
  .transform((s) =>
    s === 'DOĞRUDAN DOĞRULANMIŞ' ? ('REPORTED' as const) : s === 'TEKNİK ÇIKARIM' ? ('INFERRED' as const) : ('UNKNOWN' as const),
  );
const row = z.object({
  iliski_id: text,
  verici_id: text,
  alici_id: text,
  verici_malzeme_id: text,
  alici_malzeme_id: text,
  malzeme_adi: optional,
  verici_kanit_durumu: evidence,
  alici_kanit_durumu: evidence,
  verici_formu: optional,
  alici_formu: optional,
  verici_kaynak_url: source,
  alici_kaynak_url: source,
  transfer_kaniti_url: source,
  verici_kapsami: optional,
  alici_kapsami: optional,
  verici_akis_turu: optional,
  alici_akis_turu: optional,
  araci_tesis_durumu: optional,
  gerekli_on_islem: optional,
  gerekce: optional,
  dogrulanacak_bilgi: optional,
  iliski_statusu: text,
  oncelik: text,
});

export function relationData(input: Record<string, string>, companies: ReadonlySet<string>, materials: ReadonlySet<string>) {
  const result = row.safeParse(input);
  if (!result.success) throw Error(result.error.issues.map((i) => i.path.join('.')).join(', '));
  const r = result.data;
  for (const k of ['verici_id', 'alici_id'] as const) if (!companies.has(r[k])) throw Error(k);
  for (const k of ['verici_malzeme_id', 'alici_malzeme_id'] as const) if (!materials.has(r[k])) throw Error(k);
  return {
    externalId: r.iliski_id,
    giver: r.verici_id,
    receiver: r.alici_id,
    giverMaterial: r.verici_malzeme_id,
    receiverMaterial: r.alici_malzeme_id,
    fields: {
      giverEvidence: r.verici_kanit_durumu,
      receiverEvidence: r.alici_kanit_durumu,
      giverForm: r.verici_formu,
      receiverForm: r.alici_formu,
      giverFlowType: r.verici_akis_turu,
      receiverFlowType: r.alici_akis_turu,
      giverScope: r.verici_kapsami,
      receiverScope: r.alici_kapsami,
      giverSourceUrl: r.verici_kaynak_url,
      receiverSourceUrl: r.alici_kaynak_url,
      sourceUrl: r.transfer_kaniti_url,
      materialLabel: r.malzeme_adi,
      intermediaryFacilityStatus: r.araci_tesis_durumu,
      status: r.iliski_statusu,
      priority: r.oncelik,
      preprocessing: r.gerekli_on_islem,
      rationale: r.gerekce,
      toVerify: r.dogrulanacak_bilgi,
      evidence: r.iliski_statusu === 'Belgelenmiş akış' ? ('REPORTED' as const) : ('INFERRED' as const),
    },
  };
}
