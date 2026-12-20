import { ModuleGrid, Capacity, Purchase, Impact, OperationsMenu, Relations } from '../src/modules';
import { Offers, Thread, Alerts, Energy, Logistics } from '../src/operations';
import { Voice } from '../src/voice';
import { Chat } from '../src/chat';
import { Network, Location } from '../src/network';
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
  if (screen === 'voice') return <Voice fromChat={id === 'chat'} />;
  if (screen === 'chat') return <Chat />;
  const views: Record<string, [string, React.ReactNode]> = {
    offers: ['Mesajlar', <Offers key="offers" />],
    thread: ['Teklif', <Thread id={safe} key="thread" />],
    alerts: ['Bildirimler', <Alerts key="alerts" />],
    energy: ['Enerji yönetimi', <Energy key="energy" />],
    logistics: ['Lojistik', <Logistics key="logistics" />],
    location: [safe ? 'Firma konumu' : 'Bölge haritası', <Location id={safe} key="location" />],
    network: ['İş birliği ağı', <Network key="net" id={safe} />],
    profile: [
      'Profil',
      <>
        <Text style={S.h}>{me.name}</Text>
        {me.company && (
          <B label={me.company.name} on={() => go('company', me.company!.id)} />
        )}
        <B label="Tüm modüller" icon="grid-outline" on={() => go('more')} />
        <B label="Çıkış yap" on={logout} />
      </>,
    ],
    directory: ['Firmalar', <Catalog key="pane" directory />],
    market: ['Kaynak pazarı', <Catalog key="pane" />],
    company: ['Firma profili', <Company key="pane" id={safe} />],
    listing: ['İlan', <Detail key="pane" id={safe} />],
    draft: ['İlan taslağı', <Draft key="pane" initialKind={id==='need'?'NEED':'SUPPLY'} />],
    needs: ['İhtiyaç ve talepler', <Catalog key="needs" initialKind="NEED" />],
    purchase: ['Ortak satın alma', <Purchase key="pane" />],
    capacity: ['Makine ve kapasite', <Capacity key="pane" />],
    operations: ['Operasyonlar', <OperationsMenu key="pane" />],
    impact: ['Karbon ve etki', <Impact key="pane" />],
    heatwater: ['Isı ve su simbiyozu', <Relations key="pane" heatWater />],
    relations: ['Kaynak ilişkileri', <Relations key="pane" companyId={safe} />],
    more: ['Menü', <><ModuleGrid/><B label="Profil" icon="person-outline" on={()=>go('profile')}/></>],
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
