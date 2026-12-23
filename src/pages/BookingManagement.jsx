import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { WRITERS } from '../../backend/utils/masterData.js';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
const box = 'border rounded px-2 py-1 bg-white';

export default function BookingManagement() {
  const { role } = useAuth().user;
  const canEdit = WRITERS.includes(role) || role === 'BOOKING_OPERATOR';
  const [range, setRange] = useState(() => ({ from: today(), to: today() }));
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const fail = (e) => setMessage(e.response?.data?.message || 'Something went wrong. Try again.');
  const load = () => api.get('/bookings', { params: range }).then((r) => setRows(r.data)).catch((e) => { setRows([]); fail(e); });
  useEffect(() => { setMessage(''); load(); }, [range]);
  async function change(r, bookingStatus) {
    const reason = prompt(`Reason for marking this ${bookingStatus}?`);
    if (!reason?.trim()) return;
    setMessage('');
    try { await api.patch(`/distribution/${r._id}`, { data: { ...r.data, bookingStatus }, reason, version: r.version }); await load(); } catch (e) { fail(e); }
  }
  return (
    <div className="space-y-3 text-sm">
      <h1 className="text-2xl font-bold">Booking Management</h1>
      <div className="flex flex-wrap gap-2 items-center">
        {['from', 'to'].map((k) => <label key={k} className="capitalize">{k} <input type="date" value={range[k]} onChange={(e) => setRange({ ...range, [k]: e.target.value })} className={box} /></label>)}
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={box}><option value="">All statuses</option>{['Pending', 'Confirmed', 'Cancelled', 'Completed'].map((s) => <option key={s}>{s}</option>)}</select>
        {canEdit && <Link to={`/daily?date=${range.from}`} className="rounded px-3 py-1 bg-brand text-white">Add booking</Link>}
      </div>
      {message && <p role="alert" className="bg-white border-l-4 border-brand p-3">{message}</p>}
      <div className="overflow-x-auto bg-white border rounded">
        <table className="w-full text-left">
          <thead className="border-b"><tr>{['Date', 'Vehicle', 'Employee', 'Department', 'Status', 'Actions'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{rows.filter((r) => !status || r.data.bookingStatus === status).map((r) => <tr key={r._id} className="border-b">
            {[r.date, r.data.vehicle, r.data.employee, r.data.department, r.data.bookingStatus].map((x, i) => <td key={i} className="p-2">{x}</td>)}
            <td className="p-2 space-x-2 whitespace-nowrap">{canEdit && <>
              <Link to={`/daily?date=${r.date}&open=${r._id}`} className="underline">Edit</Link>
              {r.data.bookingStatus !== 'Confirmed' && <button onClick={() => change(r, 'Confirmed')} className="underline">Confirm</button>}
              {r.data.bookingStatus !== 'Cancelled' && <button onClick={() => change(r, 'Cancelled')} className="underline text-brand">Cancel booking</button>}
            </>}</td>
          </tr>)}</tbody>
        </table>
        {!rows.length && <p className="p-3">No bookings in this range.</p>}
      </div>
    </div>
  );
}
