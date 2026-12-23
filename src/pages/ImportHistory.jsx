import { useEffect, useState } from 'react';
import api from '../services/api.js';
export default function ImportHistory() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/imports').then((r) => setRows(r.data)).catch((e) => setError(e.response?.data?.message || 'Could not load history.')); }, []);
  if (error) return <p role="alert" className="text-brand">{error}</p>;
  if (!rows) return <p>Loading…</p>;
  const heads = ['File', 'Uploaded', 'By', 'Dates', 'Total', 'New', 'Updated', 'Skipped', 'Failed'];
  return (
    <div className="overflow-x-auto">
      <h1 className="text-2xl font-bold mb-4">Import History</h1>
      <table className="w-full bg-white text-sm text-left">
        <thead><tr>{heads.map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r._id} className="border-t">{[r.fileName, new Date(r.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }), r.user?.name, r.dates.length > 1 ? `${r.dates[0]} to ${r.dates.at(-1)}` : r.dates[0], r.total, r.added, r.updated, r.skipped, r.failed].map((v, i) => <td key={i} className="p-2">{v}</td>)}</tr>)}</tbody>
      </table>
      {!rows.length && <p className="p-3">No imports yet.</p>}
    </div>
  );
}
