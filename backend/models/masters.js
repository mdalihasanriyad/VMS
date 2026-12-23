import mongoose from 'mongoose';
import { VEHICLE_TYPES, clean, keyOf } from '../utils/masterData.js';
const { Schema, model, models } = mongoose;
const text = { type: String, set: clean, maxlength: 120 };
const ref = (to) => ({ type: Schema.Types.ObjectId, ref: to, default: null });

function define(name, fields, keyFrom) {
  const s = new Schema({ ...fields, key: { type: String, unique: true }, active: { type: Boolean, default: true } }, { timestamps: true });
  s.pre('validate', function () { this.key = keyFrom(this); });
  return models[name] || model(name, s);
}
const named = (name) => define(name, { name: { ...text, required: true } }, (d) => keyOf(d.name));
export const Department = named('Department');
export const Vendor = named('Vendor');
// Two drivers may share a name, so identity is name + contact
export const Driver = define('Driver', { name: { ...text, required: true }, contact: text }, (d) => `${keyOf(d.name)}|${keyOf(d.contact)}`);
export const Vehicle = define('Vehicle', {
  registrationNumber: { ...text, required: true },
  type: { type: String, enum: VEHICLE_TYPES, required: true },
  maintenance: { type: Boolean, default: false },
  department: ref('Department'), driver: ref('Driver'), vendor: ref('Vendor'),
}, (d) => keyOf(d.registrationNumber));
