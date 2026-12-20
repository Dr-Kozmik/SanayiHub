type P2 = [number, number];
/** Sahne metresi ↔ WGS84; küçük alan için yerel düzlem yaklaşımı. */
const M = 111_319.5;
export const toMetres = (o: P2, [lon, lat]: P2): P2 => [(lon - o[0]) * M * Math.cos((o[1] * Math.PI) / 180), (lat - o[1]) * M];
export const toLonLat = (o: P2, [x, y]: P2): P2 => [o[0] + x / (M * Math.cos((o[1] * Math.PI) / 180)), o[1] + y / M];
