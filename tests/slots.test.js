import test from 'node:test';
import assert from 'node:assert/strict';
import { slotKeys } from '../backend/utils/slots.js';
test('overnight slot 48 collides with next day slot 0', () => {
  const a = slotKeys('2026-12-31', { vehicle: 'T-1', slots: [48] });
  const b = slotKeys('2027-01-01', { vehicle: 't 1', slots: [0] });
  assert.deepEqual(a, b);
});
