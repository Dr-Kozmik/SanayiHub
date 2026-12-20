import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Text,
  TextInput,
  View,
  ScrollView,
  Alert,
} from 'react-native';
import { z } from 'zod';
import { Evidence } from './network';
import { B, S, go, Page, ice } from './ui';
import { useSession } from './session';
import { answer, simCard, type Seed } from './assistant';
function ResultCard({
  item,
  seed,
}: {
  item: z.infer<typeof simCard>;
  seed?: Seed | null;
}) {
  const { setDraft } = useSession();
  const max = Math.max(1, ...(item.daily ?? []).map((d) => d.kwh ?? 0));
  const [expanded, expand] = useState(false);
  return (
    <View style={S.card}>
      <Text style={S.h}>{item.title}</Text>
      {item.origin && <Text style={S.sub}>{item.origin}</Text>}
      <Text>{item.detail}</Text>
      {item.daily?.map((d) => (
        <View style={S.row} key={d.date}>
          <Text style={S.sub}>{d.date}</Text>
          <View style={{ flex: 1, backgroundColor: ice, borderRadius: 6 }}>
            <View
              style={{
                height: 9,
                backgroundColor: '#1556E8',
                borderRadius: 6,
                width: (((d.kwh ?? 0) / max) * 100 + '%') as `${number}%`,
              }}
            />
          </View>
          <Text style={S.sub}>
            {d.kwh === null ? 'Ölçüm yok' : d.kwh + ' kWh'}
          </Text>
        </View>
      ))}
      <Text selectable style={S.sub}>
        Kaynak · {item.source}
      </Text>
      {item.companyId && item.action === 'OPEN_COMPANY' && (
        <B label="Firmayı aç" on={() => go('company', item.companyId)} />
      )}
      {item.companyId && item.action === 'FOCUS_MAP' && (
        <B label="Haritada göster" on={() => go('location', item.companyId)} />
      )}
      {item.action === 'SHOW_SHIPMENTS' && (
        <B label="Sevkiyatlar" on={() => go('logistics')} />
      )}
      {item.action === 'SHOW_ENERGY_CHART' && (
        <B label="Enerji görünümü" on={() => go('energy')} />
      )}
      {item.listingId && item.action === 'OPEN_LISTING' && (
        <B label="İlanı aç" on={() => go('listing', item.listingId)} />
      )}
      {item.action === 'PREPARE_DRAFT' &&
        (item.listingId ? (
          <>
            <B label="Teklif taslağını incele" on={() => expand(!expanded)} />
            {expanded && (
              <>
                <Text>
                  Bağlayıcı teklif gönderilmedi. Güncel koşulları ilandan
                  kontrol edin.
                </Text>
                <B
                  label="Kaynak ilan"
                  on={() => go('listing', item.listingId)}
                />
              </>
            )}
          </>
        ) : (
          <B
            label="Taslağı düzenle"
            on={() => {
              setDraft(seed ?? undefined);
              go('draft');
            }}
          />
        ))}
    </View>
  );
}
type Turn = { text: string; reply?: z.infer<typeof answer>; error?: string };
export function Chat() {
  const { api, zone, demo, transcriptRef, setDraft } = useSession();
  const [input, edit] = useState(''),
    [turns, set] = useState<Turn[]>([]),
    [busy, wait] = useState(false);
  const current = useRef<AbortController | null>(null),
    scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useFocusEffect(
    useCallback(() => {
      if (transcriptRef.current) {
        edit(transcriptRef.current);
        transcriptRef.current = '';
      }
    }, [transcriptRef]),
  );
  useEffect(() => () => current.current?.abort(), []);
  const conversation = useRef<string | undefined>(undefined);
  async function send(text: string, allowExternalAI = false) {
    if (!text || current.current) return;
    const c = new AbortController();
    current.current = c;
    wait(true);
    edit('');
    set([...turns, { text }]);
    try {
      const reply = await api(
        '/assistant/query',
        answer,
        {
          zoneId: zone.id,
          text,
          conversationId: conversation.current,
          allowExternalAI,
        },
        c.signal,
      );
      if (!c.signal.aborted) {
        conversation.current = reply.conversationId;
        set([...turns, { text, reply }]);
      }
    } catch (e) {
      if (!c.signal.aborted)
        set([...turns, { text, error: (e as Error).message }]);
    } finally {
      if (current.current === c) {
        current.current = null;
        wait(false);
      }
    }
  }
  function submit() {
    const text = input.trim();
    if (demo) void send(text);
    else
      Alert.alert(
        'Sunucuya gönderilsin mi?',
        'Gemini seçeneği bu mesajı harici sağlayıcıya gönderebilir. Özel firma verisi eklemeyin.',
        [
          { text: 'Vazgeç' },
          { text: 'Yalnız sunucu', onPress: () => send(text) },
          { text: 'Gemini’ye izin ver', onPress: () => send(text, true) },
        ],
      );
  }
  return (
    <Page
      title="SİMBİYOZ AI"
      demo={demo}
      footer={
        <View style={[S.row, { padding: 10 }]}>
          <TextInput
            style={[S.field, { flex: 1 }]}
            maxLength={500}
            placeholder="SİMBİYOZ’a yaz…"
            value={input}
            onChangeText={edit}
            onSubmitEditing={submit}
          />
          {busy ? (
            <B
              label="İptal"
              on={() => {
                current.current?.abort();
                current.current = null;
                wait(false);
                edit(turns.at(-1)?.text ?? '');
                set(turns.slice(0, -1));
              }}
            />
          ) : input.trim() ? (
            <B primary compact icon="send" label="Gönder" on={submit} />
          ) : (
            <B
              primary
              compact
              icon="mic"
              label="Ses"
              on={() => go('voice', 'chat')}
            />
          )}
        </View>
      }
      scrollRef={scroll}
    >
      {!turns.length && (
        <>
          <Text style={S.h}>Nasıl yardımcı olabilirim?</Text>
          <B
            label="250 kg alüminyum için alıcı bul"
            on={() => edit('250 kg alüminyum için alıcı bul')}
          />
          <B
            label="Enerji tüketimini incele"
            on={() => edit('Enerji tüketimini incele')}
          />
        </>
      )}
      {turns.map(({ text, reply: r, error }, i) => (
        <View key={i} style={{ gap: 10 }}>
          <Text
            style={[S.card, { backgroundColor: ice, alignSelf: 'flex-end' }]}
          >
            {text}
          </Text>
          {error && (
            <B label={error + ' · Yeniden düzenle'} on={() => edit(text)} />
          )}
          {r && (
            <>
              <Text style={{ fontSize: 16, lineHeight: 24 }}>{r.summary}</Text>
              <Text style={S.sub}>
                {r.provider} · {zone.name}
              </Text>
              {r.missingFields?.length ? (
                <Text>Eksik alanlar · {r.missingFields.join(', ')}</Text>
              ) : null}
              {r.cards
                ?.filter(
                  (item) => item.type !== 'match' || !r.candidates?.length,
                )
                .map((item, i) => (
                  <ResultCard key={i} item={item} seed={r.draft} />
                ))}
              {r.candidates?.map((item) => (
                <View key={item.listingId} style={S.card}>
                  <Text style={S.h}>{item.companyName}</Text>
                  <Text>
                    {item.quantity} {item.unit} · {item.origin}
                  </Text>
                  <Evidence item={item} />
                  <B
                    label="Kaynak ilan"
                    on={() => go('listing', item.listingId)}
                  />
                </View>
              ))}
              {r.intent === 'resource_match' &&
              !r.cards?.some((c) => c.type === 'draft') ? (
                <>
                  <B
                    primary
                    icon="layers"
                    label="Eşleşmeleri karşılaştır"
                    on={() => go('network')}
                  />
                  <B
                    icon="document-text-outline"
                    label="İlan taslağı oluştur"
                    on={() => {
                      setDraft(r.draft ?? undefined);
                      go('draft');
                    }}
                  />
                </>
              ) : r.intent === 'energy_analysis' ? (
                <B label="Enerjiyi aç" on={() => go('energy')} />
              ) : (
                <B label="Firma ağı" on={() => go('directory')} />
              )}
            </>
          )}
        </View>
      ))}
      {busy && <ActivityIndicator />}
    </Page>
  );
}
