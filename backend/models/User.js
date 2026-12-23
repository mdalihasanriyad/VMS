import mongoose from 'mongoose';
import { ROLES } from '../utils/roles.js';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, default: 'VIEWER' },
  active: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 },
  failedLogins: { type: Number, default: 0 },
  lockedUntil: Date,
  lastLoginAt: Date,
}, { timestamps: true });
export default mongoose.models.User || mongoose.model('User', schema);
