import type { AssistantResult } from './types';

const kinds = [
  'company',
  'listing',
  'match',
  'energy',
  'map',
  'draft',
  'fact',
  'document',
] as const;
const actions = [
  'OPEN_COMPANY',
  'OPEN_LISTING',
  'FOCUS_MAP',
  'SHOW_MATCHES',
  'SHOW_ENERGY_CHART',
  'SHOW_SHIPMENTS',
  'PREPARE_DRAFT',
] as const;
export type Action = (typeof actions)[number];
export interface Card {
  type: (typeof kinds)[number];
  title: string;
  detail: string;
  source: string;
  id?: string;
  companyId?: string;
  listingId?: string;
  action?: Action;
  origin?: string;
  daily?: { date: string; kwh: number | null }[];
  metrics?: {label:string;value:number|null;unit:string}[];
}
export interface Thread {
  id: string;
  revision: number;
}
export interface Detail extends Thread {
  messages: {
    question: string;
    summary: string;
    turn: number;
    sources: string[];
  }[];
}
export const isId = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
export function sourceUrl(value?: string | null) {
  if (!value || !/^https?:\/\//i.test(value)) return null;
  try {
    const u = new URL(value);
    return u.username || u.password ? null : u.href;
  } catch {
    return null;
  }
}
export function validCard(value: unknown): value is Card {
  if (!value || typeof value !== 'object') return false;
  const c = value as Card;
  return (
    kinds.includes(c.type) &&
    (!('action' in c) || actions.includes(c.action!)) &&
    [c.title, c.detail, c.source].every(
      (v) => typeof v === 'string' && v.length <= 2000,
    ) &&
    [c.companyId, c.id, c.listingId].every((v) => v === undefined || isId(v)) &&
    (c.origin === undefined || typeof c.origin === 'string') &&
    (c.metrics === undefined || (Array.isArray(c.metrics) && c.metrics.length <= 8 && c.metrics.every(m=>m && typeof m.label==='string' && m.label.length<=100 && typeof m.unit==='string' && m.unit.length<=24 && (m.value===null || Number.isFinite(m.value))))) &&
    (c.daily === undefined ||
      (Array.isArray(c.daily) &&
        c.daily.length <= 31 &&
        c.daily.every(
          (d) =>
            d &&
            typeof d.date === 'string' &&
            (d.kwh === null || Number.isFinite(d.kwh)),
        )))
  );
}
export function readResult(
  r: AssistantResult,
  zoneId: string,
  thread?: Thread,
) {
  if (
    !r ||
    !isId(r.conversationId) ||
    !Number.isInteger(r.revision) ||
    r.revision < 1 ||
    (thread &&
      (thread.id !== r.conversationId || r.revision <= thread.revision)) ||
    r.zoneId !== zoneId ||
    typeof r.message !== 'string' ||
    typeof r.title !== 'string' ||
    !Array.isArray(r.authorizedEntityIds) ||
    !r.authorizedEntityIds.every(isId) ||
    !Array.isArray(r.cards) ||
    r.cards.length > 20 ||
    !Array.isArray(r.actions) ||
    !Array.isArray(r.sources) ||
    !r.sources.every((v) => typeof v === 'string')
  )
    throw Error('SİM yanıtı okunamadı. Geçmişi yenileyin.');
  return {
    ...r,
    actions: r.actions.filter((a) => actions.includes(a)),
    cards: r.cards
      .filter(validCard)
      .filter(
        (c) =>
          (!c.companyId || r.authorizedEntityIds.includes(c.companyId)) &&
          (!c.action || r.actions.includes(c.action)),
      ),
  };
}
export function cardTarget(c: Card) {
  switch (c.action) {
    case 'OPEN_COMPANY':
      return c.companyId && '/app/firmalar/' + c.companyId;
    case 'OPEN_LISTING':
      return c.listingId && '/app/pazar/' + c.listingId;
    case 'SHOW_MATCHES':
      return '/app/pazar?sekme=eslesme';
    case 'SHOW_ENERGY_CHART':
      return '/app/analitik';
    case 'SHOW_SHIPMENTS':
      return '/app/operasyonlar?sekme=lojistik';
    case 'PREPARE_DRAFT':
      return c.listingId ? '/app/pazar/' + c.listingId : '/app/pazar/yeni';
  }
}
