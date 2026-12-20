'use client';
import { useCallback, useEffect, useState } from 'react';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly fields: Record<string, string> = {}) { super(message); }
}
export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal; headers?: Record<string, string> } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'), credentials: 'include', signal: options.signal,
      headers: { ...(options.body === undefined ? {} : { 'content-type': 'application/json' }), ...options.headers },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'Sunucuya ulaşılamıyor. Bağlantınızı kontrol edip yeniden deneyin.');
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const fields = Object.fromEntries(((data?.errors ?? []) as { field: string; message: string }[]).map((x) => [x.field, x.message]));
    throw new ApiError(res.status, data?.message ?? 'Beklenmeyen hata', fields);
  }
  return data as T;
}
export const message = (e: unknown) => {
  if (e instanceof ApiError && Object.keys(e.fields).length) return `${e.message}: ${Object.values(e.fields).join(', ')}`;
  return e instanceof Error ? e.message : 'Beklenmeyen hata';
};

/** path null iken istek atılmaz. Yol değişince önceki veri gösterilmez; reload sırasında korunur. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: Error }>({ path: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    api<T>(path, { signal: abort.signal }).then(
      (data) => setState({ path, data }),
      (error: Error) => { if (error.name !== 'AbortError') setState({ path, error }); },
    );
    return () => abort.abort();
  }, [path, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = state.path === path;
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, loading: !!path && !current, reload };
}
