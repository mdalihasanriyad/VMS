import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { VEHICLE_TYPES, WRITERS } from '../../backend/utils/masterData.js';

const config = {
  vehicles: ['Vehicle Master', [['registrationNumber', 'Registration Number'], ['type', 'Vehicle Type'], ['department', 'Department', 'departments'], ['driver', 'Driver Name', 'drivers'], ['vendor', 'Vendor', 'vendors']]],
  drivers: ['Drivers', [['name', 'Driver Name'], ['contact', 'Driver Contact']]],
  vendors: ['Vendors', [['name', 'Vendor Name']]],
  departments: ['Departments', [['name', 'Department Name']]],
};
const show = (row, f) => (row[f]?.name ?? row[f] ?? '');
const input = 'border rounded px-3 py-2 bg-white';

export default function MasterPage({ kind }) {
  const [title, fields] = config[kind];
  const canEdit = WRITERS.includes(useAuth().user.role);
  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState({});
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('active');
  const [type, setType] = useState('');
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(true);

  const fail = (e) => setMessage(e.response?.data?.message || 'Something went wrong. Try again.');
  async function load() {
    const get = async (k) => (await api.get(`/masters/${k}`)).data;
    setRows(await get(kind));
    const lists = await Promise.all(fields.filter((f) => f[2]).map(async (f) => [f[0], await get(f[2])]));
    setOptions(Object.fromEntries(lists));
  }
  useEffect(() => { load().catch(fail).finally(() => setBusy(false)); }, []);

  const visible = rows.filter((r) => (status === 'all' || r.active === (status === 'active')) && (!type || r.type === type)
    && fields.some(([f]) => String(show(r, f)).toLowerCase().includes(query.toLowerCase())));

  const edit = (r) => { setMessage(''); setForm({ _id: r._id, ...Object.fromEntries(fields.map(([f]) => [f, r[f]?._id ?? r[f] ?? ''])) }); };
  async function send(request) {
    setBusy(true); setMessage('');
    try { await request(); setForm(null); await load(); } catch (e) { fail(e); }
    setBusy(false);
  }
  const submit = (e) => {
    e.preventDefault();
    const { _id, ...body } = form;
    send(() => (_id ? api.patch(`/masters/${kind}/${_id}`, body) : api.post(`/masters/${kind}`, body)));
  };

  async function importFile(e) {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    if (!/\.xlsx?$/i.test(file.name) || file.size > 2e6) return setMessage('Choose an .xlsx or .xls file under 2 MB.');
    send(async () => {
      const book = XLSX.read(await file.arrayBuffer());
      const data = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { defval: '', raw: false }).map((r) => ({ ...r, row: r.__rowNum__ + 1 }));
      if (!confirm(`Import ${data.length} rows from the first sheet?`)) return;
      const { data: res } = await api.post('/vehicles/import', { rows: data }, { timeout: 60000 });
      setMessage([`Added ${res.added}, skipped ${res.skipped.length}, failed ${res.errors.length}.`, ...res.errors, ...res.skipped, ...res.newMasters.map((m) => `Created ${m}`)].join('\n'));
    });
  }
  function exportFile() {
    const data = visible.map((r) => ({ ...Object.fromEntries(fields.map(([f, label]) => [label === 'Vendor Name' ? label : label, show(r, f)])), ...(kind === 'vehicles' && { 'Driver Contact': r.driver?.contact ?? '' }), Status: r.active ? 'Active' : 'Inactive' }));
    const sheet = XLSX.utils.json_to_sheet(data);
    sheet['!cols'] = Object.keys(data[0]).map(() => ({ wch: 24 }));
    sheet['!autofilter'] = { ref: sheet['!ref'] };
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, title);
    XLSX.writeFile(book, `${kind}.xlsx`);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        <input aria-label="Search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className={input} />
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={input}><option value="active">Active</option><option value="inactive">Inactive</option><option value="all">All</option></select>
        {kind === 'vehicles' && <select aria-label="Vehicle type" value={type} onChange={(e) => setType(e.target.value)} className={input}><option value="">All types</option>{VEHICLE_TYPES.map((t) => <option key={t}>{t}</option>)}</select>}
        <button onClick={exportFile} disabled={!visible.length} className={`${input} disabled:opacity-50`}>Export Excel</button>
        {canEdit && kind === 'vehicles' && <label className={`${input} cursor-pointer`}>Import Excel<input type="file" accept=".xlsx,.xls" onChange={importFile} disabled={busy} className="sr-only" /></label>}
        {canEdit && <button onClick={() => edit({})} className="rounded px-3 py-2 bg-brand text-white">Add new</button>}
      </div>
      {message && <p role="alert" className="whitespace-pre-line max-h-40 overflow-auto bg-white border-l-4 border-brand p-3 text-sm">{message}</p>}
      {form && (
        <form onSubmit={submit} className="bg-white border rounded-lg p-4 grid gap-3 sm:grid-cols-3 text-sm">
          {fields.map(([f, label, source]) => {
            const props = { value: form[f], required: ['registrationNumber', 'type', 'name'].includes(f), onChange: (e) => setForm({ ...form, [f]: e.target.value }), className: `${input} w-full` };
            const list = f === 'type' ? VEHICLE_TYPES.map((t) => [t, t]) : source && (options[f] ?? []).filter((o) => o.active || o._id === form[f]).map((o) => [o._id, o.contact ? `${o.name} (${o.contact})` : o.name]);
            return <label key={f}>{label}{list ? <select {...props}><option value="">Select</option>{list.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select> : <input {...props} maxLength={120} />}</label>;
          })}
          <div className="sm:col-span-3 flex gap-2"><button disabled={busy} className="rounded px-4 py-2 bg-brand text-white">Save</button><button type="button" onClick={() => setForm(null)} className={input}>Cancel</button></div>
        </form>
      )}
      <div className="overflow-x-auto bg-white border rounded-lg">
        <table className="w-full text-sm text-left">
          <thead className="border-b"><tr>{fields.map(([f, label]) => <th key={f} className="p-3">{label}</th>)}<th className="p-3">Status</th>{canEdit && <th className="p-3">Actions</th>}</tr></thead>
          <tbody>
            {visible.map((r) => <tr key={r._id} className="border-b">{fields.map(([f]) => <td key={f} className="p-3">{show(r, f)}</td>)}<td className="p-3">{r.active ? 'Active' : 'Inactive'}</td>
              {canEdit && <td className="p-3 space-x-3 whitespace-nowrap"><button onClick={() => edit(r)} className="underline">Edit</button><button disabled={busy} onClick={() => send(() => api.patch(`/masters/${kind}/${r._id}`, { active: !r.active }))} className="underline text-brand">{r.active ? 'Deactivate' : 'Activate'}</button></td>}</tr>)}
          </tbody>
        </table>
        {!visible.length && <p className="p-4 text-sm">{busy ? 'Loading…' : 'No records match. Change the filters or add a record.'}</p>}
      </div>
    </div>
  );
}
