import { useEffect, useState } from 'react';
import api from '../services/api.js';
import { ROLES } from '../../backend/utils/roles.js';
const blank = { name: '', email: '', role: 'VIEWER', active: true, password: '' };
const box = 'border rounded px-2 py-1 bg-white';
export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState('');
  const fail = (e) => setMessage(e.response?.data?.message || 'Something went wrong. Try again.');
  const load = () => api.get('/users').then((r) => setUsers(r.data)).catch(fail);
  useEffect(() => { load(); }, []);
  async function save(e) {
    e.preventDefault(); setMessage('');
    try { await (form._id ? api.patch(`/users/${form._id}`, form) : api.post('/users', form)); setForm(null); await load(); } catch (err) { fail(err); }
  }
  const field = (k, label, type) => <label>{label}<input type={type} value={form[k]} required={k !== 'password' || !form._id} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={`${box} w-full`} /></label>;
  return (
    <div className="space-y-3 text-sm">
      <h1 className="text-2xl font-bold">User Management</h1>
      <button onClick={() => setForm(blank)} className="rounded px-3 py-1 bg-brand text-white">Add user</button>
      {message && <p role="alert" className="text-brand">{message}</p>}
      {form && <form onSubmit={save} className="bg-white border rounded p-4 grid sm:grid-cols-3 gap-2">
        {field('name', 'Name', 'text')}{field('email', 'Email', 'email')}{field('password', form._id ? 'New password (optional)' : 'Password', 'password')}
        <label>Role<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={`${box} w-full`}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active</label>
        <div className="space-x-2"><button className="rounded px-3 py-1 bg-brand text-white">Save</button><button type="button" onClick={() => setForm(null)} className={box}>Cancel</button></div>
      </form>}
      <table className="w-full bg-white text-left"><tbody>{users.map((u) => <tr key={u._id} className="border-b">
        {[u.name, u.email, u.role, u.active ? 'Active' : 'Inactive'].map((x, i) => <td key={i} className="p-2">{x}</td>)}
        <td className="p-2"><button onClick={() => { setMessage(''); setForm({ ...u, password: '' }); }} className="underline">Edit</button></td></tr>)}</tbody></table>
    </div>
  );
}
