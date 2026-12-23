import { Distribution } from '../models/imports.js';
import { Vehicle } from '../models/masters.js';
import { keyOf, WRITERS } from '../utils/masterData.js';

const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const bad = () => Object.assign(new Error('Choose a valid date range (up to 62 days).'), { status: 400, expose: true });
const masker = (req) => ([...WRITERS, 'BOOKING_OPERATOR'].includes(req.user.role) ? (c) => c : (c) => (c ? `•••••${c.slice(-3)}` : ''));

export async function schedule(req, res) {
  const date = String(req.query.date);
  if (!isDate(date) || Number.isNaN(Date.parse(date))) throw bad();
  const previous = new Date(Date.parse(date) - 864e5).toISOString().slice(0, 10);
  const mask = masker(req);
  const [vehicles, rows] = await Promise.all([
    Vehicle.find({ active: true }).sort('key').populate('driver vendor department').lean(),
    Distribution.find({ archived: false, 'data.bookingStatus': { $ne: 'Cancelled' }, $or: [{ date }, { date: previous, 'data.slots': 48 }] }).lean(),
  ]);
  const map = new Map(vehicles.map((v) => [v.key, {
    id: v._id, key: v.key, number: v.registrationNumber, type: v.type, maintenance: !!v.maintenance,
    driver: v.driver?.name ?? '', contact: mask(v.driver?.contact), vendor: v.vendor?.name ?? '', department: v.department?.name ?? '', entries: [],
  }]));
  for (const r of rows) {
    const d = r.data, key = keyOf(d.vehicle);
    if (!map.has(key)) map.set(key, { key, number: d.vehicle, type: d.type, driver: d.driver, contact: mask(d.contact), vendor: d.vendor, department: d.department, entries: [] });
    map.get(key).entries.push({ id: r._id, date: r.date, employee: d.employee, department: d.department, status: r.date === date ? d.status : '', booking: d.bookingStatus, slots: r.date === date ? d.slots : [0] });
  }
  res.json([...map.values()]);
}
export async function bookings(req, res) {
  const from = String(req.query.from), to = String(req.query.to);
  const days = (Date.parse(to) - Date.parse(from)) / 864e5;
  if (!isDate(from) || !isDate(to) || !(days >= 0 && days <= 62)) throw bad();
  const mask = masker(req);
  const rows = await Distribution.find({ date: { $gte: from, $lte: to }, archived: false, 'data.slots.0': { $exists: true } }).sort('date data.vehicle').lean();
  res.json(rows.map((r) => ({ _id: r._id, date: r.date, version: r.updatedAt, data: { ...r.data, contact: mask(r.data.contact) } })));
}
