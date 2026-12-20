'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Logo } from '@/components/shell';
import { Button, ErrorBox, Field, inputClass } from '@/components/ui';
import { api, ApiError, message, useApi } from '@/lib/api';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const options = useApi<{ zones: { id: string; name: string }[]; demoUsers: { email: string; name: string }[] }>('/auth/options');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const run = async (path: string, body: unknown) => {
    setBusy(true); setError(null);
    try { await api(path, { body }); router.replace('/app'); } catch (e) { setError(e); setBusy(false); }
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v !== ''));
    void run(mode === 'login' ? '/auth/login' : '/auth/register', body);
  };
  const fields = error instanceof ApiError ? error.fields : {};
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" aria-label="SİMBİYOZ tanıtım sayfası"><Logo /></Link>
      <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-line bg-white p-6">
        <h1 className="text-xl font-bold">{mode === 'login' ? 'Giriş yap' : 'Firma kaydı'}</h1>
        {error !== null && <ErrorBox error={message(error)} />}
        {mode === 'register' && <>
          <Field label="Ad soyad" error={fields.name}><input name="name" required maxLength={100} autoComplete="name" className={inputClass} /></Field>
          <Field label="Firma adı" error={fields.companyName}><input name="companyName" required maxLength={200} autoComplete="organization" className={inputClass} /></Field>
          <Field label="Sektör" error={fields.sector}><input name="sector" maxLength={100} className={inputClass} /></Field>
          <Field label="Bölge" error={fields.zoneId}><select name="zoneId" required className={inputClass}>{options.data?.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></Field>
        </>}
        <Field label="E-posta" error={fields.email}><input name="email" type="email" required autoComplete="email" className={inputClass} /></Field>
        <Field label="Parola" hint={mode === 'register' ? 'En az 10 karakter' : undefined} error={fields.password}><input name="password" type="password" required minLength={mode === 'register' ? 10 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className={inputClass} /></Field>
        <Button type="submit" disabled={busy} className="w-full">{mode === 'login' ? 'Giriş yap' : 'Kaydol'}</Button>
        <Link href={mode === 'login' ? '/register' : '/login'} className="flex min-h-10 items-center justify-center text-sm font-medium text-primary">{mode === 'login' ? 'Firmanız kayıtlı değil mi? Kaydolun' : 'Hesabınız var mı? Giriş yapın'}</Link>
      </form>
      {options.error && <div className="mt-4"><ErrorBox error={options.error.message} retry={options.reload} /></div>}
      {mode === 'login' && !!options.data?.demoUsers.length && (
        <section className="mt-4 rounded-xl border border-line bg-white p-5"><h2 className="text-sm font-semibold">Örnek veriyle dene</h2>
          <div className="mt-3 space-y-2">{options.data.demoUsers.map((u) => <Button key={u.email} variant="secondary" disabled={busy} className="w-full" onClick={() => run('/auth/demo', { email: u.email })}>{u.name}</Button>)}</div>
        </section>
      )}
    </main>
  );
}
