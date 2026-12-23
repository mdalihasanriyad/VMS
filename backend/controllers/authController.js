import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const cookie = { httpOnly: true, sameSite: 'strict', secure: !!process.env.VERCEL, path: '/' };
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

export async function login(req, res) {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ message: 'Enter your email and password.' });
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (user?.lockedUntil > new Date()) return res.status(429).json({ message: 'Too many attempts. Try again in 15 minutes.' });
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
    if (user) {
      const { failedLogins } = await User.findByIdAndUpdate(user._id, { $inc: { failedLogins: 1 } }, { new: true });
      if (failedLogins >= 5) await User.updateOne({ _id: user._id }, { failedLogins: 0, lockedUntil: new Date(Date.now() + 15 * 60000) });
    }
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }
  await User.updateOne({ _id: user._id }, { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() });
  const token = jwt.sign({ sub: user.id, v: user.tokenVersion }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.cookie('session', token, { ...cookie, maxAge: 8 * 3600000 }).json({ user: publicUser(user) });
}
export async function logout(req, res) {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.clearCookie('session', cookie).json({ ok: true });
}
export const me = (req, res) => res.json({ user: publicUser(req.user) });
