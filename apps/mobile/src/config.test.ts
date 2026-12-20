import test from 'node:test';
import assert from 'node:assert/strict';
import { apiBase } from './config';
test('API scope and transport', () => {
  const local = 'http://localhost:4000/api/v1';
  assert.equal(apiBase(local, false), null);
  assert.equal(apiBase(local + '/', true), local);
  assert.equal(apiBase('https://test.invalid', false), null);
});
