import { Offers, Thread, Alerts, Energy, Logistics } from '../src/operations';
import { Voice } from '../src/voice';
import { Chat } from '../src/chat';
import { Network } from '../src/network';
import { useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { useSession } from '../src/session';
import { Page, B, S, go } from '../src/ui';
import { Catalog, Company, Detail, Draft } from '../src/catalog';
export default function Screen() {
  const { screen, id = '' } = useLocalSearchParams<{
    screen: string;
    id?: string;
  }>();
  const { demo, me, logout } = useSession();
  const safe = /^[a-zA-Z0-9-]+$/.test(id) ? id : '';
  const { initial } = useLocalSearchParams<{ initial?: string }>();
  if (screen === 'voice') return <Voice />;
  if (screen === 'chat')
    return (
      <Chat
        initial={typeof initial === 'string' ? initial.slice(0, 500) : ''}
      />
    );
  const views: Record<string, [string, React.ReactNode]> = {
    offers: ['Mesajlar', <Offers key="offers" />],
    thread: ['Teklif', <Thread id={safe} key="thread" />],
    alerts: ['Bildirimler', <Alerts key="alerts" />],
    energy: ['Enerji', <Energy key="energy" />],
    logistics: ['Lojistik', <Logistics key="logistics" />],
    network: ['İş birliği ağı', <Network key="net" id={safe} />],
    profile: [
      'Profil',
      <>
        <Text style={S.h}>{me.name}</Text>
        {me.company && (
          <B label={me.company.name} on={() => go('company', me.company!.id)} />
        )}
        <B label="Çıkış yap" on={logout} />
      </>,
    ],
    directory: ['Firma ağı', <Catalog key="pane" directory />],
    market: ['Kaynak pazarı', <Catalog key="pane" />],
    company: ['Firma profili', <Company key="pane" id={safe} />],
    listing: ['İlan', <Detail key="pane" id={safe} />],
    draft: ['İlan taslağı', <Draft key="pane" />],
  };
  const [title, content] = Object.hasOwn(views, screen)
    ? views[screen]!
    : ['SİMBİYOZ', <Text key="pane">Henüz kullanılamıyor</Text>];
  return (
    <Page
      title={title}
      demo={demo}
      tabs={['profile', 'offers', 'network'].includes(screen)}
    >
      {content}
    </Page>
  );
}
