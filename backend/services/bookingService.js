import mongoose from 'mongoose';
import { Vehicle } from '../models/masters.js';
import { slotKeys, onLeave } from '../utils/slots.js';

const schema = new mongoose.Schema({ vehicleKey: String, at: Number, entry: { type: mongoose.Schema.Types.ObjectId, index: true } });
// The database itself refuses a second booking of the same vehicle and half hour
schema.index({ vehicleKey: 1, at: 1 }, { unique: true });
export const Reservation = mongoose.models.Reservation || mongoose.model('Reservation', schema);

export async function reserve(doc, session) {
  await Reservation.deleteMany({ entry: doc._id }).session(session);
  if (doc.archived || doc.data.bookingStatus !== 'Confirmed' || onLeave(doc.data.status)) return null;
  const keys = slotKeys(doc.date, doc.data);
  if (!keys.length) return null;
  if (await Vehicle.exists({ key: keys[0].vehicleKey, maintenance: true }).session(session)) return 'the vehicle is under maintenance';
  if (await Reservation.exists({ vehicleKey: keys[0].vehicleKey, at: { $in: keys.map((k) => k.at) } }).session(session)) return 'the vehicle is already booked at that time';
  await Reservation.insertMany(keys.map((k) => ({ ...k, entry: doc._id })), { session });
  return null;
}
// For imports, in batches: a clashing row is kept as Pending instead of failing the whole file
export async function reserveImported(docs, session) {
  if (!docs.length) return [];
  await Reservation.deleteMany({ entry: { $in: docs.map((d) => d._id) } }).session(session);
  const items = docs.map((doc) => {
    const status = doc.data.bookingStatus ?? (doc.data.slots?.length && !onLeave(doc.data.status) ? 'Confirmed' : 'Pending');
    return { doc, status, keys: status === 'Confirmed' && !onLeave(doc.data.status) ? slotKeys(doc.date, doc.data) : [] };
  });
  const all = items.flatMap((i) => i.keys);
  const down = new Set((await Vehicle.find({ maintenance: true }).session(session).lean()).map((v) => v.key));
  const existing = await Reservation.find({ vehicleKey: { $in: [...new Set(all.map((k) => k.vehicleKey))] }, at: { $in: [...new Set(all.map((k) => k.at))] } }).session(session).lean();
  const taken = new Set(existing.map((r) => `${r.vehicleKey}|${r.at}`));
  const inserts = [], ops = [], clashes = [];
  for (const { doc, status, keys } of items) {
    let final = status;
    if (keys.some((k) => down.has(k.vehicleKey) || taken.has(`${k.vehicleKey}|${k.at}`))) {
      final = 'Pending';
      clashes.push({ level: 'warning', text: `${doc.date} ${doc.data.vehicle}, ${doc.data.employee}: left Pending, vehicle already booked or under maintenance` });
    } else for (const k of keys) { taken.add(`${k.vehicleKey}|${k.at}`); inserts.push({ ...k, entry: doc._id }); }
    ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: { 'data.bookingStatus': final } } } });
  }
  if (inserts.length) await Reservation.insertMany(inserts, { session });
  await docs[0].constructor.bulkWrite(ops, { session });
  return clashes;
}
