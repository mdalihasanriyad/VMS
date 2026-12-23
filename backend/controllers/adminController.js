import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { ROLES, canManage } from '../utils/roles.js';
import { clean } from '../utils/masterData.js';

const fail = (status, message) => Object.assign(new Error(message), { status, expose: true });
const strong = (p) => typeof p === 'string' && p.length >= 12 && Buffer.byteLength(p) <= 72;
const safe = (u) => ({ _id: u._id, name: u.name, email: u.email, role: u.role, active: u.active });
const audit = (req, action, recordId, before, after) => AuditLog.create({ user: req.user._id, action, entity: 'User', recordId, before, after });

export async function listUsers(req, res) { res.json((await User.find().sort('name')).map(safe)); }
export async function saveUser(req, res) {
  const { name, email, role, active, password } = req.body ?? {};
  const user = req.params.id ? await User.findById(req.params.id) : new User();
  if (!user) throw fail(404, 'User not found.');
  if (!ROLES.includes(role) || !canManage(req.user.role, role) || (req.params.id && !canManage(req.user.role, user.role))) throw fail(403, 'You cannot manage that role.');
  if (user.id === req.user.id && (role !== user.role || active === false)) throw fail(400, 'You cannot change your own role or deactivate yourself.');
  if ((!req.params.id || password) && !strong(password)) throw fail(400, 'Use a password of 12 to 72 characters.');
  const before = req.params.id ? safe(user) : null;
  user.set({ name: clean(name), email: clean(email), role, active: active !== false });
  if (password) user.set({ passwordHash: await bcrypt.hash(password, 12), failedLogins: 0, lockedUntil: null });
  if (before && user.id !== req.user.id) user.tokenVersion += 1; // ends their sessions
  await user.save();
  await audit(req, before ? 'USER_UPDATE' : 'USER_CREATE', user._id, before, { ...safe(user), passwordChanged: !!password });
  res.json(safe(user));
}
export async function changePassword(req, res) {
  const { current, next } = req.body ?? {};
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (typeof current !== 'string' || !(await bcrypt.compare(current, user.passwordHash))) throw fail(400, 'Current password is incorrect.');
  if (!strong(next)) throw fail(400, 'Use a password of 12 to 72 characters.');
  user.passwordHash = await bcrypt.hash(next, 12);
  user.tokenVersion += 1;
  await user.save();
  await audit(req, 'PASSWORD_CHANGE', user._id);
  res.clearCookie('session').json({ ok: true });
}
const settings = () => mongoose.connection.collection('settings');
export async function getHeaders(req, res) { res.json((await settings().findOne({ _id: 'headers' }))?.value ?? {}); }
export async function saveHeaders(req, res) {
  const fields = ['date', 'department', 'vehicle', 'type', 'driver', 'contact', 'vendor', 'status', 'employee'];
  const value = Object.fromEntries(fields.map((f) => [f, (Array.isArray(req.body?.[f]) ? req.body[f] : []).map(clean).filter(Boolean).slice(0, 10)]));
  const before = (await settings().findOne({ _id: 'headers' }))?.value;
  await settings().updateOne({ _id: 'headers' }, { $set: { value } }, { upsert: true });
  await audit(req, 'SETTINGS_UPDATE', req.user._id, before, value);
  res.json(value);
}
