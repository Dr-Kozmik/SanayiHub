'use client';
import { useCallback, useEffect, useState } from 'react';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly fields: Record<string, string> = {}) { super(message); }
}
export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal; headers?: Record<string, string> } = {}): Promise<T> {
  const timeout = AbortSignal.timeout(45000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let res: Response;
  let text: string;
  try {
    res = await fetch(BASE + path, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'), credentials: 'include', signal,
      headers: { ...(options.body === undefined ? {} : { 'content-type': 'application/json' }), ...options.headers },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    text = await res.text();
  } catch (e) {
    if (timeout.aborted) throw new ApiError(0, 'İstek zaman aşımına uğradı. Tekrarlamadan önce işlem durumunu kontrol edin.');
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'Sunucuya ulaşılamıyor. Bağlantınızı kontrol edip yeniden deneyin.');
  }
  const fallback: Record<number,string> = {401:'Oturumunuz sona erdi. Yeniden giriş yapın.',403:'Bu işlem için yetkiniz yok.',409:'Kayıt değişti. Yenileyin.',429:'İstek sınırına ulaştınız. Lütfen bekleyin.'};
  let data;
  try { data = text ? JSON.parse(text) : null; }
  catch { throw new ApiError(res.status, fallback[res.status] ?? 'Sunucu yanıtı okunamadı.'); }
  if (!res.ok) {
    const fields = Object.fromEntries(((Array.isArray(data?.errors) ? data.errors : []) as { field: string; message: string }[]).map((x) => [x.field, x.message]));
    throw new ApiError(res.status, res.status < 500 && typeof data?.message === 'string' ? data.message : fallback[res.status] ?? 'Beklenmeyen hata', fields);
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
