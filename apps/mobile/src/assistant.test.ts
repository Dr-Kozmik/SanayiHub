import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer } from './assistant';
const old = {
  provider: 'rules',
  intent: 'energy_analysis',
  summary: 'Ölçüm yok',
};
test('eski yanıtı ve eksik ölçümü korur, keyfi eylemi reddeder', () => {
  assert.deepEqual(answer.parse(old), old);
  const card = {
    type: 'energy',
    source: 'energy/summary',
    title: 'Enerji',
    detail: 'Test',
    daily: [{ date: '2026-12-01', kwh: null }],
  };
  assert.equal(
    answer.parse({ ...old, cards: [card] }).cards?.[0]?.daily?.[0]?.kwh,
    null,
  );
  assert.equal(
    answer.safeParse({ ...old, cards: [{ ...card, action: 'SEND_OFFER' }] })
      .success,
    false,
  );
});
