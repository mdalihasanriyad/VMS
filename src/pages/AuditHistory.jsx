import { useEffect, useState } from 'react';
import api from '../services/api.js';
const actions = ['CREATE', 'UPDATE', 'MANUAL_EDIT', 'CANCEL', 'ARCHIVE', 'IMPORT_CREATE', 'IMPORT_UPDATE', 'IMPORT_FLAG', 'REPORT_EXPORT', 'USER_CREATE', 'USER_UPDATE', 'PASSWORD_CHANGE', 'SETTINGS_UPDATE'];
const changes = (b, a) => [...new Set([...Object.keys(b ?? {}), ...Object.keys(a ?? {})])].filter((k) => !['_id', '__v', 'createdAt', 'updatedAt'].includes(k) && JSON.stringify(b?.[k]) !== JSON.stringify(a?.[k]));
export default function AuditHistory() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    setMessage('Loading…');
    api.get('/audit', { params: { action, page } }).then((r) => { setRows(r.data); setMessage(r.data.length ? '' : 'No entries.'); })
      .catch((e) => { setRows([]); setMessage(e.response?.data?.message || 'Could not load the audit history.'); });
  }, [action, page]);
  return (
    <div className="space-y-3 text-sm">
      <h1 className="text-2xl font-bold">Audit History</h1>
      <select aria-label="Action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="border rounded px-2 py-1 bg-white"><option value="">All actions</option>{actions.map((a) => <option key={a}>{a}</option>)}</select>
      {message && <p>{message}</p>}
      {rows.map((r) => <details key={r._id} className="bg-white border rounded p-3">
        <summary>{new Date(r.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}: {r.user?.name} {r.action} {r.entity} {r.recordId}{r.reason && `, reason: ${r.reason}`}</summary>
        {changes(r.before, r.after).map((k) => <p key={k}>{k}: {JSON.stringify(r.before?.[k]) ?? '(none)'} to {JSON.stringify(r.after?.[k]) ?? '(none)'}</p>)}
      </details>)}
      <div className="flex gap-3"><button disabled={page === 1} onClick={() => setPage(page - 1)} className="underline disabled:opacity-40">Newer</button><button disabled={rows.length < 50} onClick={() => setPage(page + 1)} className="underline disabled:opacity-40">Older</button></div>
    </div>
  );
}
