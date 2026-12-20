import { z } from 'zod';
export const ref = z.object({ id: z.string(), name: z.string() });
export const actor = z.object({
  userId: z.string(),
  name: z.string(),
  company: ref.nullable(),
  companyZoneId: z.string().nullable(),
});
export type Actor = z.infer<typeof actor>;
export type Client = <T>(
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  signal?: AbortSignal,
) => Promise<T>;
const errors: Record<number, string> = {
  400: 'Alanları kontrol edin',
  401: 'Oturum geçersiz. Yeniden giriş yapın',
  403: 'Bu işlem için yetkiniz yok',
  404: 'Kayıt bulunamadı',
  409: 'Kayıt değişti veya işlem çakıştı. Güncel bilgiyi kontrol edin',
  429: 'Çok fazla istek. Bir süre bekleyin',
};
export function http(
  base: string,
  token: string | null,
  onExpired: () => void,
): Client {
  return async (path, schema, body, signal) => {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    const timer = setTimeout(
      cancel,
      path === '/assistant/query' ? 35000 : 15000,
    );
    signal?.addEventListener('abort', cancel);
    if (signal?.aborted) cancel();
    try {
      const response = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        credentials: 'omit',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      }).catch(() => {
        throw Error('Bağlantı kurulamadı. Ağınızı kontrol edin');
      });
      if (response.status === 401 && path === '/auth/mobile/login') {
        const body = await response.json().catch(() => null);
        if (body?.code === 'MFA_REQUIRED')
          throw Error(
            'Parolanızı ve e-postanıza gönderilen kodu girin. Kurtarma kodu da kullanabilirsiniz.',
          );
        throw Error(
          'Giriş bilgilerinizi ve varsa doğrulama kodunu kontrol edin.',
        );
      }
      if (response.status === 401) onExpired();
      if (!response.ok)
        throw Error(errors[response.status] ?? 'Sunucu yanıt vermedi');
      const data = schema.safeParse(await response.json());
      if (!data.success) throw Error('Beklenmeyen sunucu yanıtı');
      return data.data;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  };
}
