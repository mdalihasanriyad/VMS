import test from 'node:test';
import assert from 'node:assert/strict';
import { canManage } from '../backend/utils/roles.js';
import { parseSheets } from '../backend/utils/excelParser.js';
test('only a Super Admin manages Super Admins', () => {
  assert.equal(canManage('ADMIN', 'SUPER_ADMIN'), false);
  assert.equal(canManage('VIEWER', 'VIEWER'), false);
  assert.equal(canManage('SUPER_ADMIN', 'ADMIN'), true);
});
test('custom header names are recognised', () => {
  const sheets = [{ name: 'S', rows: [['Date', 'Gari No'], ['2026-12-23', 'T-1']] }];
  assert.equal(parseSheets(sheets, { vehicle: ['Gari No'] }).records[0].vehicle, 'T-1');
});
