'use client';
import { useState, type FormEvent } from 'react';
import { Membership, TeamPanel } from '@/components/membership';
import { Security } from '@/components/account-controls';
import { MaterialPicker, UNITS } from '@/components/listing-form';
import { useSession } from '@/components/session';
import { useLogout } from '@/components/shell';
import { Async, Badge, Button, Empty, ErrorBox, Field, inputClass, PageHeader, Panel } from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { FLOW, num } from '@/lib/format';
import type { Company, Ref } from '@/lib/types';

export default function Settings() {
  const { me } = useSession();
  const logout = useLogout();
  return <><PageHeader title="Ayarlar" /><div className="space-y-4"><Panel title="Hesap" action={<Button variant="secondary" onClick={logout}>Çıkış yap</Button>}><p className="text-sm">{me.name}<span className="block text-muted">{me.email}</span></p></Panel>{!me.companyId && <Membership/>}{me.isCompanyAdmin && <TeamPanel/>}<Security/>{me.companyId && <CompanySettings id={me.companyId} canEdit={me.isCompanyAdmin} />}</div></>;
}
const lines = (v: FormDataEntryValue | null) => String(v ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
function CompanySettings({ id, canEdit }: { id: string; canEdit: boolean }) {
  const session = useSession();
  const company = useApi<Company>(`/companies/${id}`);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setNote(''); setError('');
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k)).trim() || null;
    try { await api(`/companies/${id}`, { method: 'PATCH', body: { name: v('name'), sector: v('sector'), website: v('website'), description: v('description'), products: lines(f.get('products')), processes: lines(f.get('processes')), visibility: v('visibility') } }); setNote('Profil kaydedildi.'); company.reload(); session.reload(); } catch (x) { setError(message(x)); }
  };
  return <Async state={company}>{(c) => <div className="grid items-start gap-4 lg:grid-cols-2">
    <Panel title="Firma profili" action={c.status === 'PENDING' ? <Badge tone="amber">Onay bekliyor</Badge> : undefined}>
      <form onSubmit={save}><fieldset disabled={!canEdit} className="space-y-4">{error && <ErrorBox error={error} />}{note && <p role="status" className="text-sm text-emerald-800">{note}</p>}
        <Field label="Firma adı"><input name="name" required maxLength={200} defaultValue={c.name} className={inputClass} /></Field><Field label="Sektör"><input name="sector" maxLength={100} defaultValue={c.sector ?? ''} className={inputClass} /></Field><Field label="Web sitesi"><input name="website" type="url" maxLength={300} defaultValue={c.website ?? ''} placeholder="https://" className={inputClass} /></Field>
        <Field label="Ürünler" hint="Her satıra bir ürün"><textarea name="products" rows={3} defaultValue={c.products.join('\n')} className={`${inputClass} py-2`} /></Field><Field label="Üretim süreçleri" hint="Her satıra bir süreç"><textarea name="processes" rows={3} defaultValue={c.processes.join('\n')} className={`${inputClass} py-2`} /></Field><Field label="Açıklama"><textarea name="description" rows={3} maxLength={2000} defaultValue={c.description ?? ''} className={`${inputClass} py-2`} /></Field>
        <Field label="Görünürlük"><select name="visibility" defaultValue={c.visibility} className={inputClass}><option value="PUBLIC">Tüm üyeler</option><option value="ZONE">Yalnız kendi bölgem</option><option value="PRIVATE">Yalnız firmam ve bölge yönetimi</option></select></Field>{canEdit && <Button type="submit">Kaydet</Button>}</fieldset></form></Panel>
    <Flows company={c} canEdit={canEdit} reload={company.reload} /></div>}</Async>;
}
function Flows({ company, canEdit, reload }: { company: Company; canEdit: boolean; reload: () => void }) {
  const [material, setMaterial] = useState<Ref | null>(null);
  const [direction, setDirection] = useState<'INPUT' | 'OUTPUT'>('OUTPUT');
  const [error, setError] = useState('');
  const run = async (action: () => Promise<unknown>) => { setError(''); try { await action(); reload(); return true; } catch (e) { setError(message(e)); return false; } };
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
    if (!material) return setError('Malzeme seçin');
    const quantity = String(f.get('quantity')).trim();
    if (await run(() => api('/flows', { body: { materialId: material.id, direction, flowType: f.get('flowType'), visibility: f.get('visibility'), ...(quantity && { quantity, unit: f.get('unit'), period: f.get('period') }) } }))) { form.reset(); setMaterial(null); }
  };
  const types = direction === 'INPUT' ? ['ANA_HAMMADDE', 'YARDIMCI_MALZEME', 'POTANSIYEL_IKINCIL_HAMMADDE'] : ['URUN', 'YAN_URUN', 'ATIK'];
  return <Panel title="Girdi ve çıktılar">{error && <ErrorBox error={error} />}
    {company.flows.length ? <ul className="mb-5 divide-y divide-line text-sm">{company.flows.map((f) => <li key={f.id} className="flex items-center justify-between gap-3 py-2"><span><b className="font-medium">{f.material.name}</b><span className="block text-muted">{FLOW[f.flowType]}, {f.quantity ? `${num(f.quantity)} ${f.unit} / ${f.period?.toLocaleLowerCase('tr')}` : 'miktar bilinmiyor'}</span></span>{canEdit && f.origin === 'USER' && <Button variant="danger" onClick={() => run(() => api(`/flows/${f.id}`, { method: 'DELETE' }))}>Sil</Button>}</li>)}</ul> : <Empty>Henüz kayıt yok.</Empty>}
    {canEdit && <form onSubmit={add} className="space-y-3 border-t border-line pt-4"><h3 className="font-semibold">Yeni kayıt</h3><MaterialPicker value={material} onChange={setMaterial} />
      <div className="grid grid-cols-2 gap-3"><Field label="Yön"><select value={direction} onChange={(e) => setDirection(e.target.value as 'INPUT')} className={inputClass}><option value="OUTPUT">Çıktı</option><option value="INPUT">Girdi</option></select></Field><Field label="Tür"><select name="flowType" key={direction} className={inputClass}>{types.map((t) => <option key={t} value={t}>{FLOW[t]}</option>)}</select></Field></div>
      <div className="grid grid-cols-3 gap-3"><Field label="Miktar"><input name="quantity" inputMode="decimal" className={inputClass} /></Field><Field label="Birim"><select name="unit" className={inputClass}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field><Field label="Dönem"><select name="period" defaultValue="AY" className={inputClass}><option value="GUN">Gün</option><option value="HAFTA">Hafta</option><option value="AY">Ay</option><option value="YIL">Yıl</option></select></Field></div>
      <Field label="Görünürlük"><select name="visibility" className={inputClass}><option value="PRIVATE">Yalnız firmam</option><option value="PUBLIC">Üyelere açık</option></select></Field><Button type="submit">Ekle</Button></form>}</Panel>;
}
