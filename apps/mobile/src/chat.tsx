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
import { assessment, Evidence } from './network';
import { B, S, go, Page, ice } from './ui';
import { useSession } from './session';
const answer = z.object({
  intent: z.string(),
  summary: z.string(),
  provider: z.string(),
  missingFields: z.string().array().optional(),
  candidates: assessment
    .extend({
      companyName: z.string(),
      listingId: z.string(),
      quantity: z.string(),
      unit: z.string(),
      origin: z.string(),
    })
    .array()
    .optional(),
});
type Turn = { text: string; reply?: z.infer<typeof answer>; error?: string };
export function Chat() {
  const { api, zone, demo, transcriptRef } = useSession();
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
  async function send(text: string) {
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
        { zoneId: zone.id, text },
        c.signal,
      );
      if (!c.signal.aborted) set([...turns, { text, reply }]);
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
        'Sunucu harici yapay zekâ kullanabilir. Özel firma verisi eklemeyin.',
        [{ text: 'Vazgeç' }, { text: 'Gönder', onPress: () => send(text) }],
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
              {r.intent === 'resource_match' ? (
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
                    on={() => go('draft')}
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
