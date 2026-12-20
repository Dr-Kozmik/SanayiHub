import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from './csv.js';
import { relationData } from './relation.js';
const rows = parseCsv(readFileSync(new URL('../../../../data/antalya_osb_iliskiler.csv', import.meta.url), 'utf8'));
const companies = new Set(rows.flatMap((r) => [r.verici_id!, r.alici_id!]));
const materials = new Set(rows.flatMap((r) => [r.verici_malzeme_id!, r.alici_malzeme_id!]));
test('ilişki tarafları ve transfer kanıtı kaynaktan bağımsız korunur', () => {
  for (const r of rows) {
    const d = relationData(r, companies, materials);
    assert.deepEqual(
      [
        d.giverMaterial,
        d.receiverMaterial,
        d.fields.giverForm,
        d.fields.receiverForm,
        d.fields.giverSourceUrl,
        d.fields.receiverSourceUrl,
        d.fields.sourceUrl,
        d.fields.intermediaryFacilityStatus,
      ],
      [
        r.verici_malzeme_id,
        r.alici_malzeme_id,
        r.verici_formu,
        r.alici_formu,
        r.verici_kaynak_url,
        r.alici_kaynak_url,
        r.transfer_kaniti_url || null,
        r.araci_tesis_durumu,
      ],
    );
    assert.equal(d.fields.giverEvidence === d.fields.receiverEvidence, r.verici_kanit_durumu === r.alici_kanit_durumu);
  }
});
test('geçersiz alıcı, kaynak ve kanıt yoksayılmaz', () => {
  for (const bad of [
    { alici_malzeme_id: 'invalid' },
    { verici_kanit_durumu: 'constructor' },
    { alici_kaynak_url: 'javascript:test' },
  ] as Record<string, string>[])
    assert.throws(() => relationData({ ...rows[0], ...bad }, companies, materials));
});
