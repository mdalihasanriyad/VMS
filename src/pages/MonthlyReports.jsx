import { useEffect, useState } from 'react';
import api from '../services/api.js';
import { VEHICLE_TYPES } from '../../backend/utils/masterData.js';

const monthRange = (month) => { const [y, m] = month.split('-').map(Number); return { from: `${month}-01`, to: `${month}-${new Date(Date.UTC(y, m, 0)).getUTCDate()}` }; };
const current = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date()).slice(0, 7);
const box = 'border rounded px-2 py-1 bg-white';

export default function MonthlyReports() {
  const [filters, setFilters] = useState(() => ({ ...monthRange(current()), department: '', vendor: '', type: '' }));
  const [lists, setLists] = useState({ department: [], vendor: [] });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  useEffect(() => {
    Promise.all(['departments', 'vendors'].map((k) => api.get(`/masters/${k}`))).then(([d, v]) => setLists({ department: d.data, vendor: v.data })).catch(() => setMessage('Could not load the filters.'));
  }, []);
  async function download(format) {
    setBusy(true); setMessage('');
    try {
      const { data } = await api.post('/reports', filters, { timeout: 60000 });
      if (!data.entries.length) setMessage('No records match these filters.');
      else await (await import('../utils/excelExport.js')).downloadReport(data, format, `${filters.from}_to_${filters.to}`);
    } catch (e) { setMessage(e.response?.data?.message || 'Could not create the report. Try again.'); }
    setBusy(false);
  }
  return (
    <div className="space-y-4 text-sm">
      <h1 className="text-2xl font-bold">Monthly Reports</h1>
      <div className="bg-white border rounded-lg p-4 grid gap-3 sm:grid-cols-3">
        <label>Month and year<input type="month" value={filters.from.slice(0, 7)} onChange={(e) => e.target.value && set(monthRange(e.target.value))} className={`${box} w-full`} /></label>
        {[['from', 'Start date'], ['to', 'End date']].map(([k, label]) => <label key={k}>{label}<input type="date" value={filters[k]} onChange={(e) => set({ [k]: e.target.value })} className={`${box} w-full`} /></label>)}
        {[['department', 'Department', lists.department.map((x) => x.name)], ['vendor', 'Vendor', lists.vendor.map((x) => x.name)], ['type', 'Vehicle Type', VEHICLE_TYPES]].map(([k, label, options]) => <label key={k}>{label}<select value={filters[k]} onChange={(e) => set({ [k]: e.target.value })} className={`${box} w-full`}><option value="">All</option>{options.map((o) => <option key={o}>{o}</option>)}</select></label>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => download('full')} className="rounded px-4 py-2 bg-brand text-white disabled:opacity-50">Download full report</button>
        <button disabled={busy} onClick={() => download('original')} className={box}>Download distribution sheet only</button>
      </div>
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
