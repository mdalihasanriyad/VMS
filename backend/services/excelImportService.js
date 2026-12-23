import { createHash } from 'node:crypto';
import { clean, keyOf, VEHICLE_TYPES } from '../utils/masterData.js';

export const FIELDS = ['department', 'vehicle', 'type', 'driver', 'contact', 'vendor', 'status', 'employee', 'slots'];
export const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const same = (a, b) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');
const overlap = (a, b) => a.filter((x) => b.includes(x)).length;

export function buildPlan(records, existing, masterKeys) {
  const issues = [], items = [], seen = new Set(), used = new Set(), groups = new Map(), booked = new Map();
  for (const e of existing) groups.set(e.baseKey, [...(groups.get(e.baseKey) ?? []), e]);
  const incoming = [];
  for (const r of records) {
    const at = `${clean(r.sheet)} row ${Number(r.row)}`;
    const data = Object.fromEntries(FIELDS.map((f) => [f, f === 'slots'
      ? [...new Set((Array.isArray(r.slots) ? r.slots : []).filter((s) => Number.isInteger(s) && s >= 0 && s <= 48))].sort((a, b) => a - b)
      : clean(r[f]).slice(0, 200)]));
    const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : '';
    if (!date || !keyOf(data.vehicle)) { issues.push({ level: 'error', text: `${at}: ${date ? 'vehicle number is missing' : 'date is missing or invalid'}` }); continue; }
    const full = hash([date, data]);
    if (seen.has(full)) { issues.push({ level: 'error', text: `${at}: duplicate of an earlier row` }); continue; }
    seen.add(full);
    const warn = (t) => issues.push({ level: 'warning', text: `${at}: ${t}` });
    if (data.type && !VEHICLE_TYPES.some((t) => keyOf(t) === keyOf(data.type))) warn('unknown vehicle type');
    if (!data.driver || !data.department) warn('driver or department is missing');
    if (!masterKeys.has(keyOf(data.vehicle))) warn('vehicle is not in Vehicle Master');
    const slotKey = `${date}|${keyOf(data.vehicle)}`;
    if (overlap(booked.get(slotKey) ?? [], data.slots)) warn('time overlaps another row for this vehicle');
    booked.set(slotKey, [...(booked.get(slotKey) ?? []), ...data.slots]);
    incoming.push({ date, data, sheet: clean(r.sheet), row: Number(r.row), baseKey: [date, keyOf(data.vehicle), keyOf(data.employee), keyOf(data.department)].join('|') });
  }
  // Match by content, never by row number: exact rows first, then the closest time overlap
  const free = (r) => (groups.get(r.baseKey) ?? []).filter((e) => !used.has(e));
  for (const r of incoming) { r.match = free(r).find((e) => same(FIELDS.map((f) => e.source[f]), FIELDS.map((f) => r.data[f]))); if (r.match) used.add(r.match); }
  for (const r of incoming) if (!r.match) {
    r.match = free(r).sort((a, b) => overlap(b.source.slots, r.data.slots) - overlap(a.source.slots, r.data.slots))[0];
    if (r.match) used.add(r.match);
  }
  incoming.forEach(({ match, ...r }, index) => {
    if (!match) return items.push({ ...r, index, status: 'new' });
    if (match.archived) return items.push({ ...r, index, status: 'unchanged' });
    const changed = FIELDS.filter((f) => !same(match.source[f], r.data[f]));
    const conflicts = changed.filter((f) => match.overridden.includes(f) && !same(match.data[f], r.data[f]));
    const status = conflicts.length ? 'conflict' : changed.length || match.needsReview ? 'updated' : 'unchanged';
    items.push({ ...r, index, status, changed, conflicts, id: String(match._id), current: match.data, previous: match.source, overridden: match.overridden });
  });
  const removed = existing.filter((e) => !used.has(e) && !e.archived).map((e) => ({ id: String(e._id), date: e.date, current: e.data }));
  return { items, removed, issues };
}
