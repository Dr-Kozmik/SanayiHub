import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectIntent, findMaterials, similarMaterials, parseQuantity } from './intent.js';
const materials = ['Alüminyum levha (demo)', 'Alüminyum talaş (demo)', 'Alüminyum', 'Ahşap palet (demo)', 'Karbon Çelik', 'Cam elyaf kumaş (demo)'].map((name) => ({ id: name, name }));
const names = (t: string) => findMaterials(t, materials).map((m) => m.name);
test('Türkçe miktar biçimleri', () => {
  assert.deepEqual(parseQuantity('500 kg alüminyum'), { quantity: 500, unit: 'kg' });
  assert.deepEqual(parseQuantity('1.250,5 kilo'), { quantity: 1250.5, unit: 'kg' });
  assert.deepEqual(parseQuantity('2,5 TON'), { quantity: 2.5, unit: 't' });
  assert.deepEqual(parseQuantity('3 gün'), { quantity: null, unit: null });
});
test('malzeme bulma ek ve aksan farkına dayanıklıdır', () => {
  assert.equal(names('500 kg alüminyum için uygun alıcıları göster')[0], 'Alüminyum');
  assert.equal(names('ALUMINYUM LEVHA satmak istiyorum')[0], 'Alüminyum levha (demo)');
  assert.equal(names('ahşap palete ihtiyacım var')[0], 'Ahşap palet (demo)');
  assert.deepEqual(names('enerji tüketimini analiz et'), []);
});
test('niyet ve yön', () => {
  assert.deepEqual([detectIntent('500 kg alüminyum için uygun alıcıları göster', true)].map((i) => [i.intent, i.direction, i.quantity]), [['resource_match', 'find_buyers', 500]]);
  assert.equal(detectIntent('palet tedarikçisi bul', true).direction, 'find_suppliers');
  assert.deepEqual([detectIntent('son 14 gün enerji', false)].map((i) => [i.intent, i.days]), [['energy_analysis', 14]]);
  assert.equal(detectIntent('metal sektöründeki firmalar', false).intent, 'ecosystem_query');
  assert.equal(detectIntent('bekleyen tekliflerim', false).intent, 'operations');
  assert.equal(detectIntent('bana şiir yaz', false).intent, 'unsupported');
});
test('Atık öneki alıcı malzemesini arama dışında bırakmaz', () => {
  const catalog = [{ id: 'MAT-101', name: 'Atık Plastik Hurdası (PE / PP / Karışık Termoplastik)' }];
  assert.deepEqual(findMaterials('Atık Plastik Hurdası tedarikçisi bul', catalog), catalog);
  assert.deepEqual(findMaterials('Atık', catalog), []);
});

test('tam yazılan çok sözcüklü malzeme benzerine kaymaz, belirsiz sözcük seçenek sunar', () => {
  const list = ['Alüminyum levha (demo)', 'Alüminyum talaş (demo)', 'Ahşap Talaşı ve Tozu'].map((name) => ({ id: name, name }));
  assert.deepEqual(findMaterials('300 kg alüminyum talaş için alıcı bul', list).map((m) => m.name), ['Alüminyum talaş (demo)']);
  assert.equal(findMaterials('500 kg alüminyum için alıcı bul', list).length, 2);
  assert.deepEqual(similarMaterials('talaş için alıcı bul', list.map((m) => m.name)), ['Ahşap Talaşı ve Tozu', 'Alüminyum talaş (demo)']);
});
