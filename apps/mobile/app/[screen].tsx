import { useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { useSession } from '../src/session';
import { Page, B, S } from '../src/ui';
export default function Screen() {
  const { screen } = useLocalSearchParams<{ screen: string }>();
  const { demo, me, logout } = useSession();
  return (
    <Page title={screen === 'profile' ? 'Profil' : 'SİMBİYOZ'} demo={demo}>
      {screen === 'profile' ? (
        <>
          <Text style={S.h}>{me.name}</Text>
          <Text>{me.company?.name}</Text>
          <B label="Çıkış yap" on={logout} />
        </>
      ) : (
        <Text>Henüz kullanılamıyor</Text>
      )}
    </Page>
  );
}
