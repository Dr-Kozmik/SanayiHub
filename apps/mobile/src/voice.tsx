import { useSession } from './session';
import { requireOptionalNativeModule } from 'expo';
import { useCallback, useState, useRef } from 'react';
import {
  AppState,
  StatusBar,
  Text,
  View,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { back, B, S, ink, ice, primary } from './ui';
type Speech =
  typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;
const speech = requireOptionalNativeModule<Speech>('ExpoSpeechRecognition');
export function Voice({ fromChat }: { fromChat: boolean }) {
  const { transcriptRef } = useSession();
  const [text, edit] = useState(''),
    [live, listen] = useState(false),
    [error, fail] = useState(''),
    [starting, wait] = useState(false);
  const active = useRef(false);
  const available =
    speech?.isRecognitionAvailable() && speech.supportsOnDeviceRecognition();
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      const events = [
        speech?.addListener('start', () => {
          listen(true);
          wait(false);
        }),
        speech?.addListener('end', () => {
          listen(false);
          wait(false);
        }),
        speech?.addListener('result', (e) =>
          edit(e.results[0]?.transcript.slice(0, 500) ?? ''),
        ),
        speech?.addListener('error', (e) => {
          if (e.error !== 'aborted')
            fail(
              'Tanıma başarısız. Türkçe dil paketini ve izinleri kontrol edin.',
            );
          listen(false);
          wait(false);
        }),
        AppState.addEventListener('change', (s) => {
          if (s === 'background') speech?.abort();
        }),
      ];
      return () => {
        active.current = false;
        events.forEach((e) => e?.remove());
        speech?.abort();
      };
    }, []),
  );
  async function start() {
    if (!speech || !available) return;
    wait(true);
    fail('');
    try {
      const permission = await speech.requestPermissionsAsync();
      if (!active.current || AppState.currentState === 'background') {
        wait(false);
        return;
      }
      if (!permission.granted) throw Error();
      speech.start({
        lang: 'tr-TR',
        requiresOnDeviceRecognition: true,
        interimResults: true,
      });
    } catch {
      wait(false);
      fail('Mikrofon veya konuşma tanıma izni alınamadı.');
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: ink }}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            S.page,
            { flexGrow: 1, justifyContent: 'space-evenly' },
          ]}
        >
          <View
            style={{
              alignSelf: 'center',
              borderColor: live ? '#94E3B4' : primary,
              borderWidth: 3,
              borderRadius: 100,
              width: 184,
              height: 184,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 7,
            }}
          >
            {[10, 22, 37, 55, 32, 18, 9].map((h) => (
              <View
                key={h}
                style={{
                  backgroundColor: ice,
                  height: h,
                  width: 5,
                  borderRadius: 3,
                }}
              />
            ))}
          </View>
          <Text style={[S.hero, { color: 'white', textAlign: 'center' }]}>
            {live
              ? 'Dinliyorum…'
              : available
                ? 'Sesli asistan'
                : 'Ses tanıma kullanılamıyor'}
          </Text>
          <Text style={{ color: 'white', textAlign: 'center' }}>
            {error ||
              (!available
                ? 'Bu sürümde cihaz içi Türkçe tanıma yok. Yazarak devam edebilirsin.'
                : 'Kayıt cihazda işlenir. Göndermeden önce metni kontrol et.')}
          </Text>
          {available && (
            <>
              <TextInput
                multiline
                maxLength={500}
                style={[S.field, { color: 'white', backgroundColor: ink }]}
                editable={!live}
                value={text}
                onChangeText={edit}
              />
              <B
                disabled={starting}
                icon={live ? 'mic-off' : 'mic'}
                label={live ? 'Dinlemeyi durdur' : 'Dinlemeyi başlat'}
                on={live ? () => speech?.stop() : start}
              />
            </>
          )}
          <View style={S.row}>
            <B flex label="İptal" on={back} />
            <B
              flex
              primary
              disabled={live || starting}
              label={text ? 'Metni incele' : 'Yazarak devam'}
              on={() => {
                transcriptRef.current = text;
                if (fromChat && router.canGoBack()) router.back();
                else
                  router.replace({
                    pathname: '/[screen]',
                    params: { screen: 'chat' },
                  });
              }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
