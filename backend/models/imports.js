import mongoose from 'mongoose';
const { Schema, model, models } = mongoose;
const distribution = new Schema({
  date: { type: String, index: true }, baseKey: String,
  source: Object, // as last read from Excel
  data: Object,   // current application values
  overridden: [String], // fields edited by hand
  manual: { type: Boolean, default: false },
  sheet: String, row: Number, needsReview: { type: Boolean, default: false }, archived: { type: Boolean, default: false },
}, { timestamps: true, minimize: false });
const history = new Schema({
  fileName: String, mode: String, user: { type: Schema.Types.ObjectId, ref: 'User' }, dates: [String],
  total: Number, added: Number, updated: Number, skipped: Number, failed: Number, flagged: Number, issues: [Object],
}, { timestamps: true });
export const Distribution = models.Distribution || model('Distribution', distribution);
export const ImportHistory = models.ImportHistory || model('ImportHistory', history);
