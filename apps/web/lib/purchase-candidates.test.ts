import { test } from 'node:test';
import assert from 'node:assert/strict';
import { purchaseCandidates } from './purchase-candidates.ts';
import type { Listing } from './types';

const need = (companyId: string, changes: Partial<Listing> = {}) => ({
  id: companyId, companyId, kind: 'NEED', status: 'ACTIVE', tradeType: 'SALE', origin: 'USER',
  resourceType: 'RAW_MATERIAL', quantity: '100', reservedQuantity: '0', unit: 'kg',
  material: { id: 'aluminium', name: 'Alüminyum', category: 'Metal' }, ...changes,
} as Listing);
test('same material and unit, different companies produce discovery group', () => {
  const groups = purchaseCandidates([need('a'), need('a', { id: 'second' }), need('b')]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0]?.count, 2);
  assert.equal(groups[0]?.items.length, 3);
});
test('separate demo, different unit, closed, supply, reserved and equipment', () => {
  assert.deepEqual(purchaseCandidates([need('a'), need('b', {origin:'DEMO'}), need('c',{unit:'adet'}), need('d',{status:'CLOSED'}), need('e',{kind:'SUPPLY'}), need('f',{reservedQuantity:'100'}), need('g',{resourceType:'USED_EQUIPMENT'})]), []);
});
