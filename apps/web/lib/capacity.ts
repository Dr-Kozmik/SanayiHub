export const hour = 3600000;
export const localTime = (ms: number) =>
  new Date(ms + 3 * hour).toISOString().slice(0, 16);
export const instant = (local: string) => Date.parse(local + ':00+03:00');

interface Window {
  opensAt: string;
  closesAt: string;
  reservations: {
    startAt: string;
    endAt: string;
    status: string;
    isOwn: boolean;
  }[];
}

// The API orders reservations by start time. Adjacent bookings may share an endpoint.
export function freeSlot(c: Window, from: number, hours = 1) {
  const minute = (ms: number) => Math.ceil(ms / 60000) * 60000;
  let start = minute(Math.max(from, Date.parse(c.opensAt)));
  const length = hours * hour;
  for (const r of c.reservations) {
    if (r.status !== 'APPROVED' && !r.isOwn) continue;
    if (start + length <= Date.parse(r.startAt)) break;
    start = Math.max(start, minute(Date.parse(r.endAt)));
  }
  return start + length <= Date.parse(c.closesAt) ? start : null;
}
