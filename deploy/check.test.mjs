import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { validateApi, validateRelease } from './check.mjs';

const hex = () => randomBytes(32).toString('hex');
const env = {
  PUBLIC_ORIGIN: 'https://sanayi.example.org',
  RELEASE_SHA: '0'.repeat(40),
  POSTGRES_PASSWORD: hex(),
  APP_DB_PASSWORD: hex(),
  API_HOST_PORT: '14100',
  WEB_HOST_PORT: '13100',
};
test('exact HTTPS origin, separate credentials, unique ports and a pinned release', () => {
  validateRelease(env);
  for (const bad of [
    { PUBLIC_ORIGIN: 'http://example.org' },
    { PUBLIC_ORIGIN: 'https://example.org/' },
    { PUBLIC_ORIGIN: 'https://*.example.org' },
    { PUBLIC_ORIGIN: 'https://example.org,bad' },
    { PUBLIC_ORIGIN: 'https://one.test,https://two.test' },
    { PUBLIC_ORIGIN: 'https://x:y@example.org' },
    { POSTGRES_PASSWORD: env.APP_DB_PASSWORD },
    { APP_DB_PASSWORD: '' },
    { RELEASE_SHA: 'latest' },
    { API_HOST_PORT: env.WEB_HOST_PORT },
    { WEB_HOST_PORT: '70000' },
  ])
    assert.throws(() => validateRelease({ ...env, ...bad }));
});
test('runtime refuses privileged database and demonstration or paid options', () => {
  const safe = {
    DATABASE_URL:
      'postgresql://sanayihub_api:' + hex() + '@postgres:5432/sanayihub',
    NODE_ENV: 'production',
    CORS_ORIGINS: env.PUBLIC_ORIGIN,
    DEMO_LOGIN_ENABLED: 'false',
    GEMINI_ENABLED: 'false',
  };
  validateApi(safe);
  for (const bad of [
    { DATABASE_URL: safe.DATABASE_URL.replace('_api', '_owner') },
    { GEMINI_ENABLED: 'true' },
    { DEMO_LOGIN_ENABLED: 'true' },
  ])
    assert.throws(() => validateApi({ ...safe, ...bad }));
});
test('isolated compose with no public service ports or secrets in web build', () => {
  const raw = execFileSync(
    'docker',
    [
      'compose',
      '--env-file',
      '/dev/null',
      '-f',
      'deploy/compose.production.yml',
      '--profile',
      'maintenance',
      'config',
      '--format',
      'json',
    ],
    {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env },
    },
  );
  const { services: s, networks } = JSON.parse(raw);
  assert.equal(networks.database.internal, true);
  assert.equal(s.postgres.ports, undefined);
  for (const svc of [s.api, s.web])
    assert.equal(svc.ports[0].host_ip, '127.0.0.1');
  for (const svc of [s.api, s.web, s.postgres])
    assert.ok(svc.healthcheck?.test?.length);
  assert.ok(!JSON.stringify(s.api).includes(env.POSTGRES_PASSWORD));
  assert.ok(!JSON.stringify(s.web).includes(env.APP_DB_PASSWORD));
  assert.ok(!JSON.stringify(s.web).includes(env.POSTGRES_PASSWORD));
  assert.equal(s.web.build.args.PUBLIC_ORIGIN, env.PUBLIC_ORIGIN);
  validateApi(s.api.environment);
});
