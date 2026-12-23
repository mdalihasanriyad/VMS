import { useEffect, useState } from 'react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
const fields = ['date', 'department', 'vehicle', 'type', 'driver', 'contact', 'vendor', 'status', 'employee'];
const box = 'border rounded px-2 py-1 bg-white w-full';
export default function Settings() {
  const admin = ['SUPER_ADMIN', 'ADMIN'].includes(useAuth().user.role);
  const [headers, setHeaders] = useState(null);
  const [message, setMessage] = useState('');
  const fail = (e) => setMessage(e.response?.data?.message || 'Could not save. Try again.');
  useEffect(() => { if (admin) api.get('/settings/headers').then((r) => setHeaders(Object.fromEntries(fields.map((f) => [f, (r.data[f] ?? []).join(', ')])))).catch(fail); }, []);
  async function password(e) {
    e.preventDefault();
    try { await api.post('/auth/password', Object.fromEntries(new FormData(e.target))); window.location.assign('/login'); } catch (err) { fail(err); }
  }
  async function saveHeaders(e) {
    e.preventDefault();
    try { await api.put('/settings/headers', Object.fromEntries(fields.map((f) => [f, headers[f].split(',')]))); setMessage('Header names saved.'); } catch (err) { fail(err); }
  }
  return (
    <div className="space-y-4 text-sm max-w-xl">
      <h1 className="text-2xl font-bold">Settings</h1>
      {message && <p role="alert">{message}</p>}
      <form onSubmit={password} className="bg-white border rounded p-4 space-y-2">
        <h2 className="font-semibold">Change password</h2>
        <label className="block">Current password<input name="current" type="password" required className={box} /></label>
        <label className="block">New password (12 or more characters)<input name="next" type="password" minLength={12} required className={box} /></label>
        <button className="rounded px-3 py-1 bg-brand text-white">Change password</button>
      </form>
      {headers && <form onSubmit={saveHeaders} className="bg-white border rounded p-4 space-y-2">
        <h2 className="font-semibold">Extra Excel header names</h2>
        <p>Add the headings your sheet uses, separated by commas.</p>
        {fields.map((f) => <label key={f} className="block capitalize">{f}<input value={headers[f]} onChange={(e) => setHeaders({ ...headers, [f]: e.target.value })} className={box} /></label>)}
        <button className="rounded px-3 py-1 bg-brand text-white">Save header names</button>
      </form>}
    </div>
  );
}
