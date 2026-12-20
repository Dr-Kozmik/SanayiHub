import { View, Text, Pressable } from 'react-native';
import I from '@expo/vector-icons/Ionicons';
import { Page, S, B, Orb, go, blue, ice } from '../src/ui';
import { useSession } from '../src/session';
export default function Home() {
  const { demo, me, zone, choose } = useSession();
  return (
    <Page title="" tabs demo={demo}>
      <View style={{ alignItems: 'flex-start', gap: 6 }}>
        <Text style={S.hero}>Merhaba, {me.name.split(' ')[0]}</Text>
        <B icon="location-outline" label={zone.name + '  ⌄'} on={choose} />
      </View>
      <Orb />
      <Text style={[S.hero, { textAlign: 'center' }]}>
        Bugün neyi{'\n'}çözmek istersin?
      </Text>
      <View style={[S.row, S.field, { paddingRight: 2, borderRadius: 30 }]}>
        <Pressable
          style={{ flex: 1, justifyContent: 'center', minHeight: 46 }}
          onPress={() => go('chat')}
        >
          <Text style={S.sub}>SİMBİYOZ’a sor</Text>
        </Pressable>
        <B
          label="Sesli asistan"
          primary
          compact
          icon="mic-outline"
          on={() => go('voice')}
        />
      </View>
      <View style={S.row}>
        <B
          flex
          icon="cube-outline"
          label="Kaynak bul"
          on={() => go('market')}
        />
        <B
          flex
          icon="link"
          label="İş birliği keşfet"
          on={() => go('network')}
        />
      </View>
      <Text style={S.h}>Senin için</Text>
      <B
        icon="git-compare-outline"
        label={
          demo
            ? 'Alüminyum için olası alıcıları karşılaştır  ›'
            : 'Eşleşmelerini incele  ›'
        }
        on={() => go('network')}
      />
      <View style={S.row}>
        {(
          [
            ['market', 'Pazar', 'bar-chart'],
            ['energy', 'Enerji', 'flash'],
            ['logistics', 'Lojistik', 'bus-outline'],
            ['directory', 'Firma ağı', 'share-social-outline'],
          ] as const
        ).map(([path, name, icon]) => (
          <Pressable
            accessibilityRole="button"
            key={name}
            onPress={() => go(path)}
            style={{
              flex: 1,
              backgroundColor: ice,
              borderRadius: 14,
              paddingVertical: 14,
              gap: 7,
              alignItems: 'center',
            }}
          >
            <I name={icon} size={24} color={blue} />
            <Text style={{ fontSize: 12, fontWeight: '600' }}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </Page>
  );
}
