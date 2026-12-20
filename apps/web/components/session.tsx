'use client';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, useApi } from '@/lib/api';
import type { Me, Zone } from '@/lib/types';
import { ErrorBox, Loading } from './ui';

interface Session { me: Me; zones: Zone[]; zone: Zone; setZone: (id: string) => void; isManager: boolean; reload: () => void }
const Context = createContext<Session | null>(null);
export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error('SessionProvider eksik');
  return value;
}
export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const me = useApi<Me>('/auth/me');
  const zones = useApi<Zone[]>(me.data ? '/zones' : null);
  const [picked, setPicked] = useState<string | null>(null);
  const unauthorized = me.error instanceof ApiError && me.error.status === 401;
  useEffect(() => { if (unauthorized) router.replace('/giris'); }, [unauthorized, router]);
  if (me.error && !unauthorized) return <div className="mx-auto max-w-lg p-8"><ErrorBox error={me.error.message} retry={me.reload} /></div>;
  if (zones.error) return <div className="mx-auto max-w-lg p-8"><ErrorBox error={zones.error.message} retry={zones.reload} /></div>;
  if (!me.data || !zones.data) return <div className="mx-auto max-w-lg p-8"><Loading /></div>;
  const home = me.data.company?.zoneId ?? me.data.managedZoneIds[0];
  // Görünür firması olmayan bölge seçicide yer almaz.
  const list = zones.data.filter((z) => z.companies.length > 0 || z.id === home);
  const zone = list.find((z) => z.id === picked) ?? list.find((z) => z.id === home) ?? list[0];
  if (!zone) return <p className="p-8">Tanımlı bölge yok. Kurulum için README dosyasındaki adımları izleyin.</p>;
  return <Context.Provider value={{ me: me.data, zones: list, zone, setZone: setPicked, isManager: me.data.isPlatformAdmin || me.data.managedZoneIds.includes(zone.id), reload: me.reload }}>{children}</Context.Provider>;
}
