import React, { createContext, useContext, useState } from 'react';
import * as vault from 'expo-secure-store';
import {
  Alert,
  Text,
  TextInput,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';
import { actor, Actor, Client, http, ref } from './api';
import { fixture } from './demo';
import { apiBase } from './config';
import { B, S, Orb } from './ui';
import type { Seed } from './assistant';
const base = apiBase(process.env.EXPO_PUBLIC_API_URL, __DEV__);
const key = 'sanayihub.session';
type Session = {
  draftSeed?: Seed;
  transcriptRef: React.RefObject<string>;
  api: Client;
  demo: boolean;
  me: Actor;
  zones: z.infer<typeof ref>[];
  zone: z.infer<typeof ref>;
};
const Context = createContext<
  | (Session & {
      setDraft: (seed?: Seed) => void;
      logout: () => void;
      choose: () => void;
    })
  | null
>(null);
export function useSession() {
  return useContext(Context)!;
}
export function Gate({ children }: React.PropsWithChildren) {
  const [session, set] = useState<Session>();
  const [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [code, setCode] = useState('');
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
      const credentials = z.object({
        token: z.string().min(1),
        expiresAt: z.iso.datetime(),
      });
      const stored = saved
        ? credentials
            .extend({ base: z.literal(base) })
            .safeParse(JSON.parse(saved)).data
        : undefined;
      let token =
        stored && Date.parse(stored.expiresAt) > Date.now()
          ? stored.token
          : null;
      if (!demo && !token && base) {
        if (!email.trim() || !password)
          throw Error('E-posta ve parola gerekli.');
        if (
          !base.startsWith('https://') &&
          !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(base)
        )
          throw Error('Telefonla giriş için HTTPS sunucu adresi gerekli.');
        const result = await http(base, null, () => {})(
          '/auth/mobile/login',
          credentials,
          { email: email.trim(), password, code: code.trim() || undefined },
        );
        await vault.setItemAsync(key, JSON.stringify({ ...result, base }));
        token = result.token;
      }
      setPassword('');
      const api = demo
        ? fixture()
        : http(base!, token ?? null, () => {
            void clear();
            fail('Oturum süresi doldu');
          });
      const me = await api('/auth/me', actor);
      const zones = await api('/zones', ref.array());
      const zone = zones.find((v) => v.id === me.companyZoneId) ?? zones[0];
      if (!zone) throw Error('Erişilebilir bölge yok');
      set({
        api,
        demo,
        me,
        zone,
        zones,
        transcriptRef: { current: '' },
        draftSeed: undefined,
      });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setCode('');
      setPassword('');
      wait(false);
    }
  }
  if (!session)
    return (
      <SafeAreaView style={S.fill}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            S.page,
            { justifyContent: 'center', flexGrow: 1 },
          ]}
        >
          <Orb />
          <Text style={[S.hero, { textAlign: 'center' }]}>SİMBİYOZ</Text>
          <Text style={[S.sub, { textAlign: 'center', marginBottom: 24 }]}>
            Sanayi iş birliği ağı
          </Text>
          {busy ? (
            <ActivityIndicator />
          ) : (
            <>
              {base && (
                <>
                  <TextInput
                    style={S.field}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                    placeholder="E-posta"
                    value={email}
                    onChangeText={(value) => {
                      setEmail(value);
                      setCode('');
                    }}
                  />
                  <TextInput
                    style={S.field}
                    secureTextEntry
                    placeholder="Parola"
                    autoComplete="current-password"
                    value={password}
                    onChangeText={setPassword}
                  />
                  <TextInput
                    style={S.field}
                    placeholder="Doğrulama veya kurtarma kodu (varsa)"
                    accessibilityLabel="Doğrulama veya kurtarma kodu"
                    autoComplete="one-time-code"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={100}
                    secureTextEntry
                    value={code}
                    onChangeText={setCode}
                  />
                </>
              )}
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
              'Kayıtlı oturumun varsa doğrudan bağlanabilirsin. Yerel demo verileri cihazdan çıkmaz.'}
          </Text>
        </ScrollView>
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
        setDraft: (draftSeed) =>
          set((current) => (current ? { ...current, draftSeed } : current)),
        choose: () =>
          Alert.alert(
            'Bölge seç',
            undefined,
            session.zones.map((zone) => ({
              text: zone.name,
              onPress: () =>
                set({
                  ...session,
                  zone,
                  transcriptRef: { current: '' },
                  draftSeed: undefined,
                }),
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
