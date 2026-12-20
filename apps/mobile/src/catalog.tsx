import { useEffect, useState } from 'react';
import { Text, View, TextInput, Alert } from 'react-native';
import { z } from 'zod';
import { B, S, go } from './ui';
import { Load } from './load';
import { useSession } from './session';
import { ref } from './api';
import { draft, firm, listing, units } from './models';
const materials = ref.array(),
  companies = z.object({ items: firm.array(), total: z.number() }),
  listings = z.object({ items: listing.array(), total: z.number() });
export function Catalog({ directory = false, initialKind = '' }: { directory?: boolean; initialKind?: string }) {
  const { zone } = useSession();
  const [input, edit] = useState(''),
    [search, find] = useState(''),
    [kind, filter] = useState(initialKind),
    [page, move] = useState(1);
  const query =
    '?zoneId=' +
    zone.id +
    '&page=' +
    page +
    '&pageSize=20&search=' +
    encodeURIComponent(search.trim());
  function pages(total: number) {
    return total ? (
      <View style={S.row}>
        <B
          flex
          disabled={page === 1}
          label="Önceki"
          on={() => move(page - 1)}
        />
        <Text>
          {page} / {Math.ceil(total / 20)}
        </Text>
        <B
          flex
          disabled={page * 20 >= total}
          label="Sonraki"
          on={() => move(page + 1)}
        />
      </View>
    ) : (
      <Text>Sonuç bulunamadı.</Text>
    );
  }
  function submit() {
    find(input);
    move(1);
  }
  return (
    <>
      <View style={S.row}>
        <TextInput
          accessibilityLabel="Ara"
          placeholder="Ara"
          maxLength={100}
          style={[S.field, { flex: 1 }]}
          value={input}
          onChangeText={edit}
          onSubmitEditing={submit}
        />
        <B label="Ara" icon="search" on={submit} />
      </View>
      {directory ? (
        <Load path={'/companies' + query} schema={companies}>
          {(d) => (
            <>
              {d.items.map((f) => (
                <View key={f.id} style={S.card}>
                  <Text style={S.h}>{f.name}</Text>
                  <Text style={S.sub}>
                    {f.sector ?? 'Sektör bilinmiyor'} · {f.origin}
                  </Text>
                  <B label="Firma profili" on={() => go('company', f.id)} />
                </View>
              ))}
              {pages(d.total)}
            </>
          )}
        </Load>
      ) : (
        <>
          <B
            primary
            label="İlan taslağı oluştur"
            icon="add"
            on={() => go('draft',kind === 'NEED' ? 'need' : '')}
          />
          <View style={S.row}>
            {['', 'SUPPLY', 'NEED', 'mine'].map((k, i) => (
              <B
                flex
                key={k}
                label={['Tümü', 'Arz', 'Talep', 'Benim'][i]!}
                primary={k === kind}
                on={() => {
                  filter(k);
                  move(1);
                }}
              />
            ))}
          </View>
          <Load
            path={
              '/listings' +
              query +
              (kind === 'mine' ? '&mine=true' : kind ? '&kind=' + kind : '')
            }
            schema={listings}
          >
            {(d) => (
              <>
                {d.items.map((l) => (
                  <View key={l.id} style={S.card}>
                    <Text style={S.sub}>
                      {l.kind === 'NEED' ? 'Talep' : 'Arz'} · {l.status}
                    </Text>
                    <Text style={S.h}>{l.title}</Text>
                    <Text>
                      {l.company.name} · {l.quantity} {l.unit}
                    </Text>
                    <B label="İlanı incele" on={() => go('listing', l.id)} />
                  </View>
                ))}
                {pages(d.total)}
              </>
            )}
          </Load>
        </>
      )}
    </>
  );
}
export function Company({ id }: { id: string }) {
  return (
    <Load path={'/companies/' + id} schema={firm}>
      {(f) => (
        <View style={S.card}>
          <Text style={S.hero}>{f.name}</Text>
          <Text>{f.sector ?? 'Sektör belirtilmedi'}</Text>
          <Text>{f.activityType ?? 'Faaliyet bilinmiyor'}</Text>
          <B label="Konumu göster" icon="location-outline" on={() => go('location', id)} />
          <B label="Kaynak ilişkilerini incele" icon="git-network-outline" on={() => go('relations', id)} />
          <Text style={S.sub}>
            {f.status} · Kaynak {f.origin}
          </Text>
        </View>
      )}
    </Load>
  );
}
export function Detail({ id }: { id: string }) {
  return (
    <Load path={'/listings/' + id} schema={listing}>
      {(l) => (
        <>
          <Text style={S.hero}>{l.title}</Text>
          <Text>
            {l.status} · {l.kind === 'SUPPLY' ? 'Arz' : 'Talep'}
          </Text>
          <Text style={S.h}>
            {l.material.name} · {l.quantity} {l.unit}
          </Text>
          <Text>{l.description ?? 'Açıklama yok'}</Text>
          <Text style={S.sub}>
            Kalite {l.grade ?? 'bilinmiyor'} ·{' '}
            {l.legalClass ?? 'Sınıf bilinmiyor'} · {l.origin}
          </Text>
          <B label={l.company.name} on={() => go('company', l.company.id)} />
          <B label="Eşleşmeleri gör" on={() => go('network', id)} />
        </>
      )}
    </Load>
  );
}
export function Draft({ initialKind = 'SUPPLY' }: { initialKind?: 'SUPPLY' | 'NEED' }) {
  const { api, demo, draftSeed, setDraft } = useSession();
  const [seed] = useState(draftSeed);
  useEffect(() => {
    if (draftSeed) setDraft(undefined);
  }, [draftSeed, setDraft]);
  const [title, name] = useState<string>(seed?.title ?? ''),
    [quantity, amount] = useState<string>(seed?.quantity ?? ''),
    [materialId, pick] = useState<string>(seed?.materialId ?? ''),
    [unit, select] = useState<string>(seed?.unit ?? 'kg'),
    [kind, change] = useState<string>(seed?.kind ?? initialKind),
    [busy, wait] = useState(false),
    [search, find] = useState(''),
    [saved, save] = useState('');
  const data = draft.safeParse({
    title,
    quantity,
    materialId,
    unit,
    kind,
    publish: false,
  }).data;
  function confirm() {
    if (!data) return;
    Alert.alert(
      'Taslağı kaydet?',
      data.title + ' · ' + data.quantity + ' ' + unit + '\nYayınlanmayacak.',
      [
        { text: 'Vazgeç' },
        {
          text: 'Kaydet',
          onPress: async () => {
            wait(true);
            try {
              const row = await api(
                '/listings',
                z.object({ id: z.string() }),
                data,
              );
              save(row.id);
            } catch (e) {
              Alert.alert(
                (e as Error).message,
                'Tekrar denemeden önce ilanlarını kontrol et.',
              );
            } finally {
              wait(false);
            }
          },
        },
      ],
    );
  }
  if (saved)
    return (
      <>
        <Text>{demo ? 'Yerel demo taslağı' : 'Taslak'} kaydedildi.</Text>
        <B label="İlanı aç" on={() => go('listing', saved)} />
      </>
    );
  return (
    <>
      <View style={S.row}>
        <B
          flex
          primary={kind === 'SUPPLY'}
          label="Arz"
          on={() => change('SUPPLY')}
        />
        <B
          flex
          primary={kind === 'NEED'}
          label="Talep"
          on={() => change('NEED')}
        />
      </View>
      <TextInput
        style={S.field}
        placeholder="İlan başlığı"
        maxLength={160}
        value={title}
        onChangeText={name}
      />
      <TextInput
        style={S.field}
        placeholder="Malzeme ara"
        maxLength={100}
        value={search}
        onChangeText={(v) => {
          pick('');
          find(v);
        }}
      />
      <Load
        path={'/materials?search=' + encodeURIComponent(search.trim())}
        schema={materials}
      >
        {(rows) => (
          <View style={[S.row, { flexWrap: 'wrap' }]}>
            {rows.map((r) => (
              <B
                key={r.id}
                label={r.name}
                primary={materialId === r.id}
                on={() => pick(r.id)}
              />
            ))}
          </View>
        )}
      </Load>
      <TextInput
        style={S.field}
        placeholder="Miktar"
        keyboardType="decimal-pad"
        value={quantity}
        onChangeText={amount}
      />
      <View style={[S.row, { flexWrap: 'wrap' }]}>
        {units.map((u) => (
          <B key={u} primary={u === unit} label={u} on={() => select(u)} />
        ))}
      </View>
      {!data && (
        <Text style={S.sub}>
          Başlık, malzeme ve sıfırdan büyük miktar gerekli. En fazla üç ondalık
          basamak kullanın.
        </Text>
      )}
      <B
        primary
        disabled={!data || busy}
        label="Taslağı gözden geçir"
        on={confirm}
      />
    </>
  );
}
