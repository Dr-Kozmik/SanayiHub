'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApi } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { Action, Code } from './account-controls';
import { PrivateFiles } from './private-files';
import { useSession } from './session';
import { Async, Badge, Button, Empty, Field, inputClass, Panel } from './ui';

const states = {
  PENDING: 'İncelemede',
  APPROVED: 'Onaylandı',
  REJECTED: 'Reddedildi',
  WITHDRAWN: 'Geri çekildi',
};
type Claim = {
  id: string;
  state: keyof typeof states;
  company: { name: string };
  companyId: string;
  reason: string;
  createdAt: string;
  decision: string | null;
};
type Case = Claim & {
  applicant: { name: string; email: string; verifiedAt: string | null };
};
type Company = { id: string; name: string; zone: { name: string } };

function Apply({ done }: { done: () => void }) {
  const [q, setQ] = useState('');
  const [company, setCompany] = useState<Company>();
  const search = useApi<Company[]>(
    q.length >= 2 ? '/claims/search?q=' + encodeURIComponent(q) : null,
  );
  return company ? (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          {company.name} · {company.zone.name}
        </p>
        <Button variant="secondary" onClick={() => setCompany(undefined)}>
          Firma değiştir
        </Button>
      </div>
      <p className="my-2 text-sm text-muted">
        Talebi gönderdikten sonra yetkinizi gösteren belgeyi yükleyin. Profil
        düzenleme yetkisi bölge yöneticisinin onayıyla açılır.
      </p>
      <Action path="/claims" label="Bu firmanın yetkilisiyim" done={done}>
        <input type="hidden" name="companyId" value={company.id} />
        <Field label="Göreviniz ve talebinizin gerekçesi">
          <textarea
            required
            name="reason"
            className={inputClass + ' py-2'}
            rows={3}
            maxLength={1500}
          />
        </Field>
      </Action>
    </div>
  ) : (
    <>
      <Field
        label="Kayıtlı firma ara"
        hint="En az iki harf girin. Yalnızca henüz yetkilisi bulunmayan araştırma kayıtları gösterilir."
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={inputClass}
          maxLength={120}
        />
      </Field>
      {q.length >= 2 && (
        <Async state={search}>
          {(list) =>
            list.length ? (
              <ul className="max-h-64 divide-y divide-line overflow-auto">
                {list.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="w-full py-3 text-left text-sm hover:text-primary"
                      onClick={() => setCompany(c)}
                    >
                      <b>{c.name}</b>
                      <span className="block text-muted">{c.zone.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>
                Uygun kayıt bulunamadı. Firmanızın yetkilisinden davet
                isteyebilirsiniz.
              </Empty>
            )
          }
        </Async>
      )}
    </>
  );
}

export function Membership() {
  const { reload } = useSession();
  const mine = useApi<Claim[]>('/claims');
  function refresh() {
    mine.reload();
    reload();
  }
  return (
    <>
      <Panel title="Mevcut firmaya katıl">
        <Action
          path="/team/accept"
          label="Daveti kabul et"
          done={refresh}
          confirmText="Davet edilen firmaya katılırsanız bekleyen yetki talepleriniz geri çekilir. Devam edilsin mi?"
        >
          <Code label="Firma davet kodu" />
        </Action>
      </Panel>
      <Panel
        title="Firma yetki talebi"
        action={
          <Button variant="secondary" onClick={refresh}>
            Yenile
          </Button>
        }
      >
        <Async state={mine}>
          {(claims) => (
            <>
              {!claims.some(
                (c) => c.state === 'PENDING',
              ) && <Apply done={refresh} />}
              <ul className="divide-y divide-line text-sm">
                {claims.map((c) => (
                  <li key={c.id} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b>{c.company.name}</b>
                      <Badge>{states[c.state]}</Badge>
                    </div>
                    <p className="break-words text-muted">
                      {dateTime(c.createdAt)} · {c.reason}
                    </p>
                    {c.decision && <p className="break-words">{c.decision}</p>}
                    {c.state === 'PENDING' ? (
                      <>
                        <PrivateFiles purpose="CLAIM" targetId={c.id} />
                        <Action
                          danger
                          remove
                          path={'/claims/' + c.id}
                          label="Talebi geri çek"
                          done={refresh}
                          confirmText="Başvurunuz geri çekilsin mi?"
                        />
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Async>
      </Panel>
    </>
  );
}

export function ClaimReview({
  zoneId,
  done,
}: {
  zoneId: string;
  done: () => void;
}) {
  const queue = useApi<Case[]>('/admin/claims?zoneId=' + zoneId);
  function refresh() {
    queue.reload();
    done();
  }
  return (
    <Panel
      title="Yetki başvuruları"
      action={
        <Button variant="secondary" onClick={refresh}>
          Listeyi yenile
        </Button>
      }
    >
      <Async state={queue}>
        {(rows) =>
          rows.length ? (
            <ul className="divide-y divide-line text-sm">
              {rows.map((c) => (
                <li className="space-y-2 py-3" key={c.id}>
                  <Link
                    href={'/app/firmalar/' + c.companyId}
                    className="font-semibold text-primary"
                  >
                    {c.company.name}
                  </Link>
                  <p className="break-words">
                    {c.applicant.name} · {c.applicant.email} ·{' '}
                    {c.applicant.verifiedAt
                      ? 'E-posta doğrulandı'
                      : 'E-posta doğrulanmadı'}
                  </p>
                  <p className="break-words text-muted">
                    {dateTime(c.createdAt)} · {c.reason}
                  </p>
                  <PrivateFiles purpose="CLAIM" targetId={c.id} readOnly />
                  <Action
                    path={'/admin/claims/' + c.id}
                    label="Kararı kaydet"
                    done={refresh}
                    confirmText="Belgeleri ve kararınızı kontrol ettiniz mi? Onay halinde başvuran firma yöneticisi olur."
                  >
                    <Field label="Karar">
                      <select
                        name="state"
                        className={inputClass}
                        required
                        defaultValue=""
                      >
                        <option value="" disabled>
                          Karar seçin
                        </option>
                        <option value="APPROVED">Onayla</option>
                        <option value="REJECTED">Reddet</option>
                      </select>
                    </Field>
                    <Field label="Başvurana gösterilecek gerekçe">
                      <input
                        required
                        name="decision"
                        className={inputClass}
                        maxLength={500}
                      />
                    </Field>
                  </Action>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>İncelenecek yetki talebi yok.</Empty>
          )
        }
      </Async>
    </Panel>
  );
}

const roles = {
  MEMBER: 'Çalışan',
  ADMIN: 'Firma yöneticisi',
  PROCUREMENT: 'Satın alma',
  LOGISTICS: 'Lojistik',
  ENERGY: 'Enerji yöneticisi',
};
type Access = keyof typeof roles;
type Team = {
  members: {
    id: string;
    user: { name: string; email: string };
    role: string;
    specialty: Access | null;
  }[];
  invites: { id: string; email: string; access: Access; expiresAt: string }[];
};
function Role({ access = 'MEMBER' }: { access?: Access }) {
  return (
    <Field label="Görev">
      <select name="access" className={inputClass} defaultValue={access}>
        {Object.entries(roles).map(([id, title]) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </select>
    </Field>
  );
}
export function TeamPanel() {
  const team = useApi<Team>('/team');
  const { me } = useSession();
  return (
    <Panel title="Firma ekibi">
      <p className="text-sm text-muted">
        Davet 24 saat geçerlidir. Aynı adrese yeni davet önceki kodu geçersiz
        kılar. Yönetici ekip ve profil yönetebilir. Uzman rolleri ilgili iş
        alanıyla sınırlıdır.
      </p>
      <Action
        path="/team/invites"
        label="Davet oluştur"
        done={team.reload}
        note="Davet oluşturuldu."
      >
        <Field label="Çalışanın e-postası">
          <input type="email" name="email" required className={inputClass} />
        </Field>
        <Role />
      </Action>
      <Async state={team}>
        {(data) => (
          <>
            {data.invites.length > 0 && (
              <>
                <h3 className="mt-4 font-semibold">Davetler</h3>
                <ul className="divide-y divide-line text-sm">
                  {data.invites.map((i) => (
                    <li
                      key={i.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <div className="break-all">
                        {i.email} · {roles[i.access]}
                        <p className="text-muted">
                          Son kullanım {dateTime(i.expiresAt)}
                        </p>
                      </div>
                      <Action
                        remove
                        danger
                        path={'/team/invites/' + i.id}
                        label="Daveti iptal et"
                        done={team.reload}
                      />
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h3 className="mt-4 font-semibold">Üyeler</h3>
            <ul className="divide-y divide-line text-sm">
              {data.members.map((m) => {
                const access =
                  m.role === 'COMPANY_ADMIN'
                    ? 'ADMIN'
                    : (m.specialty ?? 'MEMBER');
                const path = '/team/members/' + m.id;
                return (
                  <li className="py-3" key={m.id}>
                    <b>{m.user.name}</b> · {roles[access]}
                    <p className="break-all text-muted">{m.user.email}</p>
                    {m.user.email !== me.email && (
                      <div className="flex flex-wrap items-end gap-2">
                        <Action
                          key={access}
                          path={path}
                          label="Rolü kaydet"
                          done={team.reload}
                          confirmText="Üyenin görevi değiştirilsin ve açık oturumları kapatılsın mı?"
                        >
                          <Role access={access} />
                        </Action>
                        <Action
                          danger
                          path={path}
                          label="Ekipten çıkar"
                          done={team.reload}
                          confirmText={m.user.name + ' ekipten çıkarılsın mı?'}
                        >
                          <input type="hidden" name="access" value="REMOVE" />
                        </Action>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Async>
    </Panel>
  );
}
