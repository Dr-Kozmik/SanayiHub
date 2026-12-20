/** Entegrasyon testleri için gerçek HTTP istemcisi; yalnız *_test veritabanına bağlanır. */
import 'reflect-metadata';
import './cli/env.js';
import { NestFactory } from '@nestjs/core';
import { testDatabaseUrl } from './cli/test-url.js';

export interface Reply { status: number; body: any } // eslint-disable-line @typescript-eslint/no-explicit-any
export type Client = (method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<Reply>;

export async function startTestApp() {
  process.env.DATABASE_URL = testDatabaseUrl();
  process.env.DEMO_LOGIN_ENABLED = 'true';
  process.env.GEMINI_ENABLED = 'false';
  const { AppModule } = await import('./app.module.js');
  const { configure } = await import('./app.setup.js');
  const { DbService } = await import('./db.service.js');
  const app = configure(await NestFactory.create(AppModule, { logger: ['error'] }));
  await app.listen(0, '127.0.0.1');
  const base = `${await app.getUrl()}/api/v1`;
  const client = (cookie = ''): Client => async (method, path, body, headers = {}) => {
    const init: RequestInit = { method, headers: { 'content-type': 'application/json', cookie, ...headers } };
    if (body !== undefined) init.body = JSON.stringify(body);
    const res = await fetch(base + path, init);
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  const session = async (path: string, body: unknown) => {
    const res = await fetch(`${base}/auth/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
    return client(res.headers.getSetCookie()[0]!.split(';')[0]!);
  };
  return { app, db: app.get(DbService), anonymous: client(), demo: (u: string) => session('demo', { email: `${u}@demo.simbiyoz.local` }), register: (b: unknown) => session('register', b) };
}
