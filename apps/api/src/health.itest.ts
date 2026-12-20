import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './testing.js';

test('container probes are public, database-backed readiness stays outside /api/v1', async () => {
  const { app } = await startTestApp();
  try {
    for (const [path, status] of [['live', 'ok'], ['ready', 'ready']] as const) {
      const response = await fetch(`${await app.getUrl()}/health/${path}`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { status });
    }
  } finally {
    await app.close();
  }
});
