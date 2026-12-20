export function apiBase(value: string | undefined, dev: boolean) {
  const base = value?.trim().replace(/\/+$/, '');
  if (
    !base ||
    !/^https?:\/\/[\w.-]+(:\d+)?\/api\/v1$/.test(base) ||
    (!dev && !base.startsWith('https:'))
  )
    return null;
  return base;
}
