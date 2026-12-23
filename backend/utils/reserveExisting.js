// Run once after upgrading: confirms earlier records that don't clash
import mongoose from 'mongoose';
import { connectDB } from '../config/database.js';
import { Distribution } from '../models/imports.js';
import { Reservation, reserveImported } from '../services/bookingService.js';
await connectDB();
await Reservation.init();
await mongoose.connection.transaction(async (session) => {
  const docs = await Distribution.find({ archived: false, 'data.bookingStatus': { $exists: false } }).sort('date row').session(session);
  console.log((await reserveImported(docs, session)).map((c) => c.text).join('\n'), `\n${docs.length} records processed`);
});
await mongoose.disconnect();
