import { pathToFileURL } from 'node:url';

export function validateOrigin(origin) {
  if (!URL.canParse(origin))
    throw Error('PUBLIC_ORIGIN must be an HTTPS origin');
  const url = new URL(origin);
  if (
    url.protocol !== 'https:' ||
    url.origin !== origin ||
    !/^[a-z0-9.-]+$/.test(url.hostname) ||
    url.hostname === 'localhost'
  )
    throw Error('PUBLIC_ORIGIN must be an exact HTTPS origin without a path');
}

export function validatePasswords(env) {
  if (
    env.POSTGRES_PASSWORD === env.APP_DB_PASSWORD ||
    ![env.POSTGRES_PASSWORD, env.APP_DB_PASSWORD].every((v) =>
      /^[0-9a-f]{64}$/i.test(v ?? ''),
    )
  )
    throw Error(
      'Use separate random 32-byte hex credentials for owner and API',
    );
}

export function validateRelease(env) {
  validateOrigin(env.PUBLIC_ORIGIN);
  validatePasswords(env);
  if (!/^[0-9a-f]{40}$/.test(env.RELEASE_SHA ?? ''))
    throw Error('Use a full commit SHA');
  const ports = [env.API_HOST_PORT ?? '14000', env.WEB_HOST_PORT ?? '13000'];
  if (
    ports[0] === ports[1] ||
    ports.some((p) => !/^[1-9][0-9]{3,4}$/.test(p) || +p < 1024 || +p > 65535)
  )
    throw Error('Use distinct, unprivileged loopback ports');
}

export function validateApi(env) {
  validateOrigin(env.CORS_ORIGINS);
  if (
    env.DEMO_LOGIN_ENABLED !== 'false' ||
    env.GEMINI_ENABLED !== 'false' ||
    env.NODE_ENV !== 'production' ||
    !/^postgresql:\/\/sanayihub_api:[a-f0-9]{64}@postgres:5432\/sanayihub$/i.test(
      env.DATABASE_URL ?? '',
    )
  )
    throw Error('Unsafe Server 2 API environment');
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (process.argv[2] === '--release') validateRelease(process.env);
  else validateOrigin(process.env.PUBLIC_ORIGIN);
}
