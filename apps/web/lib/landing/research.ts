import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { count, parseCsv } from './csv';

/** Atık, yan ürün veya ikincil ham madde: bir firmanın verebileceği çıktı. */
const OUTPUT = new Set(['ATIK', 'YAN_URUN', 'POTANSIYEL_IKINCIL_HAMMADDE']); const INPUT = new Set(['ANA_HAMMADDE', 'YARDIMCI_MALZEME']);

/** Sayılar derleme anında araştırma dosyalarından okunur; sayfaya elle yazılmaz. */
export function researchSummary() {
  const read = (name: string) => parseCsv(readFileSync(join(process.cwd(), '../../data', `antalya_osb_${name}.csv`), 'utf8'));
  const firms = read('firmalar'), flows = read('malzeme_akislari'), links = read('iliskiler'); const evidence = count(flows, 'Kanit_Durumu'), status = count(links, 'iliski_statusu');
  const outputs = flows.filter((f) => OUTPUT.has(f.Akis_Turu ?? ''));
  // Bir firmada çıktı, başka bir firmada girdi olarak geçen malzeme.
  const outBy = new Map<string, Set<string>>(); for (const f of outputs) outBy.set(f.Malzeme_ID!, (outBy.get(f.Malzeme_ID!) ?? new Set()).add(f.Kayit_ID!));
  const shared = new Set(flows.filter((f) => INPUT.has(f.Akis_Turu ?? '') && outBy.get(f.Malzeme_ID!) && [...outBy.get(f.Malzeme_ID!)!].some((id) => id !== f.Kayit_ID)).map((f) => f.Malzeme_ID));
  const sectors = Object.entries(count(firms, 'Sektör')).filter(([k]) => k).sort((a, b) => b[1] - a[1]);
  return {
    companies: firms.length, materials: new Set(flows.map((f) => f.Malzeme_ID)).size, flows: flows.length, links: links.length,
    verified: evidence['DOĞRUDAN DOĞRULANMIŞ'] ?? 0, inferred: evidence['TEKNİK ÇIKARIM'] ?? 0,
    status: [['Doğrudan kullanım adayı', status['Doğrudan kullanım adayı'] ?? 0], ['Ön işlem veya aracı gereken', status['Ön işlem veya aracı gereken aday'] ?? 0], ['Bilgisi eksik', status['Bilgi eksik'] ?? 0], ['Kaynakta belgelenmiş akış', status['Belgelenmiş akış'] ?? 0]] as [string, number][],
    need: {
      outputFirms: new Set(outputs.map((f) => f.Kayit_ID)).size, outputFirmsVerified: new Set(outputs.filter((f) => f.Kanit_Durumu === 'DOĞRUDAN DOĞRULANMIŞ').map((f) => f.Kayit_ID)).size,
      linkedFirms: new Set(links.flatMap((l) => [l.verici_id, l.alici_id])).size, givers: new Set(links.map((l) => l.verici_id)).size, takers: new Set(links.map((l) => l.alici_id)).size,
      sharedMaterials: shared.size, documented: status['Belgelenmiş akış'] ?? 0, preprocess: status['Ön işlem veya aracı gereken aday'] ?? 0,
      sectors: sectors.length, topSectors: sectors.slice(0, 5),
    },
  };
}
