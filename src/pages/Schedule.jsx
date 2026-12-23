import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { WRITERS } from '../../backend/utils/masterData.js';
import { onLeave } from '../../backend/utils/slots.js';

const time = (i) => `${String(Math.floor((420 + i * 30) / 60) % 24).padStart(2, '0')}:${i % 2 ? '30' : '00'}`;
// The operating day runs from 07:00 in Dhaka (UTC+6)
const now = () => { const d = new Date(Date.now() - 36e5); return { date: d.toISOString().slice(0, 10), slot: d.getUTCHours() * 2 + (d.getUTCMinutes() >= 30) }; };
const box = 'border rounded px-2 py-1 bg-white';
const colour = { Booked: 'bg-blue-600 text-white', Pending: 'bg-yellow-300', Available: 'bg-green-100', Unavailable: 'bg-red-500 text-white' };

function stateAt(v, slot) {
  if (v.maintenance) return { status: 'Maintenance' };
  const away = v.entries.find((e) => onLeave(e.status));
  if (away) return { status: /leave/i.test(away.status) ? 'Leave' : 'Absence', entry: away };
  const here = v.entries.filter((e) => e.slots.includes(slot));
  const entry = here.find((e) => e.booking === 'Confirmed') ?? here[0];
  return { status: !entry ? 'Available' : entry.booking === 'Pending' || !entry.booking ? 'Pending' : 'Booked', entry };
}
const tone = (s) => colour[s] ?? colour.Unavailable;

export default function Schedule({ timeline }) {
  const canEdit = WRITERS.includes(useAuth().user.role);
  const [date, setDate] = useState(() => now().date);
  const [slot, setSlot] = useState(() => now().slot);
  const [filters, setFilters] = useState({ number: '', type: '', department: '', vendor: '' });
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const load = () => date && api.get('/schedule', { params: { date } }).then((r) => { setRows(r.data); setMessage(r.data.length ? '' : 'No vehicles yet.'); }).catch((e) => setMessage(e.response?.data?.message || 'Could not load the schedule.'));
  useEffect(() => { setRows([]); setMessage('Loading…'); load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [date]);

  const visible = rows.filter((v) => Object.entries(filters).every(([k, q]) => !q || (k === 'number' ? v.number.toLowerCase().includes(q.toLowerCase()) : v[k] === q || (k === 'department' && v.entries.some((e) => e.department === q)))));
  const count = (s) => visible.filter((v) => stateAt(v, slot).status === s).length;
  const maintain = (v) => api.patch(`/masters/vehicles/${v.id}`, { maintenance: !v.maintenance }).then(load).catch(() => setMessage('Could not update the vehicle.'));
  const link = (e) => `/daily?date=${e.date}&open=${e.id}`;

  function cells(v) {
    const out = [];
    for (let i = 0; i < 49; ) {
      const s = stateAt(v, i);
      let n = 1;
      while (i + n < 49) { const next = stateAt(v, i + n); if (next.status !== s.status || next.entry?.id !== s.entry?.id) break; n++; }
      const label = s.entry ? s.entry.employee || s.status : '';
      const kind = ['Booked', 'Pending', 'Available'].includes(s.status) ? s.status : 'Unavailable';
      out.push(<td key={i} colSpan={n} title={`${time(i)} to ${time(i + n)} ${s.status} ${label}`} className={`border border-white px-1 truncate max-w-0 ${colour[kind]}`}>{s.entry ? <Link to={link(s.entry)}>{label}</Link> : s.status === 'Maintenance' ? 'Maintenance' : ''}</td>);
      i += n;
    }
    return out;
  }

  return (
    <div className="space-y-3 text-sm">
      <h1 className="text-2xl font-bold">{timeline ? 'Schedule Timeline' : 'Vehicle Availability'}</h1>
      <div className="flex flex-wrap gap-2">
        <input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} className={box} />
        {!timeline && <select aria-label="Time" value={slot} onChange={(e) => setSlot(+e.target.value)} className={box}>{Array.from({ length: 49 }, (_, i) => <option key={i} value={i}>{time(i)}{i >= 34 ? ' (next day)' : ''}</option>)}</select>}
        <input placeholder="Vehicle number" value={filters.number} onChange={(e) => setFilters({ ...filters, number: e.target.value })} className={box} />
        {['type', 'department', 'vendor'].map((k) => <select key={k} aria-label={k} value={filters[k]} onChange={(e) => setFilters({ ...filters, [k]: e.target.value })} className={box}><option value="">All {k}s</option>{[...new Set(rows.map((v) => v[k]).filter(Boolean))].sort().map((o) => <option key={o}>{o}</option>)}</select>)}
      </div>
      {message && <p>{message}</p>}
      {timeline ? (
        <div className="overflow-x-auto bg-white border rounded">
          <table className="table-fixed text-xs" style={{ width: 160 + 49 * 48 }}>
            <thead><tr><th className="w-40 sticky left-0 bg-white">Vehicle</th>{Array.from({ length: 49 }, (_, i) => <th key={i} className="w-12">{time(i)}</th>)}</tr></thead>
            <tbody>{visible.map((v) => <tr key={v.key} className="h-8"><th className="sticky left-0 bg-white text-left px-2">{v.number}</th>{cells(v)}</tr>)}</tbody>
          </table>
        </div>
      ) : <>
        <div className="flex flex-wrap gap-2">{[['Total', visible.length], ...['Available', 'Booked', 'Pending', 'Maintenance', 'Leave', 'Absence'].map((s) => [s, count(s)])].map(([k, n]) => <div key={k} className={box}>{k}: <b>{n}</b></div>)}</div>
        <div className="overflow-x-auto bg-white border rounded">
          <table className="w-full text-left">
            <thead className="border-b"><tr>{['Registration', 'Type', 'Driver', 'Contact', 'Vendor', 'Current booking', 'Status'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
            <tbody>{visible.map((v) => { const s = stateAt(v, slot); return <tr key={v.key} className="border-b">
              {[v.number, v.type, v.driver, v.contact, v.vendor].map((x, i) => <td key={i} className="p-2">{x}</td>)}
              <td className="p-2">{s.entry && <Link to={link(s.entry)} className="underline">{s.entry.employee || 'Open'}</Link>}</td>
              <td className="p-2"><span className={`rounded px-2 py-1 ${tone(s.status)}`}>{s.status}</span>{canEdit && v.id && <button onClick={() => maintain(v)} className="underline ml-2">{v.maintenance ? 'End maintenance' : 'Set maintenance'}</button>}</td>
            </tr>; })}</tbody>
          </table>
        </div>
      </>}
    </div>
  );
}
