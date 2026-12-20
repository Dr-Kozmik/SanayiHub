import { Text, View, TextInput, Alert } from 'react-native';
import { useState } from 'react';
import { z } from 'zod';
import { Load } from './load';
import { B, S, go, ice } from './ui';
import { useSession } from './session';
import {
  energy,
  shipments,
  impact,
  offers,
  thread,
  message,
  alerts,
} from './opsModels';
const status: Record<string, string> = {
  PENDING: 'Bekliyor',
  ACCEPTED: 'Kabul edildi',
  REJECTED: 'Reddedildi',
  WITHDRAWN: 'Geri çekildi',
  PLANNED: 'Planlandı',
  CONFIRMED: 'Onaylandı',
  PICKED_UP: 'Teslim alındı',
  DELIVERED: 'Teslim edildi',
  CANCELLED: 'İptal edildi',
};
export function Offers() {
  return (
    <>
      <B
        label="Bildirimler"
        icon="notifications-outline"
        on={() => go('alerts')}
      />
      <Text style={S.h}>Teklif görüşmeleri</Text>
      <Load path="/offers" schema={offers}>
        {(items) =>
          items.map((o) => (
            <View key={o.id} style={S.card}>
              <Text style={S.h}>{o.listing.title}</Text>
              <Text>
                {o.seller.name} → {o.buyer.name}
              </Text>
              <Text style={S.sub}>
                {status[o.status] ?? o.status}
                {o.myTurn ? ' · Yanıtınız bekleniyor' : ''}
              </Text>
              <B label="Görüşmeyi aç" on={() => go('thread', o.id)} />
            </View>
          ))
        }
      </Load>
    </>
  );
}
export function Thread({ id }: { id: string }) {
  const { api, me } = useSession();
  const [body, edit] = useState(''),
    [version, refresh] = useState(0),
    [busy, wait] = useState(false);
  const path = '/offers/' + id;
  async function send() {
    wait(true);
    try {
      await api(path + '/messages', message, { body: body.trim() });
      edit('');
      refresh((v) => v + 1);
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <Load key={version} path={path} schema={thread}>
      {(o) => (
        <>
          <Text style={S.h}>{o.listing.title}</Text>
          <Text>
            {o.quantity} {o.unit} · Birim fiyat{' '}
            {(o.unitPriceMinor / 100).toFixed(2)} {o.currency}
          </Text>
          <Text style={S.sub}>
            {status[o.status] ?? o.status} · Teklif kararları web uygulamasında.
          </Text>
          {o.messages.map((m) => (
            <View
              style={[
                S.card,
                {
                  backgroundColor:
                    m.companyId === me.company?.id ? ice : 'white',
                },
              ]}
              key={m.id}
            >
              <Text style={S.sub}>
                {m.companyId === o.seller.id ? o.seller.name : o.buyer.name}
              </Text>
              <Text>{m.body}</Text>
            </View>
          ))}
          <TextInput
            style={S.field}
            maxLength={2000}
            placeholder="Teklife mesaj yaz"
            value={body}
            onChangeText={edit}
            editable={!busy}
          />
          <B
            primary
            label="Mesaj gönder"
            disabled={busy || !body.trim()}
            on={() =>
              Alert.alert('Mesaj gönderilsin mi?', body, [
                { text: 'İptal' },
                { text: 'Gönder', onPress: send },
              ])
            }
          />
        </>
      )}
    </Load>
  );
}
export function Alerts() {
  const { api } = useSession();
  const [version, refresh] = useState(0);
  return (
    <Load key={version} path="/notifications" schema={alerts}>
      {(d) => (
        <>
          <Text style={S.h}>
            {d.items.length ? d.unread + ' okunmamış' : 'Henüz bildirim yok'}
          </Text>
          {d.unread > 0 && (
            <B
              label="Tümünü okundu işaretle"
              on={async () => {
                try {
                  await api(
                    '/notifications/read',
                    z.object({ ok: z.literal(true) }),
                    {},
                  );
                  refresh((v) => v + 1);
                } catch (e) {
                  Alert.alert((e as Error).message);
                }
              }}
            />
          )}
          {d.items.map((n) => (
            <View key={n.id} style={S.card}>
              <Text>
                {n.readAt ? '' : 'Yeni · '}
                {n.text}
              </Text>
            </View>
          ))}
        </>
      )}
    </Load>
  );
}
export function Energy() {
  const { zone } = useSession();
  const [days, period] = useState(7);
  return (
    <>
      <Text style={S.sub}>{zone.name} · Son ölçüme göre</Text>
      <View style={S.row}>
        {[7, 14, 30].map((d) => (
          <B
            key={d}
            flex
            primary={days === d}
            label={d + ' gün'}
            on={() => period(d)}
          />
        ))}
      </View>
      <Load
        path={'/energy/summary?zoneId=' + zone.id + '&days=' + days}
        schema={energy}
      >
        {(r) => (
          <>
            <Text style={S.hero}>
              {r.totalKwh === null ? 'Ölçüm yok' : r.totalKwh + ' kWh'}
            </Text>
            {r.daily.map((d) => (
              <View style={[S.row, S.card]} key={d.date}>
                <Text style={{ flex: 1 }}>{d.date}</Text>
                <Text>{d.kwh === null ? 'Ölçüm yok' : d.kwh + ' kWh'}</Text>
              </View>
            ))}
          </>
        )}
      </Load>
    </>
  );
}
export function Logistics() {
  return (
    <>
      <Text style={S.h}>Teslimat etkisi</Text>
      <Load path="/impact" schema={impact}>
        {(i) => (
          <View style={S.card}>
            <Text>{i.deliveredKg} kg teslim edildi</Text>
            <Text>
              {i.avoidedKgCo2e === null
                ? 'Emisyon tahmini yok'
                : 'Tahmini önlenen emisyon · ' + i.avoidedKgCo2e + ' kg CO₂e'}
            </Text>
            <Text style={S.sub}>Faktörü eksik kayıt · {i.withoutFactor}</Text>
          </View>
        )}
      </Load>
      <Text style={S.h}>Sevkiyatlar</Text>
      <Text style={S.sub}>
        Yalnızca takip. Taşıma öncesinde sağlayıcı ve yetki kontrolü gerekir.
      </Text>
      <Load path="/shipments" schema={shipments}>
        {(rows) =>
          rows.map((r) => (
            <View key={r.id} style={S.card}>
              <Text style={S.h}>
                {r.from?.name ?? 'Bilinmiyor'} → {r.to?.name ?? 'Bilinmiyor'}
              </Text>
              <Text>
                {status[r.status] ?? r.status} · {r.loadKg} kg
              </Text>
              <Text style={S.sub}>
                {r.distanceM === null
                  ? 'Mesafe bilinmiyor'
                  : r.distanceM + ' m'}
              </Text>
            </View>
          ))
        }
      </Load>
    </>
  );
}
