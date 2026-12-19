import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HealthController } from './health.controller.js';
import type { DbService } from './db.service.js';
test('liveness is independent from database', () => {
  const health = new HealthController({} as DbService);
  assert.deepEqual(health.live(), { status: 'ok' });
});
test('readiness fails closed if database unavailable', async () => {
  const health = new HealthController({ $queryRaw: async () => { throw new Error('offline'); } } as unknown as DbService);
  await assert.rejects(health.ready(), { message: 'Database unavailable' });
});
