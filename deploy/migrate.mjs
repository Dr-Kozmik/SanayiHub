// Only the explicitly invoked maintenance container receives an owner credential.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const { Client } = createRequire(
  new URL('../apps/api/package.json', import.meta.url),
)('pg');
const password = process.env.POSTGRES_PASSWORD;
if (!/^[0-9a-f]{64}$/i.test(password ?? ''))
  throw Error('Invalid database owner credential');
const connectionString = `postgresql://sanayihub_owner:${password}@postgres:5432/sanayihub`;
const db = new Client({ connectionString });
await db.connect();
try {
  const {
    rows: [row],
  } = await db.query(`SELECT current_database() AS name, current_user AS owner,
    (SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls FROM pg_roles WHERE rolname = 'sanayihub_api') AS privileged`);
  if (
    row.name !== 'sanayihub' ||
    row.owner !== 'sanayihub_owner' ||
    row.privileged
  )
    throw Error('Unexpected target or unsafe API role');
  execFileSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
    {
      env: { ...process.env, DATABASE_URL: connectionString },
      stdio: 'inherit',
    },
  );
  await db.query('BEGIN');
  if (row.privileged === null) {
    await db.query('CREATE ROLE sanayihub_api NOLOGIN NOINHERIT');
    console.log(
      'New API role. Set the password interactively and enable LOGIN before starting API.',
    );
  }
  await db.query(`
    GRANT CONNECT ON DATABASE sanayihub TO sanayihub_api;
    GRANT USAGE ON SCHEMA public TO sanayihub_api;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO sanayihub_api;
    REVOKE ALL ON TABLE public._prisma_migrations FROM sanayihub_api;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO sanayihub_api;
  `);
  await db.query('COMMIT');
} finally {
  await db.end();
}
