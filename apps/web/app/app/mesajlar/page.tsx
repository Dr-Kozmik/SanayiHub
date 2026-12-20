'use client';
import Link from 'next/link';
import { useSession } from '@/components/session';
import { Async, Button, Empty, PageHeader, Panel } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { dateTime } from '@/lib/format';
export default function Messages() {
  const { me } = useSession();
  const list = useApi<{ unread: number; items: { id: string; text: string; link: string | null; readAt: string | null; createdAt: string }[] }>('/notifications');
  return <><PageHeader title="Mesajlar">{me.companyId && !!list.data?.unread && <Button variant="secondary" onClick={async () => { await api('/notifications/read', { method: 'POST' }); list.reload(); }}>Tümünü okundu say</Button>}</PageHeader>
    <Panel><Async state={list}>{(d) => d.items.length === 0 ? <Empty>Bildirim veya mesaj yok.</Empty> : <ul className="divide-y divide-line">{d.items.map((n) => <li key={n.id}><Link href={n.link ? `/app${n.link}` : '#'} className={`flex flex-wrap justify-between gap-x-4 py-3 text-sm hover:text-primary ${n.readAt ? '' : 'font-semibold'}`}><span>{!n.readAt && <span className="mr-2 inline-block size-2 rounded-full bg-primary" aria-label="Okunmadı" />}{n.text}</span><span className="font-normal text-muted">{dateTime(n.createdAt)}</span></Link></li>)}</ul>}</Async></Panel></>;
}
