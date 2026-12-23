import { keyOf } from './masterData.js';
export const onLeave = (status) => /leave|absen/i.test(status ?? '');
// Half hours counted across days, so slot 48 of one sheet equals slot 0 of the next
export const slotKeys = (date, data) => {
  const base = (Date.parse(`${date}T00:00:00Z`) / 1800000) + 14;
  return (data.slots ?? []).map((s) => ({ vehicleKey: keyOf(data.vehicle), at: base + s }));
};
