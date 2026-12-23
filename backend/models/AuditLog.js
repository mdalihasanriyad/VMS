import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, action: String, entity: String,
  recordId: mongoose.Schema.Types.ObjectId, reason: String, before: Object, after: Object,
}, { timestamps: true });
export default mongoose.models.AuditLog || mongoose.model('AuditLog', schema);
