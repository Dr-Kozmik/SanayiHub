import React, { createContext, useContext, useState } from 'react';
import * as vault from 'expo-secure-store';
import { Alert, View, Text, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';
import { actor, Actor, Client, http, ref } from './api';
import { fixture } from './demo';
import { apiBase } from './config';
import { B, S, Orb } from './ui';
const base = apiBase(process.env.EXPO_PUBLIC_API_URL, __DEV__);
const key = 'sanayihub.session';
type Session = {
  transcriptRef: React.RefObject<string>;
  api: Client;
  demo: boolean;
  me: Actor;
  zones: z.infer<typeof ref>[];
  zone: z.infer<typeof ref>;
};
const Context = createContext<
  (Session & { logout: () => void; choose: () => void }) | null
>(null);
export function useSession() {
  return useContext(Context)!;
}
export function Gate({ children }: React.PropsWithChildren) {
  const [session, set] = useState<Session>();
  const [busy, wait] = useState(false),
    [error, fail] = useState('');
  async function clear() {
    set(undefined);
    try {
      await vault.deleteItemAsync(key);
    } catch {
      fail('Güvenli depolama temizlenemedi');
    }
  }
  async function open(demo: boolean) {
    wait(true);
    fail('');
    try {
      if (!demo && !base)
        throw Error(
          'Sunucu adresi yapılandırılmadı. EXPO_PUBLIC_API_URL gerekli.',
        );
      const saved = demo ? null : await vault.getItemAsync(key);
      const token = saved
        ? z
            .object({ base: z.literal(base), token: z.string().min(1) })
            .safeParse(JSON.parse(saved)).data?.token
        : null;
      const api = demo
        ? fixture()
        : http(base!, token ?? null, () => {
            void clear();
            fail('Oturum süresi doldu');
          });
      if (!demo && !token) {
        await api('/auth/options', z.object({ zones: ref.array() }));
        throw Error(
          'Sunucuya ulaşıldı. Mobil oturum açma henüz desteklenmiyor.',
        );
      }
      const me = await api('/auth/me', actor);
      const zones = await api('/zones', ref.array());
      const zone = zones.find((v) => v.id === me.companyZoneId) ?? zones[0];
      if (!zone) throw Error('Erişilebilir bölge yok');
      set({ api, demo, me, zone, zones, transcriptRef: { current: '' } });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (!session)
    return (
      <SafeAreaView style={S.fill}>
        <View style={[S.page, { justifyContent: 'center', flex: 1 }]}>
          <Orb />
          <Text style={[S.hero, { textAlign: 'center' }]}>SİMBİYOZ</Text>
          <Text style={[S.sub, { textAlign: 'center', marginBottom: 24 }]}>
            Sanayi iş birliği ağı
          </Text>
          {busy ? (
            <ActivityIndicator />
          ) : (
            <>
              <B
                primary
                label={error ? 'Tekrar dene' : 'Sunucuya bağlan'}
                on={() => open(false)}
              />
              <B label="Yerel demoyu aç" on={() => open(true)} />
            </>
          )}
          <Text style={S.sub}>
            {error ||
              'Mobil giriş sunucu desteği bekliyor. Demo verileri yalnızca bu oturumda saklanır.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  function logout() {
    if (!session) return;
    set(undefined);
    if (!session.demo) {
      void clear();
      session
        .api('/auth/logout', z.object({ ok: z.literal(true) }), {})
        .catch(() => Alert.alert('Sunucu oturumu kapatılamadı'));
    }
  }
  return (
    <Context.Provider
      value={{
        ...session,
        logout,
        choose: () =>
          Alert.alert(
            'Bölge seç',
            undefined,
            session.zones.map((zone) => ({
              text: zone.name,
              onPress: () =>
                set({ ...session, zone, transcriptRef: { current: '' } }),
            })),
          ),
      }}
    >
      <React.Fragment key={session.me.userId + session.zone.id}>
        {children}
      </React.Fragment>
    </Context.Provider>
  );
}
