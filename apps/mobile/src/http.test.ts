import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { http, actor } from './api';
import { fixture } from './demo';
import { offers, shipments } from './opsModels';
test('Bearer only, 401 expires, other errors preserve session, no fallback', async (t) => {
  let expired = 0;
  const api = http(
    'https://example.invalid/api/v1',
    'test-only',
    () => expired++,
  );
  let status = 401;
  const calls = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, options: RequestInit) => {
      assert.equal(options.credentials, 'omit');
      assert.equal(
        new Headers(options.headers).get('Authorization'),
        'Bearer test-only',
      );
      return Response.json({}, { status });
    },
  );
  for (status of [401, 403, 404, 429, 400, 200])
    await assert.rejects(api('/auth/me', actor));
  assert.equal(expired, 1);
  assert.equal(calls.mock.callCount(), 6);
});
test('offline errors do not expose credentials or trigger demo', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw Error('internal');
  });
  await assert.rejects(
    http('https://example.invalid/api/v1', null, () => {})(
      '/auth/options',
      z.unknown(),
    ),
    /Bağlantı/,
  );
});
test('demo resolves actor, operations and typed resource suggestions', async () => {
  const api = fixture();
  await api('/auth/me', actor);
  await api('/offers', offers);
  await api('/shipments', shipments);
  await api(
    '/assistant/query',
    z.object({
      intent: z.literal('resource_match'),
      candidates: z.array(z.object({ listingId: z.string() })).min(1),
    }),
    { zoneId: 'zone', text: 'Alüminyum' },
  );
  await assert.rejects(api('/unknown', z.unknown()));
});
test('MFA challenge does not invalidate a different session or echo server data', async (t) => {
  let expired = false;
  const api = http('https://example.invalid/api/v1', null, () => {
    expired = true;
  });
  t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(
        JSON.stringify({ code: 'MFA_REQUIRED', message: 'do not echo' }),
        { status: 401 },
      ),
  );
  await assert.rejects(
    api('/auth/mobile/login', z.unknown(), { email: 'synthetic@example.test' }),
    /kurtarma kodu/i,
  );
  assert.equal(expired, false);
});
