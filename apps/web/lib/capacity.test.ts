import test from 'node:test';
import assert from 'node:assert/strict';
import { freeSlot, hour, instant, localTime } from './capacity.ts';
const start = instant('2026-12-20T09:00');
const at = (h: number) => new Date(start + h * hour).toISOString();
const window = {
  opensAt: at(0),
  closesAt: at(6),
  reservations: [
    { startAt: at(1), endAt: at(2), isOwn: false, status: 'APPROVED' },
    { startAt: at(2), endAt: at(3), isOwn: true, status: 'REQUESTED' },
    { startAt: at(4), endAt: at(6), isOwn: false, status: 'REQUESTED' },
  ],
};
test('Türkiye saati ve bitişik randevular', () => {
  assert.equal(at(0), '2026-12-20T06:00:00.000Z');
  assert.equal(localTime(start), '2026-12-20T09:00');
  assert.equal(freeSlot(window, start - hour), start);
  assert.equal(freeSlot(window, start, 3), start + 3 * hour);
  assert.equal(freeSlot(window, start + 5 * hour + 1), null);
  assert.equal(freeSlot(window, start, 4), null);
});
