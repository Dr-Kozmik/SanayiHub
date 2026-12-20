'use client';
import { ActivityPreview } from '@/components/activity-preview';
import { SectionTitle } from '@/components/detail-ui';
import Link from 'next/link';
import { useState } from 'react';
import { useSession } from '@/components/session';
import {
  Async,
  Badge,
  Button,
  Empty,
  ErrorBox,
  inputClass,
  PageHeader,
  Panel,
} from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { dateTime } from '@/lib/format';
import type { Page, Ref } from '@/lib/types';

type Thread = {
  id: string;
  listing: { title: string; id: string };
  counterparty: Ref;
  latest: { body: string } | null;
  unread: number;
  updatedAt: string;
};
type Preferences = {
  notifyMatches: boolean;
  notifyLogistics: boolean;
  notifyMessages: boolean;
};
const options = {
  notifyMatches: 'Yeni eşleşmeler',
  notifyLogistics: 'Lojistik',
  notifyMessages: 'Gelen mesajlar',
} as const;
type Notifications = {
  unread: number;
  preferences?: Preferences;
  items: {
    id: string;
    text: string;
    link: string | null;
    readAt: string | null;
    createdAt: string;
  }[];
};
function Threads() {
  const [q, setQ] = useState({ page: 1, search: '' });
  const rows = useApi<Page<Thread>>(
    '/threads?pageSize=12&page=' +
      q.page +
      (q.search ? '&search=' + encodeURIComponent(q.search) : ''),
  );
  return (
    <Panel title={<SectionTitle icon="chat">Teklif görüşmeleri</SectionTitle>}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQ({
            page: 1,
            search: String(new FormData(e.currentTarget).get('search')).trim(),
          });
        }}
        className="mb-4 flex gap-2 [&_input]:min-w-0"
      >
        <input
          type="search"
          name="search"
          aria-label="Görüşmelerde ara"
          placeholder="Firma, ilan veya mesaj"
          maxLength={100}
          className={inputClass}
        />
        <Button type="submit">Ara</Button>
        <Button variant="secondary" onClick={rows.reload}>
          Yenile
        </Button>
      </form>
      <Async state={rows}>
        {(p) =>
          p.total ? (
            <>
              <ul className="divide-y divide-line">
                {p.items.map((t) => (
                  <li
                    key={t.id}
                    className="rounded-xl p-3 text-sm transition hover:bg-slate-50"
                  >
                    <Link
                      className="block hover:text-primary"
                      href={'/app/operasyonlar/teklif/' + t.id}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-bold">
                          <span
                            aria-hidden
                            className="grid size-9 place-items-center rounded-full bg-blue-50 text-primary"
                          >
                            {t.counterparty.name
                              .slice(0, 1)
                              .toLocaleUpperCase('tr')}
                          </span>
                          {t.counterparty.name}
                        </span>
                        {t.unread > 0 && <Badge>{t.unread} okunmadı</Badge>}
                        <span className="text-xs text-muted">
                          {dateTime(t.updatedAt)}
                        </span>
                      </span>
                      <span className="mt-2 line-clamp-2 break-words text-muted">
                        {t.latest?.body ?? 'Henüz mesaj yok'}
                      </span>
                    </Link>
                    <Link
                      className="mt-1 block break-words text-xs text-primary hover:underline"
                      href={'/app/pazar/' + t.listing.id}
                    >
                      İlan · {t.listing.title}
                    </Link>
                  </li>
                ))}
              </ul>
              {p.total > p.pageSize && (
                <div className="flex items-center justify-between">
                  <Button
                    variant="secondary"
                    disabled={q.page === 1}
                    onClick={() => setQ({ ...q, page: q.page - 1 })}
                  >
                    Önceki
                  </Button>
                  {q.page} / {Math.ceil(p.total / p.pageSize)}
                  <Button
                    variant="secondary"
                    disabled={q.page * p.pageSize >= p.total}
                    onClick={() => setQ({ ...q, page: q.page + 1 })}
                  >
                    Sonraki
                  </Button>
                </div>
              )}
            </>
          ) : (
            <>
            <Empty>
              {q.search
                ? 'Eşleşen görüşme yok.'
                : 'Teklifleriniz burada listelenecek.'}
            </Empty>
            {!q.search && <ActivityPreview section="messages" />}
            </>
          )
        }
      </Async>
    </Panel>
  );
}
export default function Messages() {
  const { me } = useSession();
  const list = useApi<Notifications>('/notifications');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  async function change(preferences?: Preferences) {
    setBusy(true);
    setError('');
    setSaved('');
    try {
      await api('/notifications/' + (preferences ? 'preferences' : 'read'), {
        method: 'POST',
        body: preferences,
      });
      list.reload();
      setSaved(
        preferences ? 'Firma tercihleri kaydedildi.' : 'Bildirimler okundu.',
      );
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader title="Mesajlar" />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {me.companyId && <Threads key={me.companyId} />}
        <Panel title={<SectionTitle icon="spark">Bildirimler</SectionTitle>}>
          {error && <ErrorBox error={error} />}
          <p role="status" className="text-sm text-muted">
            {saved}
          </p>
          <Async state={list}>
            {(d) => (
              <>
                {d.preferences && me.isCompanyAdmin && (
                  <details className="mb-3 rounded-xl bg-slate-50 px-3 py-1 text-sm">
                    <summary className="cursor-pointer py-2 font-semibold text-primary">
                      Firma bildirim tercihleri
                    </summary>
                    <form
                      className="space-y-2"
                      key={JSON.stringify(d.preferences)}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        void change({
                          notifyMessages: f.has('notifyMessages'),
                          notifyMatches: f.has('notifyMatches'),
                          notifyLogistics: f.has('notifyLogistics'),
                        });
                      }}
                    >
                      {(Object.keys(options) as (keyof Preferences)[]).map(
                        (k) => (
                          <label key={k} className="flex gap-2 py-1">
                            <input
                              type="checkbox"
                              name={k}
                              defaultChecked={d.preferences?.[k]}
                            />
                            {options[k]}
                          </label>
                        ),
                      )}
                      <Button type="submit" disabled={busy}>
                        Tercihleri kaydet
                      </Button>
                    </form>
                  </details>
                )}
                {d.unread > 0 && (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => change()}
                  >
                    Tümünü okundu say ({d.unread})
                  </Button>
                )}
                {d.items.length === 0 ? (
                  <><Empty>Bildirim yok.</Empty><ActivityPreview section="notifications" /></>
                ) : (
                  <ul className="divide-y divide-line">
                    {d.items.map((n) => (
                      <li
                        key={n.id}
                        className="rounded-xl p-3 text-sm transition hover:bg-slate-50"
                      >
                        <Link
                          href={
                            n.link &&
                            /^\/(pazar|operasyonlar|ayarlar|firmalar)(\/|\?|$)/.test(
                              n.link,
                            )
                              ? `/app${n.link}`
                              : '#'
                          }
                          className={
                            n.readAt
                              ? 'hover:text-primary'
                              : 'font-bold hover:text-primary'
                          }
                        >
                          {!n.readAt && (
                            <span
                              aria-label="Okunmadı"
                              className="mr-2 inline-block size-2 rounded-full bg-primary"
                            />
                          )}
                          {n.text}
                        </Link>
                        <p className="mt-1 text-xs text-muted">
                          {dateTime(n.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Async>
        </Panel>
      </div>
    </>
  );
}
