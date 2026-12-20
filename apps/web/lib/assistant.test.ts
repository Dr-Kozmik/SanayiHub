import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceUrl, readResult, validCard, cardTarget } from './assistant.ts';
import type { AssistantResult } from './types';
const id = '805379fc-ca04-4426-8558-01bc9863ce67';
const company = {
  type: 'company',
  title: 'A',
  source: 'companies',
  detail: 'Firma',
  companyId: id,
  action: 'OPEN_COMPANY',
} as const;
test('SİM accepts only fixed routes and scoped, typed cards', () => {
  const r = {
    conversationId: id,
    revision: 1,
    message: '',
    title: '',
    zoneId: id,
    authorizedEntityIds: [id],
    sources: [],
    actions: ['OPEN_COMPANY'],
    cards: [
      company,
      { ...company, companyId: '../' },
      { ...company, action: 'DELETE' },
      { ...company, companyId: id.replace('80', '90') },
    ],
  } as unknown as AssistantResult;
  assert.deepEqual(readResult(r, id).cards, [company]);
  assert.throws(() => readResult(r, 'other'));
  assert.throws(() => readResult(r, id, { id, revision: 1 }));
  assert.equal(cardTarget(company), '/app/firmalar/' + id);
  assert.equal(validCard({ ...company, daily: [null] }), false);
});
test('Only public HTTP(S) link syntax without userinfo', () => {
  for (const x of [
    'javascript:alert(1)',
    'data:text/html,',
    '//host',
    'https://x:y@host',
    '',
  ])
    assert.equal(sourceUrl(x), null);
  assert.equal(sourceUrl('https://example.org/a'), 'https://example.org/a');
});
