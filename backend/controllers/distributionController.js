import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';
import { Distribution } from '../models/imports.js';
import { Reservation, reserve } from '../services/bookingService.js';
import { FIELDS } from '../services/excelImportService.js';
import { clean, keyOf, WRITERS } from '../utils/masterData.js';

export const STATUSES = ['Pending', 'Confirmed', 'Cancelled', 'Completed'];
const fail = (status, message) => Object.assign(new Error(message), { status, expose: true });
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);

function toData(body) {
  const d = body ?? {};
  const data = Object.fromEntries(FIELDS.map((f) => [f, clean(d[f]).slice(0, 200)]));
  data.slots = [...new Set((Array.isArray(d.slots) ? d.slots : []).filter((s) => Number.isInteger(s) && s >= 0 && s <= 48))].sort((a, b) => a - b);
  data.bookingStatus = STATUSES.includes(d.bookingStatus) ? d.bookingStatus : 'Pending';
  data.remarks = clean(d.remarks).slice(0, 500);
  if (!keyOf(data.vehicle)) throw fail(400, 'Enter the vehicle number.');
  return data;
}
export async function listDay(req, res) {
  const date = String(req.query.date);
  if (!isDate(date)) throw fail(400, 'Choose a date.');
  const rows = await Distribution.find({ date, archived: false }).sort('data.vehicle').lean();
  const full = WRITERS.includes(req.user.role) || req.user.role === 'BOOKING_OPERATOR';
  res.json(rows.map((r) => ({ _id: r._id, data: full ? r.data : { ...r.data, contact: r.data.contact ? `•••••${r.data.contact.slice(-3)}` : '' }, overridden: r.overridden, needsReview: r.needsReview, version: r.updatedAt })));
}
export async function saveEntry(req, res) {
  const { id } = req.params;
  const { date, version, reason, reviewed } = req.body ?? {};
  const why = clean(reason).slice(0, 300);
  const archive = req.method === 'DELETE';
  if (id && !why) throw fail(400, 'Enter a reason for the change.');
  await Reservation.init();
  await mongoose.connection.transaction(async (session) => {
    const doc = id ? await Distribution.findById(id).session(session) : new Distribution({ date, manual: true, source: {}, overridden: [] });
    if (!doc || doc.archived) throw fail(404, 'Record not found.');
    if (id && doc.updatedAt.toISOString() !== version) throw fail(409, 'Someone else changed this record. Reload the date.');
    if (!id && !isDate(date)) throw fail(400, 'Choose a date.');
    const before = id ? { ...doc.data, needsReview: doc.needsReview } : null;
    if (archive) doc.archived = true;
    else {
      const data = toData(req.body.data);
      if (!doc.manual) {
        const changed = FIELDS.filter((f) => JSON.stringify(data[f]) !== JSON.stringify(doc.data[f]));
        doc.overridden = [...new Set([...doc.overridden, ...changed])].filter((f) => JSON.stringify(data[f]) !== JSON.stringify(doc.source[f]));
      }
      doc.data = data;
      if (reviewed) doc.needsReview = false;
    }
    await doc.save({ session });
    const clash = await reserve(doc, session);
    if (clash) throw fail(409, `Not saved: ${clash}.`);
    const action = archive ? 'ARCHIVE' : !id ? 'CREATE' : before.bookingStatus !== 'Cancelled' && doc.data.bookingStatus === 'Cancelled' ? 'CANCEL' : 'MANUAL_EDIT';
    await AuditLog.create([{ user: req.user._id, action, entity: 'Distribution', recordId: doc._id, before, after: archive ? null : { ...doc.data, needsReview: doc.needsReview }, reason: why }], { session });
  });
  res.json({ ok: true });
}
export async function auditList(req, res) {
  const filter = typeof req.query.action === 'string' && req.query.action ? { action: req.query.action } : {};
  const page = Math.max(1, parseInt(req.query.page) || 1);
  res.json(await AuditLog.find(filter).sort('-createdAt').skip((page - 1) * 50).limit(50).populate('user', 'name').lean());
}
