import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSheets } from '../backend/utils/excelParser.js';
import { buildPlan } from '../backend/services/excelImportService.js';

const times = Array.from({ length: 49 }, (_, i) => ((420 + i * 30) % 1440) / 1440);
const rows = [['Date', 'Vehicle Number', 'Employee Name', ...times], ['23/12/2026', 'TEST-1', 'A', 1, 1]];

test('parses slots and re-import does not duplicate', () => {
  const { records } = parseSheets([{ name: 'S1', rows }]);
  assert.equal(records[0].date, '2026-12-23');
  assert.deepEqual(records[0].slots, [0, 1]);
  const first = buildPlan(records, [], new Set()).items[0];
  const saved = { _id: '1', baseKey: first.baseKey, date: first.date, source: first.data, data: first.data, overridden: [] };
  assert.equal(buildPlan(records, [saved], new Set()).items[0].status, 'unchanged');
  const edited = { ...saved, data: { ...first.data, slots: [5] }, overridden: ['slots'] };
  assert.equal(buildPlan([{ ...records[0], slots: [2] }], [edited], new Set()).items[0].status, 'conflict');
});
