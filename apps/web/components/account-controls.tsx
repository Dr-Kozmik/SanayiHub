'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
import { api, message, useApi } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { Async, Badge, Button, ErrorBox, Field, inputClass, Panel } from './ui';

interface ActionProps {
  path: string;
  children?: ReactNode;
  label: string;
  danger?: boolean;
  remove?: boolean;
  note?: string;
  done?: (result: { recovery?: string }) => void;
  confirmText?: string;
}
export function Action({
  path,
  children,
  label,
  remove,
  danger,
  note,
  done,
  confirmText,
}: ActionProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (confirmText && !window.confirm(confirmText))) return;
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError('');
    setSuccess(false);
    try {
      const result = await api<{ recovery?: string }>(
        path,
        remove ? { method: 'DELETE' } : { body },
      );
      form.reset();
      setSuccess(true);
      done?.(result);
    } catch (x) {
      setError(message(x));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="my-2 space-y-2">
      <fieldset
        disabled={busy}
        className="flex min-w-0 flex-wrap items-end gap-2 [&>label]:min-w-0 [&>label]:flex-1 [&>label]:basis-44"
      >
        {children}
        <Button
          type="submit"
          variant={danger ? 'danger' : children ? undefined : 'secondary'}
        >
          {busy ? 'İşleniyor…' : label}
        </Button>
      </fieldset>
      {error && <ErrorBox error={error} />}
      {success && note && (
        <p className="text-sm text-emerald-800" role="status">
          {note}
        </p>
      )}
    </form>
  );
}
export function Code({ label = 'Doğrulama kodu' }: { label?: string }) {
  return (
    <Field label={label}>
      <input
        className={inputClass}
        name="code"
        required
        maxLength={100}
        autoComplete="one-time-code"
      />
    </Field>
  );
}
export function Password({ current = false }: { current?: boolean }) {
  return (
    <Field
      label={current ? 'Mevcut parola' : 'Yeni parola (en az 10 karakter)'}
    >
      <input
        name={current ? 'current' : 'password'}
        type="password"
        autoComplete={current ? 'current-password' : 'new-password'}
        required
        minLength={current ? 1 : 10}
        maxLength={200}
        className={inputClass}
      />
    </Field>
  );
}
export function Recovery() {
  return (
    <details className="mt-3 rounded-xl border border-line bg-white p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-primary">
        Parolamı unuttum
      </summary>
      <Action
        path="/account/forgot"
        label="Sıfırlama kodu iste"
        note="Bu adres kayıtlıysa 15 dakika geçerli bir kod oluşturuldu."
      >
        <Field label="Hesap e-postası">
          <input
            className={inputClass}
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </Field>
      </Action>
      <Action
        path="/account/reset"
        label="Parolamı sıfırla"
        note="Tüm oturumlar kapatıldı. Yeni parolanızla giriş yapın."
      >
        <Code label="Sıfırlama kodu" />
        <Password />
      </Action>
    </details>
  );
}
type Account = {
  verifiedAt: string | null;
  mfaEnabled: boolean;
  sessions: {
    id: string;
    current: boolean;
    createdAt: string;
    expiresAt: string;
  }[];
};
export function Security() {
  const account = useApi<Account>('/account');
  const [recovery, setRecovery] = useState('');
  return (
    <Panel title="Hesap güvenliği">
      {recovery && (
        <div
          className="mb-3 space-y-2 rounded-lg bg-amber-50 p-3 text-sm"
          role="status"
        >
          <p>
            Tek kullanımlık kurtarma kodunuzu güvenli bir yerde saklayın. Kod
            yalnız bir kez görüntülenir ve bir yıl geçerlidir.
          </p>
          <code className="block select-all break-all">{recovery}</code>
          <Button variant="secondary" onClick={() => setRecovery('')}>
            Kodu kaydettim
          </Button>
        </div>
      )}
      <Async state={account}>
        {(a) => (
          <div className="space-y-4 text-sm">
            {a.verifiedAt ? (
              <Badge tone="green">E-posta doğrulandı</Badge>
            ) : (
              <section>
                <h3 className="font-semibold">E-posta doğrulaması</h3>
                <Action
                  path="/account/verify/request"
                  label="Kod iste"
                  note="Doğrulama kodu 15 dakika geçerli."
                />
                <Action
                  path="/account/verify"
                  label="Doğrula"
                  done={account.reload}
                >
                  <Code />
                </Action>
              </section>
            )}
            {a.mfaEnabled ? (
              <div>
                <Badge tone="green">İki adımlı giriş açık</Badge>
              </div>
            ) : (
              a.verifiedAt && (
                <details>
                  <summary className="cursor-pointer py-2 font-semibold text-primary">
                    İki adımlı giriş ayarla
                  </summary>
                  <p>
                    Her girişte e-posta kodu gerekir. Diğer oturumlar kapanır.
                  </p>
                  <Action
                    path="/account/mfa"
                    label="Etkinleştir"
                    done={(r) => {
                      setRecovery(r.recovery ?? '');
                      account.reload();
                    }}
                  >
                    <Password current />
                  </Action>
                </details>
              )
            )}
            <details>
              <summary className="cursor-pointer py-2 font-semibold text-primary">
                Parola değiştir
              </summary>
              <p>Değişiklikten sonra tüm oturumlar kapanır.</p>
              <Action
                path="/account/password"
                label="Parolayı değiştir"
                done={() => window.location.replace('/giris')}
              >
                <Password current />
                <Password />
              </Action>
            </details>
            <h3 className="font-semibold">Etkin oturumlar</h3>
            <ul className="divide-y divide-line">
              {a.sessions.map((s) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                  key={s.id}
                >
                  <p>
                    {dateTime(s.createdAt)} — {dateTime(s.expiresAt)}
                  </p>
                  {s.current ? (
                    <Badge>Bu oturum</Badge>
                  ) : (
                    <Action
                      remove
                      danger
                      path={'/account/sessions/' + s.id}
                      label="Oturumu kapat"
                      done={account.reload}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Async>
    </Panel>
  );
}
