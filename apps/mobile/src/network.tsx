import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Text as Label } from 'react-native-svg';
import { z } from 'zod';
import { side } from './models';
import { B, S, go, blue, ice } from './ui';
import { Load } from './load';
import { useSession } from './session';
export const assessment = z.object({
  status: z.string(),
  score: z.number(),
  distanceM: z.number().nullable(),
  checks: z.array(
    z.object({ label: z.string(), detail: z.string(), status: z.string() }),
  ),
});
export const matches = assessment
  .extend({
    id: z.string(),
    supply: side,
    need: side,
    rulesVersion: z.string(),
  })
  .array();
const geo = z.object({
  facilities: z.object({
    features: z.array(
      z.object({
        properties: z.object({
          companyId: z.string(),
          name: z.string(),
          lat: z.number().nullable(),
          lon: z.number().nullable(),
        }),
      }),
    ),
  }),
});
const names: Record<string, string> = {
  ELIGIBLE: 'Uygun aday',
  NEEDS_REVIEW: 'İnceleme gerekli',
  REJECTED: 'Elendi',
};
export function Evidence({ item }: { item: z.infer<typeof assessment> }) {
  const [expanded, toggle] = useState(false);
  return (
    <>
      <Text style={S.sub}>
        {names[item.status] ?? item.status} · {item.score} puan
      </Text>
      <Text>
        Kuş uçuşu ·{' '}
        {item.distanceM === null ? 'Mesafe bilinmiyor' : item.distanceM + ' m'}
      </Text>
      <B
        label={expanded ? 'Ayrıntıyı kapat' : 'Gerekçe ve kanıt'}
        on={() => toggle(!expanded)}
      />
      {expanded &&
        item.checks.map((c, i) => (
          <Text key={i} style={S.sub}>
            {c.label} · {c.status}
            {'\n'}
            {c.detail}
          </Text>
        ))}
    </>
  );
}
export function Location({ id }: { id: string }) {
  const { zone } = useSession();
  return (
    <Load path={'/zones/' + zone.id + '/map'} schema={geo}>
      {(d) => {
        const points = d.facilities.features
          .map((f) => f.properties)
          .filter((p) => p.lat !== null && p.lon !== null);
        const selected = points.find((p) => p.companyId === id);
        if (id && !selected)
          return <Text>Bu firma için konum verisi bulunmuyor.</Text>;
        if (!points.length) return <Text>Bölge için doğrulanmış tesis konumu bulunmuyor.</Text>;
        const lat = points.map((p) => p.lat!),
          lon = points.map((p) => p.lon!);
        const pos = (v: number, vs: number[]) =>
          Math.max(...vs) === Math.min(...vs)
            ? 0.5
            : (v - Math.min(...vs)) / (Math.max(...vs) - Math.min(...vs));
        return (
          <>
            <Text style={S.h}>{selected?.name ?? zone.name}</Text>
            <Text style={S.sub}>Bölge tesisleri · ölçeksiz · kuzey ↑</Text>
            <Svg
              viewBox="0 0 300 240"
              width="100%"
              height={240}
              style={{ backgroundColor: ice }}
            >
              {points.map((p, i) => (
                <Circle
                  key={i}
                  cx={15 + 270 * pos(p.lon!, lon)}
                  cy={225 - 210 * pos(p.lat!, lat)}
                  r={p.companyId === id ? 8 : 2}
                  fill={p.companyId === id ? blue : '#A9C5B5'}
                  onPress={() => go('company',p.companyId)}
                />
              ))}
            </Svg>
            {selected ? <><Text>{selected.lat}, {selected.lon}</Text><B label="Firma profili" on={() => go('company', id)} /></> : <><Text style={S.sub}>{points.length} konumlu tesis · Konumu olmayan firmalar haritaya yerleştirilmez.</Text><B label="Tüm firmalar" on={() => go('directory')} /></>}
          </>
        );
      }}
    </Load>
  );
}
function Plot({
  data,
  rows,
}: {
  data: z.infer<typeof geo>;
  rows: z.infer<typeof matches>;
}) {
  const ids = new Set(
    rows.flatMap((r) => [r.supply.company.id, r.need.company.id]),
  );
  const points = data.facilities.features
    .map((f) => f.properties)
    .filter((p) => ids.has(p.companyId) && p.lat !== null && p.lon !== null);
  if (!points.length) return <Text>Bu eşleşmeler için konum yok.</Text>;
  const xs = points.map((p) => p.lon!),
    ys = points.map((p) => p.lat!);
  function project(n: number, values: number[]) {
    const min = Math.min(...values),
      span = Math.max(...values) - min;
    return span ? (n - min) / span : 0.5;
  }
  const dots = points.map((p) => ({
    ...p,
    x: 24 + 252 * project(p.lon!, xs),
    y: 176 - 152 * project(p.lat!, ys),
  }));
  return (
    <>
      <Text style={S.sub}>Göreli tesis konumları · ölçeksiz · kuzey ↑</Text>
      <Svg
        width="100%"
        height={200}
        viewBox="0 0 300 200"
        style={{ backgroundColor: ice, borderRadius: 18 }}
      >
        {rows.map((r) => {
          const a = dots.find((d) => d.companyId === r.supply.company.id),
            b = dots.find((d) => d.companyId === r.need.company.id);
          return a && b ? (
            <Line
              key={r.id}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={blue}
              strokeDasharray="5 4"
            />
          ) : null;
        })}
        {dots.map((p, i) => (
          <Circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={13}
            fill={blue}
            onPress={() => go('company', p.companyId)}
          />
        ))}
        {dots.map((p, i) => (
          <Label key={i} x={p.x} y={p.y + 4} fill="white" textAnchor="middle">
            {i + 1}
          </Label>
        ))}
      </Svg>
      {dots.map((p, i) => (
        <B
          key={i}
          label={i + 1 + ' · ' + p.name}
          on={() => go('company', p.companyId)}
        />
      ))}
    </>
  );
}
export function Network({ id }: { id: string }) {
  const { zone } = useSession();
  const [map, show] = useState(false),
    [compare, select] = useState(false);
  return (
    <>
      <View style={S.row}>
        <B flex label="Eşleşmeler" primary={!map} on={() => show(false)} />
        <B flex label="Harita" primary={map} on={() => show(true)} />
      </View>
      <Load
        path={'/matches?zoneId=' + zone.id + (id ? '&listingId=' + id : '')}
        schema={matches}
      >
        {(rows) =>
          map ? (
            <Load path={'/zones/' + zone.id + '/map'} schema={geo}>
              {(data) => <Plot data={data} rows={rows} />}
            </Load>
          ) : (
            <>
              {rows.length > 1 && (
                <B
                  label={compare ? 'Ayrıntılara dön' : 'Adayları karşılaştır'}
                  on={() => select(!compare)}
                />
              )}
              {rows.map((r) => (
                <View key={r.id} style={S.card}>
                  <Text style={S.h}>{r.supply.material.name}</Text>
                  <View style={S.row}>
                    <B
                      flex
                      icon="business-outline"
                      label={r.supply.company.name}
                      on={() => go('company', r.supply.company.id)}
                    />
                    <Text>→</Text>
                    <B
                      flex
                      label={r.need.company.name}
                      on={() => go('company', r.need.company.id)}
                    />
                  </View>
                  <Text>
                    Arz {r.supply.quantity} {r.supply.unit} · Talep{' '}
                    {r.need.quantity} {r.need.unit}
                  </Text>
                  {!compare && (
                    <Text style={S.sub}>
                      Kalite {r.supply.grade || 'belirsiz'} →{' '}
                      {r.need.acceptedGrades?.join(', ') || 'belirsiz'}
                      {'\n'}
                      {r.supply.origin} / {r.need.origin} · {r.rulesVersion}
                    </Text>
                  )}
                  <Evidence item={r} />
                </View>
              ))}
              <B
                primary
                label="Haritada gör"
                icon="location"
                on={() => show(true)}
              />
            </>
          )
        }
      </Load>
    </>
  );
}
