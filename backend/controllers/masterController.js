import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';
import { Department, Vendor, Driver, Vehicle } from '../models/masters.js';
import { VEHICLE_TYPES, WRITERS, clean, keyOf } from '../utils/masterData.js';

const kinds = {
  departments: [Department, ['name', 'active']],
  vendors: [Vendor, ['name', 'active']],
  drivers: [Driver, ['name', 'contact', 'active']],
  vehicles: [Vehicle, ['registrationNumber', 'type', 'department', 'driver', 'vendor', 'maintenance', 'active']],
};
const mask = (d) => d && { ...d, contact: d.contact ? `•••••${d.contact.slice(-3)}` : '' };
const pick = (body, fields) => Object.fromEntries(fields.filter((f) => body?.[f] !== undefined).map((f) => [f, body[f] === '' && f !== 'contact' ? null : body[f]]));

// Saves a record and its audit entry together, or neither
async function saveWithAudit(doc, user, before, session) {
  const action = before ? 'UPDATE' : 'CREATE';
  await doc.save({ session });
  await AuditLog.create([{ user: user._id, action, entity: doc.constructor.modelName, recordId: doc._id, before, after: doc.toObject() }], { session });
}
const atomic = (work) => mongoose.connection.transaction(work);

export async function list(req, res) {
  const entry = kinds[req.params.kind];
  if (!entry) return res.status(404).json({ message: 'Not found' });
  const q = entry[0].find().sort('key');
  if (entry[0] === Vehicle) q.populate('department vendor driver');
  let rows = await q.lean();
  if (![...WRITERS, 'BOOKING_OPERATOR'].includes(req.user.role)) {
    if (entry[0] === Driver) rows = rows.map(mask);
    if (entry[0] === Vehicle) rows = rows.map((v) => ({ ...v, driver: mask(v.driver) }));
  }
  res.json(rows);
}
export async function save(req, res) {
  const entry = kinds[req.params.kind];
  if (!entry) return res.status(404).json({ message: 'Not found' });
  const [Model, fields] = entry;
  let found = true;
  await atomic(async (session) => {
    const doc = req.params.id ? await Model.findById(req.params.id).session(session) : new Model();
    if (!doc) { found = false; return; }
    const before = req.params.id ? doc.toObject() : null;
    doc.set(pick(req.body, fields));
    await saveWithAudit(doc, req.user, before, session);
  });
  res.status(found ? 200 : 404).json(found ? { ok: true } : { message: 'Record not found.' });
}
// Adds new vehicles only; existing registrations are skipped, never overwritten
export async function importVehicles(req, res) {
  const rows = req.body?.rows;
  if (!Array.isArray(rows) || !rows.length || rows.length > 1000) return res.status(400).json({ message: 'Upload 1 to 1000 rows.' });
  const result = { added: 0, skipped: [], errors: [], newMasters: [] };
  for (const [i, row] of rows.entries()) {
    const line = row?.row ?? i + 2;
    const reg = clean(row?.['Registration Number']);
    const type = VEHICLE_TYPES.find((t) => keyOf(t) === keyOf(row?.['Vehicle Type']));
    if (!keyOf(reg) || !type) { result.errors.push(`Row ${line}: ${!keyOf(reg) ? 'registration number is missing' : 'unknown vehicle type'}`); continue; }
    try {
      if (await Vehicle.exists({ key: keyOf(reg) })) { result.skipped.push(`Row ${line}: ${reg} already exists`); continue; }
      const created = [];
      await atomic(async (session) => {
        created.length = 0;
        const findOrAdd = async (Model, key, data) => {
          let doc = await Model.findOne({ key }).session(session);
          if (!doc) { doc = new Model(data); await saveWithAudit(doc, req.user, null, session); created.push(`${Model.modelName}: ${data.name}`); }
          return doc._id;
        };
        const dep = clean(row.Department), ven = clean(row.Vendor), name = clean(row['Driver Name']), contact = clean(row['Driver Contact']);
        const vehicle = new Vehicle({
          registrationNumber: reg, type,
          department: dep ? await findOrAdd(Department, keyOf(dep), { name: dep }) : null,
          vendor: ven ? await findOrAdd(Vendor, keyOf(ven), { name: ven }) : null,
          driver: name ? await findOrAdd(Driver, `${keyOf(name)}|${keyOf(contact)}`, { name, contact }) : null,
        });
        await saveWithAudit(vehicle, req.user, null, session);
      });
      result.added++; result.newMasters.push(...created);
    } catch (e) {
      console.error(e);
      result.errors.push(`Row ${line}: could not be saved`);
    }
  }
  res.json(result);
}
