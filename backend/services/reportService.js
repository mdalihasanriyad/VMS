import { keyOf } from '../utils/masterData.js';
import { onLeave } from '../utils/slots.js';

export function buildReport(entries, vehicles, days) {
  const cancelled = entries.filter((e) => e.data.bookingStatus === 'Cancelled');
  const away = entries.filter((e) => onLeave(e.data.status));
  const bookings = entries.filter((e) => e.data.bookingStatus !== 'Cancelled' && !onLeave(e.data.status) && e.data.slots?.length);
  // Slot 48 is the next day's 07:00, so it is not counted twice
  const hours = (list) => list.reduce((n, e) => n + e.data.slots.filter((s) => s < 48).length / 2, 0);
  const group = (field) => {
    const map = new Map();
    for (const e of bookings) {
      const key = keyOf(e.data[field]);
      if (!map.has(key)) map.set(key, { name: e.data[field] || 'Not set', list: [] });
      map.get(key).list.push(e);
    }
    return [...map.values()].map(({ name, list }) => [name, list.length, new Set(list.map((e) => keyOf(e.data.vehicle))).size, hours(list)]);
  };
  const used = new Set(bookings.map((e) => keyOf(e.data.vehicle)));
  return {
    totals: [
      ['Total vehicles', vehicles.length], ['Total bookings', bookings.length], ['Booked vehicles', used.size],
      ['Vehicles with no booking', vehicles.filter((v) => !used.has(v.key)).length], ['Booked hours', hours(bookings)],
      ['Cancelled bookings', cancelled.length], ['Leave and absence records', away.length], ['Vehicles under maintenance now', vehicles.filter((v) => v.maintenance).length],
    ],
    // Utilisation = booked hours out of 24 hours for every day in the range
    vehicle: group('vehicle').map((r) => [r[0], r[1], r[3], Math.round((r[3] / (days * 24)) * 1000) / 1000]),
    department: group('department'), vendor: group('vendor'), driver: group('driver'), bookings, cancelled, away,
  };
}
