import { clean, keyOf } from './masterData.js';
// Edit these if your sheet uses other header names
export const HEADERS = {
  date: ['date'], department: ['assigndepartment', 'department'], vehicle: ['vehiclenumber', 'vehicleno', 'registrationnumber'],
  type: ['vehicletype'], driver: ['drivername'], contact: ['drivercontact', 'drivercontactnumber', 'contactnumber'], vendor: ['vendorname', 'vendor'],
  status: ['tourwsleaveabsencestatus', 'tourwsleaveabsence', 'status'], employee: ['usernameemployeename', 'username', 'employeename'],
};
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const iso = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : '';
};
export function toDate(v) {
  if (typeof v === 'number') return v > 40000 && v < 60000 ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : '';
  const s = clean(v);
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/(\d{1,2})[-/. ](\d{1,2}|[a-z]{3,9})[-/. ,]+(\d{2,4})/i); // day first
  if (!m) return '';
  return iso(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] || MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]);
}
function toMinutes(v) {
  if (typeof v === 'number') return v >= 0 && v < 3 && (v === 0 || !Number.isInteger(v)) ? Math.round(v * 1440) % 1440 : null;
  const m = clean(v).match(/^(\d{1,2})[:.](\d{2})\s*([ap])?/i);
  if (!m) return null;
  const h = m[3] ? (+m[1] % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0) : +m[1];
  return h * 60 + +m[2];
}
// sheets: [{ name, rows: any[][] }] with merged cells already filled
export function parseSheets(sheets, extra = {}) {
  const H = Object.fromEntries(Object.entries(HEADERS).map(([f, n]) => [f, [...n, ...(extra[f] ?? []).map((x) => keyOf(x).toLowerCase())]]));
  const records = [], issues = [];
  for (const { name, rows } of sheets) {
    const head = rows.slice(0, 20).findIndex((r) => r.some((c) => H.vehicle.includes(keyOf(c).toLowerCase())));
    if (head < 0) { issues.push({ level: 'error', text: `${name}: no vehicle number header, sheet not imported` }); continue; }
    const band = rows.slice(Math.max(0, head - 2), head + 3);
    const cols = {};
    for (const [field, names] of Object.entries(H)) {
      for (const r of band) { const i = r.findIndex((c) => names.includes(keyOf(c).toLowerCase())); if (i >= 0) { cols[field] = i; break; } }
    }
    const count = (r) => r.filter((c) => toMinutes(c) !== null).length;
    const timeRow = band.reduce((a, b) => (count(b) > count(a) ? b : a));
    const slotCols = [];
    let prev = -1;
    timeRow.forEach((c, i) => {
      let t = toMinutes(c);
      if (t === null || Object.values(cols).includes(i)) return;
      t = (t - 420 + 1440) % 1440; // minutes after 07:00
      while (t <= prev) t += 1440;
      if (t <= 1470 && t % 30 === 0) { slotCols.push([i, t / 30]); prev = t; }
    });
    if (slotCols.length !== 49) issues.push({ level: 'warning', text: `${name}: found ${slotCols.length} of 49 time columns` });
    const sheetDate = toDate(name) || rows.slice(0, head).flat().map(toDate).find(Boolean) || '';
    const start = Math.max(head, rows.indexOf(timeRow)) + 1;
    rows.slice(start).forEach((r, n) => {
      const row = start + n + 1;
      const get = (f) => clean(r[cols[f]] ?? '');
      if (!['vehicle', 'driver', 'employee'].some(get)) return;
      if (H.vehicle.includes(keyOf(get("vehicle")).toLowerCase())) return;
      const rec = { sheet: name, row, date: cols.date === undefined || !get('date') ? sheetDate : toDate(r[cols.date]), slots: [] };
      for (const f of Object.keys(H)) if (f !== 'date') rec[f] = get(f);
      for (const [i, slot] of slotCols) {
        const v = clean(r[i] ?? '');
        if (v === '1') rec.slots.push(slot);
        else if (v && v !== '0') issues.push({ level: 'warning', text: `${name} row ${row}: unexpected value in a time slot` });
      }
      records.push(rec);
    });
  }
  return { records, issues };
}
