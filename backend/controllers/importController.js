import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';
import { Vehicle } from '../models/masters.js';
import { Distribution, ImportHistory } from '../models/imports.js';
import { Reservation, reserveImported } from '../services/bookingService.js';
import { buildPlan, hash } from '../services/excelImportService.js';

async function plan(body, session = null) {
  const { records, mode } = body ?? {};
  const bad = (m) => Object.assign(new Error(m), { status: 400, expose: true });
  if (!Array.isArray(records) || !records.length || records.length > 6000 || records.some((r) => !r)) throw bad('The file needs 1 to 6000 data rows.');
  const dates = [...new Set(records.map((r) => String(r.date)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  if (mode === 'daily' && dates.length > 1) throw bad('This file has several dates. Choose Monthly.');
  const existing = await Distribution.find({ date: { $in: dates }, manual: { $ne: true } }).sort('_id').session(session).lean();
  const keys = new Set((await Vehicle.find({}, 'key').session(session).lean()).map((v) => v.key));
  const result = buildPlan(records, existing, keys);
  return { ...result, dates, token: hash([existing.map((e) => [e._id, e.updatedAt]), records]) };
}
export async function preview(req, res) { res.json(await plan(req.body)); }

export async function commit(req, res) {
  const { token, resolutions = {}, fileName, mode, issues: parsed = [] } = req.body ?? {};
  let summary;
  await Reservation.init();
  await mongoose.connection.transaction(async (session) => {
    // Writing one shared document makes simultaneous imports run one after the other
    await mongoose.connection.collection('locks').updateOne({ _id: 'import' }, { $inc: { n: 1 } }, { upsert: true, session });
    const p = await plan(req.body, session);
    const stop = (m) => Object.assign(new Error(m), { status: 409, expose: true });
    if (p.token !== token) throw stop('The data changed after the preview. Preview again.');
    if (p.items.some((i) => i.status === 'conflict' && !['excel', 'app'].includes(resolutions[i.index]))) throw stop('Resolve every conflict first.');
    const ops = [], audits = [];
    const log = (action, recordId, before, after) => audits.push({ user: req.user._id, action, entity: 'Distribution', recordId, before, after });
    for (const i of p.items) {
      const { date, baseKey, sheet, row } = i;
      if (i.status === 'new') {
        const _id = new mongoose.Types.ObjectId();
        ops.push({ insertOne: { document: { _id, date, baseKey, sheet, row, source: i.data, data: i.data, overridden: [] } } });
        log('IMPORT_CREATE', _id, null, i.data);
      } else if (i.status !== 'unchanged') {
        const data = { ...i.current };
        let overridden = [...i.overridden];
        for (const f of i.changed) {
          if (i.conflicts.includes(f) && resolutions[i.index] === 'app') continue;
          data[f] = i.data[f];
          overridden = overridden.filter((x) => x !== f);
        }
        ops.push({ updateOne: { filter: { _id: i.id }, update: { $set: { baseKey, sheet, row, source: i.data, data, overridden, needsReview: false } } } });
        log('IMPORT_UPDATE', i.id, i.current, data);
      }
    }
    for (const r of p.removed) {
      ops.push({ updateOne: { filter: { _id: r.id }, update: { $set: { needsReview: true } } } });
      log('IMPORT_FLAG', r.id, r.current, null);
    }
    if (ops.length) await Distribution.bulkWrite(ops, { session });
    if (audits.length) await AuditLog.insertMany(audits, { session });
    const touched = audits.filter((a) => a.action !== 'IMPORT_FLAG').map((a) => a.recordId);
    const clashes = await reserveImported(await Distribution.find({ _id: { $in: touched }, archived: false }).sort('date row').session(session), session);
    const count = (s) => p.items.filter((i) => i.status === s).length;
    const issues = [...(Array.isArray(parsed) ? parsed : []).slice(0, 500).map((x) => ({ level: x?.level === 'error' ? 'error' : 'warning', text: String(x?.text).slice(0, 300) })), ...p.issues, ...clashes].slice(0, 1000);
    summary = {
      fileName: String(fileName).slice(0, 200), mode, user: req.user._id, dates: p.dates, total: req.body.records.length,
      added: count('new'), updated: count('updated') + count('conflict'), skipped: count('unchanged'),
      failed: p.issues.filter((x) => x.level === 'error').length, flagged: p.removed.length, issues,
    };
    await ImportHistory.create([summary], { session });
  });
  res.json(summary);
}
export async function history(req, res) {
  res.json(await ImportHistory.find().sort('-createdAt').limit(100).populate('user', 'name').lean());
}
