import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../backend/services/excelImportService.js';

test('an archived record is not recreated or flagged by re-import', () => {
  const rec = { date: '2026-12-23', vehicle: 'TEST-1', slots: [0], sheet: 'S', row: 2 };
  const first = buildPlan([rec], [], new Set()).items[0];
  const saved = { _id: '1', baseKey: first.baseKey, source: first.data, data: first.data, overridden: [], archived: true };
  assert.equal(buildPlan([rec], [saved], new Set()).items[0].status, 'unchanged');
  assert.equal(buildPlan([], [saved], new Set()).removed.length, 0);
});
