import AuditLog from '../models/AuditLog.js';
import { Distribution, ImportHistory } from '../models/imports.js';
import { Vehicle } from '../models/masters.js';
import { buildReport } from '../services/reportService.js';
import { clean, keyOf, WRITERS } from '../utils/masterData.js';

export async function report(req, res) {
  const { from, to } = req.body ?? {};
  const days = (Date.parse(to) - Date.parse(from)) / 864e5 + 1;
  if (![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) || !(days >= 1 && days <= 62)) return res.status(400).json({ message: 'Choose a date range of up to 62 days.' });
  const wanted = Object.fromEntries(['department', 'vendor', 'type'].map((k) => [k, clean(req.body[k])]));
  const matches = (x) => Object.entries(wanted).every(([k, v]) => !v || keyOf(x[k]) === keyOf(v));
  const full = [...WRITERS, 'BOOKING_OPERATOR'].includes(req.user.role);
  const entries = (await Distribution.find({ date: { $gte: from, $lte: to }, archived: false }).sort('date data.vehicle').lean())
    .filter((e) => matches(e.data))
    .map((e) => ({ date: e.date, data: { ...e.data, contact: full || !e.data.contact ? e.data.contact : `•••••${e.data.contact.slice(-3)}` } }));
  const vehicles = (await Vehicle.find({ active: true }).populate('department vendor').lean())
    .filter((v) => matches({ type: v.type, department: v.department?.name, vendor: v.vendor?.name }));
  const imports = (await ImportHistory.find({ dates: { $elemMatch: { $gte: from, $lte: to } } }).sort('createdAt').populate('user', 'name').lean())
    .map((h) => [h.fileName, h.createdAt, h.user?.name ?? '', h.total, h.added, h.updated, h.skipped, h.failed]);
  await AuditLog.create({ user: req.user._id, action: 'REPORT_EXPORT', entity: 'Report', after: { from, to, ...wanted, records: entries.length } });
  res.json({ ...buildReport(entries, vehicles, days), entries, imports });
}
