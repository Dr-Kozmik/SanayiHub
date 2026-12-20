import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { count, parseCsv } from './csv';

/** Sayılar derleme anında araştırma dosyalarından okunur; sayfaya elle yazılmaz. */
export function researchSummary() {
  const read = (name: string) => parseCsv(readFileSync(join(process.cwd(), '../../data', `antalya_osb_${name}.csv`), 'utf8'));
  const flows = read('malzeme_akislari'), links = read('iliskiler'); const evidence = count(flows, 'Kanit_Durumu'), status = count(links, 'iliski_statusu');
  return {
    companies: read('firmalar').length, materials: new Set(flows.map((f) => f.Malzeme_ID)).size, flows: flows.length, links: links.length,
    verified: evidence['DOĞRUDAN DOĞRULANMIŞ'] ?? 0, inferred: evidence['TEKNİK ÇIKARIM'] ?? 0,
    status: [['Doğrudan kullanım adayı', status['Doğrudan kullanım adayı'] ?? 0], ['Ön işlem veya aracı gereken', status['Ön işlem veya aracı gereken aday'] ?? 0], ['Bilgisi eksik', status['Bilgi eksik'] ?? 0], ['Kaynakta belgelenmiş akış', status['Belgelenmiş akış'] ?? 0]] as [string, number][],
  };
}
