import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { locationOf, readCandidates } from './location.js';

test('adres adayları bina sayılmaz ve koordinatı dışarı verilmez', () => {
  const all = readCandidates();
  assert.equal(locationOf({ origin: 'RESEARCH', hasFootprint: false }, all.get('AOSB-266')), 'address_point_candidate');
  assert.equal(locationOf({ origin: 'RESEARCH', hasFootprint: false }, all.get('AOSB-139')), 'address_only');
  assert.equal(all.get('AOSB-139')!.length, 2, 'aynı firmanın iki adresi korunur');
  assert.ok(!JSON.stringify([...all.values()]).includes('researchPoint'));
  assert.equal(locationOf({ origin: 'RESEARCH', hasFootprint: false }), 'unknown');
  assert.equal(locationOf({ origin: 'DEMO', hasFootprint: true }), 'demo');
});
test('dört kaynaklı bina doğru OSM kaydına bağlı', () => {
  const { facilities } = JSON.parse(readFileSync(new URL('../../../../data/normalized/aosb_tesis_konumlari.json', import.meta.url), 'utf8')) as { facilities: { company: string; osmWayId: number }[] };
  const csv = readFileSync(new URL('../../../../data/antalya_osb_firmalar_zenginlestirilmis.csv', import.meta.url), 'utf8');
  const id = (name: string) => csv.split('\n').find((l) => l.includes(name))?.match(/AOSB-\d{3}/)?.[0];
  assert.deepEqual(Object.fromEntries(facilities.map((f) => [id(f.company), f.osmWayId])), { 'AOSB-013': 325011539, 'AOSB-003': 325011538, 'AOSB-276': 1503298802, 'AOSB-019': 401476783 });
});
