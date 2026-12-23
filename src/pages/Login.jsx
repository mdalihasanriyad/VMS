import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
export default function Login() {
  const { login } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await login(Object.fromEntries(new FormData(e.target))); }
    catch (err) { setError(err.response?.data?.message || 'Cannot reach the server.'); setBusy(false); }
  }
  const input = 'w-full border rounded px-3 py-2';
  return (
    <div className="min-h-screen grid place-items-center bg-navy p-4">
      <form onSubmit={submit} className="bg-white rounded-lg border-t-4 border-brand p-8 w-full max-w-sm space-y-4">
        <h1 className="text-xl font-bold text-navy">Vehicle Distribution</h1>
        <label className="block text-sm">Email<input name="email" type="email" required className={input} /></label>
        <label className="block text-sm">Password<input name="password" type="password" required className={input} /></label>
        {error && <p role="alert" className="text-brand text-sm">{error}</p>}
        <button disabled={busy} className="w-full bg-brand text-white rounded py-2 disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
