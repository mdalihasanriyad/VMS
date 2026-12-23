import { useEffect, useState } from 'react';
import api from '../services/api.js';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { WRITERS } from '../../backend/utils/masterData.js';

const fields = [['vehicle', 'Vehicle Number'], ['type', 'Vehicle Type'], ['department', 'Department'], ['driver', 'Driver Name'], ['contact', 'Driver Contact'], ['vendor', 'Vendor'], ['employee', 'Employee'], ['status', 'Tour / Leave Status'], ['remarks', 'Remarks']];
const statuses = ['Pending', 'Confirmed', 'Cancelled', 'Completed'];
const time = (i) => `${String(Math.floor((420 + i * 30) / 60) % 24).padStart(2, '0')}:${i % 2 ? '30' : '00'}${i >= 34 ? ' (+1)' : ''}`;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
const box = 'border rounded px-2 py-1 bg-white';

export default function DailyDistribution() {
  const { role } = useAuth().user;
  const canArchive = WRITERS.includes(role);
  const canEdit = canArchive || role === 'BOOKING_OPERATOR';
  const [params, setParams] = useSearchParams();
  const [date, setDate] = useState(() => params.get('date') || today());
  const [rows, setRows] = useState(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [edit, setEdit] = useState(null); // { id, version, data, reason, modal, needsReview }
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [lists, setLists] = useState({});
  const fail = (e) => setMessage(e.response?.data?.message || 'Something went wrong. Try again.');
  const load = () => api.get('/distribution', { params: { date } }).then((r) => setRows(r.data)).catch(fail);
  useEffect(() => { setRows(null); setEdit(null); setMessage(''); if (date) load(); }, [date]);
  useEffect(() => {
    const kinds = { vehicle: 'vehicles', driver: 'drivers', vendor: 'vendors', department: 'departments' };
    Promise.all(Object.entries(kinds).map(async ([f, k]) => [f, (await api.get(`/masters/${k}`)).data.filter((x) => x.active)])).then((x) => setLists(Object.fromEntries(x))).catch(fail);
  }, []);

  const open = (row, modal) => setEdit({ id: row?._id, version: row?.version, needsReview: row?.needsReview, modal, reason: '', reviewed: false, data: { slots: [], bookingStatus: 'Pending', ...row?.data } });
  useEffect(() => {
    const row = canEdit && rows?.find((r) => r._id === params.get('open'));
    if (row) { open(row, true); setParams({ date }, { replace: true }); }
  }, [rows]);
  const set = (f, v) => setEdit((e) => {
    const data = { ...e.data, [f]: v };
    if (f === 'driver') data.contact = lists.driver?.find((d) => d.name === v)?.contact ?? data.contact;
    if (f === 'vehicle') { const m = lists.vehicle?.find((x) => x.registrationNumber === v); if (m) Object.assign(data, { type: m.type, department: m.department?.name ?? '', vendor: m.vendor?.name ?? '', driver: m.driver?.name ?? '', contact: m.driver?.contact ?? '' }); }
    return { ...e, data };
  });
  const range = (start, end) => set('slots', Array.from({ length: Math.max(end - start, 1) }, (_, i) => start + i).filter((s) => s <= 48));
  async function send(request) {
    setBusy(true); setMessage('');
    try { await request(); setEdit(null); await load(); } catch (e) { fail(e); }
    setBusy(false);
  }
  const save = () => {
    const body = { date, data: edit.data, reason: edit.reason, version: edit.version, reviewed: edit.reviewed };
    send(() => (edit.id ? api.patch(`/distribution/${edit.id}`, body) : api.post('/distribution', body)));
  };
  const archive = (r) => {
    const reason = prompt('Reason for archiving this record?');
    if (reason?.trim()) send(() => api.delete(`/distribution/${r._id}`, { data: { reason, version: r.version } }));
  };

  const input = (f) => {
    const options = lists[f]?.map((x) => x.name ?? x.registrationNumber);
    return <><input aria-label={f} list={options && `list-${f}`} value={edit.data[f] ?? ''} onChange={(e) => set(f, e.target.value)} className={`${box} w-full min-w-24`} />{options && <datalist id={`list-${f}`}>{options.map((o, i) => <option key={i} value={o} />)}</datalist>}</>;
  };
  const statusSelect = <select aria-label="Booking status" value={edit?.data.bookingStatus} onChange={(e) => set('bookingStatus', e.target.value)} className={box}>{statuses.map((s) => <option key={s}>{s}</option>)}</select>;
  const actions = edit && <div className="flex flex-wrap gap-2 items-center">
    {edit.id && <input placeholder="Reason for change" value={edit.reason} onChange={(e) => setEdit({ ...edit, reason: e.target.value })} className={box} />}
    <button onClick={save} disabled={busy || (edit.id && !edit.reason.trim())} className="rounded px-3 py-1 bg-brand text-white disabled:opacity-50">Save</button>
    <button onClick={() => setEdit(null)} className={box}>Cancel</button>
  </div>;

  const visible = (rows ?? []).filter((r) => (!status || r.data.bookingStatus === status || (status === 'review' && r.needsReview)) && Object.values(r.data).join(' ').toLowerCase().includes(query.toLowerCase()));
  const columns = ['vehicle', 'department', 'driver', 'employee', 'status'];
  const slots = edit?.data.slots ?? [];

  return (
    <div className="space-y-3 text-sm">
      <h1 className="text-2xl font-bold">Daily Distribution</h1>
      <div className="flex flex-wrap gap-2">
        <input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} className={box} />
        <input placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className={box} />
        <select aria-label="Filter status" value={status} onChange={(e) => setStatus(e.target.value)} className={box}><option value="">All statuses</option>{statuses.map((s) => <option key={s}>{s}</option>)}<option value="review">Needs review</option></select>
        {canEdit && <button onClick={() => open(null, true)} className="rounded px-3 py-1 bg-brand text-white">Add record</button>}
      </div>
      {message && <p role="alert" className="bg-white border-l-4 border-brand p-3">{message}</p>}
      <div className="overflow-x-auto bg-white border rounded">
        <table className="w-full text-left">
          <thead className="border-b"><tr>{[...columns.map((c) => fields.find((f) => f[0] === c)[1]), 'Time', 'Booking', 'Actions'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{visible.map((r) => {
            const inline = edit && !edit.modal && edit.id === r._id;
            const s = r.data.slots ?? [];
            return <tr key={r._id} className={`border-b ${r.needsReview ? 'bg-yellow-50' : ''}`}>
              {columns.map((c) => <td key={c} className="p-2">{inline ? input(c) : r.data[c]}</td>)}
              <td className="p-2">{s.length ? `${time(s[0])} to ${time(s.at(-1) + 1)}` : ''}</td>
              <td className="p-2">{inline ? statusSelect : r.data.bookingStatus ?? 'Not set'}{r.overridden.length > 0 && <span className="block text-xs">Edited by hand</span>}{r.needsReview && <span className="block text-xs">Needs review</span>}</td>
              <td className="p-2">{inline ? actions : canEdit && <span className="space-x-2 whitespace-nowrap"><button onClick={() => open(r, false)} className="underline">Quick edit</button><button onClick={() => open(r, true)} className="underline">Edit</button>{canArchive && <button onClick={() => archive(r)} className="underline text-brand">Archive</button>}</span>}</td>
            </tr>;
          })}</tbody>
        </table>
        {!visible.length && <p className="p-3">{rows ? 'No records for this view. Import a file or add a record.' : 'Loading…'}</p>}
      </div>
      {edit?.modal && <div role="dialog" aria-modal="true" className="fixed inset-0 bg-black/50 grid place-items-center p-4">
        <div className="bg-white rounded-lg p-4 w-full max-w-3xl max-h-full overflow-auto space-y-3">
          <h2 className="font-bold text-lg">{edit.id ? 'Edit record' : 'Add record'} for {date}</h2>
          <div className="grid sm:grid-cols-3 gap-2">{fields.map(([f, label]) => <label key={f}>{label}{input(f)}</label>)}<label className="block">Booking status<br />{statusSelect}</label></div>
          <div className="flex gap-3">
            <label>Pickup <select value={slots[0] ?? ''} onChange={(e) => range(+e.target.value, (slots.at(-1) ?? -1) + 1)} className={box}><option value="" disabled>None</option>{Array.from({ length: 49 }, (_, i) => <option key={i} value={i}>{time(i)}</option>)}</select></label>
            <label>Drop <select value={slots.length ? slots.at(-1) + 1 : ''} onChange={(e) => range(slots[0] ?? 0, +e.target.value)} className={box}><option value="" disabled>None</option>{Array.from({ length: 49 }, (_, i) => <option key={i} value={i + 1}>{time(i + 1)}</option>)}</select></label>
          </div>
          <div className="flex flex-wrap gap-1" aria-label="Time slots">{Array.from({ length: 49 }, (_, i) => <button key={i} aria-pressed={slots.includes(i)} onClick={() => set('slots', slots.includes(i) ? slots.filter((x) => x !== i) : [...slots, i].sort((a, b) => a - b))} className={`border rounded px-1 text-xs ${slots.includes(i) ? 'bg-blue-600 text-white' : ''}`}>{time(i)}</button>)}</div>
          {edit.needsReview && <label className="block"><input type="checkbox" checked={edit.reviewed} onChange={(e) => setEdit({ ...edit, reviewed: e.target.checked })} /> Mark as reviewed</label>}
          {message && <p role="alert" className="text-brand">{message}</p>}
          {actions}
        </div>
      </div>}
    </div>
  );
}
