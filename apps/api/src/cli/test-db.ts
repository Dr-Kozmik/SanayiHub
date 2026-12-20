/** Geliştirme verisine dokunmamak için ayrı, adı _test ile biten veritabanı hazırlar. */
import { execFileSync } from 'node:child_process';
import './env.js';
import pg from 'pg';
import { repoPath } from './env.js';
import { testDatabaseUrl } from './test-url.js';
const url = new URL(testDatabaseUrl());
const name = url.pathname.slice(1);
const adminUrl = new URL(url);
adminUrl.pathname = '/postgres';
const admin = new pg.Client({ connectionString: adminUrl.href });
await admin.connect();
if (!(await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name])).rowCount) await admin.query(`CREATE DATABASE "${name}"`);
await admin.end();
const env = { ...process.env, DATABASE_URL: url.href };
execFileSync('pnpm', ['prisma:deploy'], { cwd: repoPath(''), env, stdio: 'ignore' });
execFileSync(process.execPath, [repoPath('apps/api/dist/cli/seed-demo.js')], { env, stdio: 'inherit' });
