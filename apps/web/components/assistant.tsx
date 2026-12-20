'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useApi } from '@/lib/api';
import {
  cardTarget,
  isId,
  sourceUrl,
  type Detail,
  type Thread,
} from '@/lib/assistant';
import type { AssistantResult } from '@/lib/types';
import { dateTime, num } from '@/lib/format';
import { Async, Badge, Button, Dialog, Empty } from './ui';
import { EnergyChart } from './energy-chart';

export function Source({
  value,
  label,
}: {
  value?: string | null;
  label?: string;
}) {
  const url = sourceUrl(value);
  return url ? (
    <a
      className="break-all text-primary underline"
      href={url}
      target="_blank"
      rel="noreferrer noopener"
    >
      {label ?? new URL(url).hostname}
    </a>
  ) : (
    <span className="break-all">
      {label ? 'Kaynak bağlantısı yok' : value || 'Kaynak yok'}
    </span>
  );
}

export function History({
  zoneId,
  active,
  close,
  resume,
}: {
  zoneId: string;
  active?: string;
  close: () => void;
  resume: (thread: Thread) => void;
}) {
  const [id, setId] = useState(active);
  const list = useApi<{ id: string; title: string; updatedAt: string }[]>(
    !id ? '/assistant/conversations?zoneId=' + zoneId : null,
  );
  const detail = useApi<Detail>(
    id && isId(id)
      ? '/assistant/conversations/' + id + '?zoneId=' + zoneId
      : null,
  );
  return (
    <Dialog title="SİM geçmişi" onClose={close}>
      {id ? (
        <>
          <Button variant="secondary" onClick={() => setId(undefined)}>
            Tüm konuşmalar
          </Button>
          <Async state={detail}>
            {(d) => (
              <>
                <ol className="my-4 max-h-[48dvh] space-y-3 overflow-auto">
                  {d.messages.map((m) => (
                    <li
                      key={m.turn}
                      className="break-words rounded-xl bg-canvas p-3 text-sm"
                    >
                      <strong>{m.question}</strong>
                      <p className="mt-2">{m.summary}</p>
                      {m.sources.map((s) => (
                        <div key={s} className="mt-1 text-xs text-muted">
                          <Source value={s} />
                        </div>
                      ))}
                    </li>
                  ))}
                </ol>
                <Button
                  onClick={() => resume({ id: d.id, revision: d.revision })}
                >
                  Bu konuşmaya devam et
                </Button>
              </>
            )}
          </Async>
        </>
      ) : (
        <Async state={list}>
          {(rows) =>
            rows.length ? (
              <ul className="divide-y divide-line">
                {rows
                  .filter((r) => isId(r.id))
                  .map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        className="w-full break-words py-3 text-left font-semibold hover:text-primary"
                        onClick={() => setId(r.id)}
                      >
                        {r.title}
                        <span className="block text-xs font-normal text-muted">
                          {dateTime(r.updatedAt)}
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            ) : (
              <Empty>Bu bölgede henüz konuşma yok.</Empty>
            )
          }
        </Async>
      )}
    </Dialog>
  );
}
const providers = {
  local: 'Yerel kurallar',
  disabled: 'Gemini kapalı · Yerel sonuç',
  deterministic: 'Yerel sorgu',
  fallback: 'Gemini kullanılamadı · Yerel sonuç',
  gemini: 'Gemini ve yetkili araçlar',
};
const labels = {
  company: 'Firma',
  listing: 'İlan',
  match: 'Eşleşme',
  energy: 'Enerji',
  map: 'Harita',
  draft: 'Taslak',
  fact: 'Bilgi',
  document: 'Belge',
};
const verbs = {
  OPEN_COMPANY: 'Firmayı incele',
  OPEN_LISTING: 'İlanı aç',
  SHOW_MATCHES: 'Eşleşmelere git',
  SHOW_ENERGY_CHART: 'Analizi aç',
  SHOW_SHIPMENTS: 'Sevkiyatları aç',
  PREPARE_DRAFT: 'Formda incele',
  FOCUS_MAP: 'Haritada seç',
};
export function Results({
  result: r,
  select,
}: {
  result: AssistantResult;
  select: (id: string) => void;
}) {
  const preview = r.status === 'draft' || r.draft;
  const cards = r.cards.map((c, i) => {
    const href =
      r.intent === 'reservation_draft' && c.action === 'PREPARE_DRAFT'
        ? '/app/operasyonlar?sekme=kapasite'
        : cardTarget(c);
    return (
      <li
        key={i}
        className="space-y-1 rounded-xl border border-line p-3 text-sm"
      >
        <div className="flex flex-wrap gap-1">
          <Badge>{labels[c.type]}</Badge>
          <Badge>
            {c.origin?.includes('DEMO')
              ? 'Örnek'
              : c.origin === 'RESEARCH'
                ? 'Araştırma'
                : c.origin === 'USER'
                  ? 'Beyan'
                  : 'Doğrulama belirtilmedi'}
          </Badge>
        </div>
        <h3 className="break-words font-bold">{c.title}</h3>
        <p className="whitespace-pre-line break-words">{c.detail}</p>
        {!!c.metrics?.length && <div className="mt-2 grid grid-cols-2 gap-2">{c.metrics.map((m,i)=><div key={i} className="rounded-lg bg-blue-50 p-2"><p className="text-xs text-muted">{m.label}</p><p className="font-bold text-primary">{m.value===null?'Veri yok':num(m.value,2)+' '+m.unit}</p></div>)}</div>}
        {c.type === 'energy' &&
          !r.energy &&
          (c.daily?.some((d) => d.kwh !== null) ? (
            <EnergyChart daily={c.daily} />
          ) : (
            <p>Günlük ölçüm yok.</p>
          ))}
        <div className="text-xs text-muted">
          <Source value={c.source} />
        </div>
        <div className="flex flex-wrap gap-3 font-semibold text-primary">
          {href && c.action && (
            <Link className="py-2" href={href}>
              {verbs[c.action]}
            </Link>
          )}
          {c.companyId && (
            <button
              type="button"
              className="py-2"
              onClick={() => select(c.companyId!)}
            >
              Haritada seç
            </button>
          )}
        </div>
      </li>
    );
  });
  const list = <ul className="space-y-2">{cards}</ul>;
  return (
    <div className="my-3 space-y-2 text-sm">
      <Badge>{r.intent === 'chat' ? 'Gemini · Genel yanıt' : providers[r.providerState] ?? 'Sağlayıcı bilinmiyor'}</Badge>
      {r.status === 'missing_data' && <p>Yeterli kayıt bulunamadı.</p>}
      {preview && (
        <div className="rounded-lg bg-amber-50 p-3 text-amber-950">
          <b>Taslak · İşlem yapılmadı</b>
          {r.draft && (
            <p>
              {r.draft.title} · {r.draft.quantity} {r.draft.unit}
            </p>
          )}
          <p>
            Tarafı, kaliteyi, geçerlilik tarihini ve yasal sınıfı formda
            doğrulayın.
          </p>
        </div>
      )}
      {r.actions.includes('SHOW_MATCHES') && (
        <Link
          href="/app/pazar?sekme=eslesme"
          className="block font-semibold text-primary"
        >
          Pazar eşleşmelerini aç
        </Link>
      )}
      {cards.length > 0 &&
        (r.energy || r.candidates?.length || r.research?.length ? (
          <details>
            <summary className="cursor-pointer py-1 font-semibold text-primary">
              Araç sonuçları ({cards.length})
            </summary>
            {list}
          </details>
        ) : (
          list
        ))}
      {r.sources.length > 0 && (
        <details>
          <summary className="cursor-pointer py-1 text-muted">
            Kaynaklar ({r.sources.length})
          </summary>
          {r.sources.map((s) => (
            <p key={s}>
              <Source value={s} />
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
