import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/database.js';
import User from '../models/User.js';
const { SEED_ADMIN_NAME: name, SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: pw } = process.env;
if (!name || !email || !pw || pw.length < 12) throw new Error('Set SEED_ADMIN_* (password: 12+ characters)');
await connectDB();
if (await User.exists({ role: 'SUPER_ADMIN' })) console.log('A Super Admin already exists.');
else { await User.create({ name, email, role: 'SUPER_ADMIN', passwordHash: await bcrypt.hash(pw, 12) }); console.log('Super Admin created.'); }
await mongoose.disconnect();
