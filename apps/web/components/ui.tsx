'use client';
import Link from 'next/link';
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { Check, MatchStatus, Origin } from '@/lib/types';
import { Icon } from './icons';

const VARIANT = { primary: 'bg-primary text-white hover:bg-primary-strong', secondary: 'border border-line bg-white text-ink hover:bg-canvas', danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50' };
export const buttonClass = (v: keyof typeof VARIANT = 'primary') => `inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT[v]}`;
export function Button({ variant, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANT }) {
  return <button type="button" {...props} className={`${buttonClass(variant)} ${className}`} />;
}
export const ButtonLink = ({ href, variant, children }: { href: string; variant?: keyof typeof VARIANT; children: ReactNode }) => <Link href={href} className={buttonClass(variant)}>{children}</Link>;

const TONE = { blue: 'bg-blue-50 text-blue-800', green: 'bg-emerald-50 text-emerald-800', amber: 'bg-amber-50 text-amber-900', red: 'bg-red-50 text-red-800', gray: 'bg-slate-100 text-slate-700' };
export const Badge = ({ tone = 'gray', children }: { tone?: keyof typeof TONE; children: ReactNode }) => <span className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}>{children}</span>;
/** Demo ve araştırma kayıtları her yerde aynı etiketle ayrılır. */
export const OriginBadge = ({ origin }: { origin: Origin }) => origin === 'DEMO' ? <span className="inline-flex items-center text-primary" role="img" title="Simülasyon kaydı" aria-label="Simülasyon kaydı"><Icon name="layers" /></span> : origin === 'RESEARCH' ? <Badge>Araştırma</Badge> : null;
export const MatchBadge = ({ status }: { status: MatchStatus }) => status === 'ELIGIBLE' ? <Badge tone="green">Uygun</Badge> : status === 'NEEDS_REVIEW' ? <Badge tone="amber">İnceleme gerekli</Badge> : <Badge tone="red">Elendi</Badge>;

export const PageHeader = ({ title, children }: { title: string; children?: ReactNode }) => <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold tracking-tight">{title}</h1>{children && <div className="flex flex-wrap gap-2">{children}</div>}</div>;
export const Panel = ({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`rounded-xl border border-line bg-white p-4 sm:p-5 ${className}`}>
    {title && <div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-semibold">{title}</h2>{action}</div>}{children}
  </section>
);
export const Loading = () => <div role="status" className="animate-pulse space-y-3 py-2 motion-reduce:animate-none"><span className="sr-only">Yükleniyor</span><div className="h-4 w-1/3 rounded bg-slate-200" /><div className="h-16 rounded bg-slate-100" /><div className="h-16 rounded bg-slate-100" /></div>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="py-6 text-sm text-muted">{children}</p>;
export const ErrorBox = ({ error, retry }: { error: string; retry?: () => void }) => (
  <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}{retry && <Button variant="danger" onClick={retry}>Yeniden dene</Button>}</div>
);
export function Async<T>({ state, children }: { state: { data?: T; error?: Error; loading: boolean; reload: () => void }; children: (data: T) => ReactNode }) {
  if (state.error) return <ErrorBox error={state.error.message} retry={state.reload} />;
  return state.data === undefined ? <Loading /> : <>{children(state.data)}</>;
}
export const inputClass = 'min-h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink placeholder:text-slate-500';
export const Field = ({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) => (
  <label className="block text-sm"><span className="mb-1 block font-medium">{label}</span>{children}{error ? <span className="mt-1 block text-red-700">{error}</span> : hint && <span className="mt-1 block text-muted">{hint}</span>}</label>
);
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {items.map(([k, label]) => <button key={k} role="tab" type="button" aria-selected={k === value} onClick={() => onChange(k)} className={`min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-medium ${k === value ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'}`}>{label}</button>)}
    </div>
  );
}
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-auto rounded-2xl bg-white p-5 text-ink shadow-2xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm ${wide ? 'max-w-4xl' : 'max-w-lg'}`}>
      <div className="mb-5 flex items-center justify-between gap-4 border-b border-line pb-3"><h2 className="text-lg font-semibold">{title}</h2><button type="button" aria-label="Kapat" onClick={onClose} className="grid size-10 place-items-center rounded-lg hover:bg-canvas"><Icon name="close" /></button></div>{children}
    </dialog>
  );
}
const MARK = { pass: ['✓', 'text-emerald-700', 'Geçti'], review: ['?', 'text-amber-700', 'Bilgi gerekli'], fail: ['✕', 'text-red-700', 'Uymuyor'] } as const;
export const Checks = ({ checks, onlyIssues }: { checks: Check[]; onlyIssues?: boolean }) => (
  <ul className="space-y-1.5 text-sm">{checks.filter((c) => !onlyIssues || c.status !== 'pass').map((c) => (
    <li key={c.code} className="flex gap-2"><span className={`w-4 shrink-0 text-center font-bold ${MARK[c.status][1]}`} title={MARK[c.status][2]}><span aria-hidden>{MARK[c.status][0]}</span><span className="sr-only">{MARK[c.status][2]}</span></span><span><span className="font-medium">{c.label}:</span> {c.detail}</span></li>
  ))}</ul>
);
