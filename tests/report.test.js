import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport } from '../backend/services/reportService.js';
test('excludes cancelled and leave rows and does not double count slot 48', () => {
  const row = (extra) => ({ data: { vehicle: 'T-1', slots: [0, 1, 48], ...extra } });
  const r = buildReport([row(), row({ bookingStatus: 'Cancelled' }), row({ status: 'Leave' })], [{ key: 'T1' }, { key: 'T2' }], 1);
  const totals = Object.fromEntries(r.totals);
  assert.equal(totals['Total bookings'], 1);
  assert.equal(totals['Booked hours'], 1);
  assert.equal(totals['Vehicles with no booking'], 1);
});
