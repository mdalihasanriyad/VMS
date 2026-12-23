import { useState } from 'react';
import * as XLSX from 'xlsx';
import api from '../services/api.js';
import { parseSheets } from '../../backend/utils/excelParser.js';

async function readSheets(file) {
  const book = XLSX.read(await file.arrayBuffer());
  return book.SheetNames.map((name) => {
    const sheet = book.Sheets[name];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '', blankrows: true, range: sheet['!ref'] ? { s: { r: 0, c: 0 }, e: XLSX.utils.decode_range(sheet['!ref']).e } : undefined });
    for (const { s, e } of sheet['!merges'] ?? []) for (let r = s.r; r <= e.r; r++) for (let c = s.c; c <= e.c; c++) if (rows[r]) rows[r][c] = rows[s.r][s.c];
    return { name, rows };
  });
}
const time = (i) => `${String(Math.floor((420 + i * 30) / 60) % 24).padStart(2, '0')}:${i % 2 ? '30' : '00'}`;
const text = (f, v) => (f === 'slots' ? (v ?? []).map(time).join(', ') : v) || '(empty)';
const button = 'border rounded px-3 py-2 bg-white';

export default function ExcelImport() {
  const [mode, setMode] = useState('daily');
  const [payload, setPayload] = useState(null);
  const [plan, setPlan] = useState(null);
  const [choice, setChoice] = useState({});
  const [filter, setFilter] = useState('all');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const fail = (e) => setMessage(e.response?.data?.message || 'Could not process the file. Try again.');

  async function load(file) {
    if (!file || busy) return;
    setPlan(null); setChoice({}); setMessage('');
    if (!/\.xlsx?$/i.test(file.name) || file.size > 10e6) return setMessage('Choose an .xlsx or .xls file under 10 MB.');
    setBusy(true);
    try {
      const body = { ...parseSheets(await readSheets(file), (await api.get('/settings/headers')).data), mode, fileName: file.name };
      if (!body.records.length) setMessage(['No data rows found.', ...body.issues.map((i) => i.text)].join('\n'));
      else { const { data } = await api.post('/imports/preview', body, { timeout: 60000 }); setPayload(body); setPlan(data); }
    } catch (e) { fail(e); }
    setBusy(false);
  }
  async function confirmImport() {
    setBusy(true); setMessage('');
    try {
      const { data: s } = await api.post('/imports/commit', { ...payload, token: plan.token, resolutions: choice }, { timeout: 120000 });
      setMessage(`Imported: ${s.added} new, ${s.updated} updated, ${s.skipped} unchanged, ${s.flagged} flagged, ${s.failed} failed.`); setPlan(null);
    } catch (e) { fail(e); }
    setBusy(false);
  }
  const items = plan?.items ?? [];
  const issues = plan ? [...payload.issues, ...plan.issues] : [];
  const unresolved = items.filter((i) => i.status === 'conflict' && !choice[i.index]).length;
  const counts = plan && [['Total rows', payload.records.length], ...['new', 'updated', 'unchanged', 'conflict'].map((s) => [s, items.filter((i) => i.status === s).length]), ['Removed, to review', plan.removed.length], ['Errors', issues.filter((i) => i.level === 'error').length], ['Warnings', issues.filter((i) => i.level === 'warning').length]];

  return (
    <div className="space-y-4 text-sm">
      <h1 className="text-2xl font-bold">Excel Import</h1>
      <div className="flex gap-4">{['daily', 'monthly'].map((m) => <label key={m} className="capitalize"><input type="radio" checked={mode === m} disabled={busy} onChange={() => { setMode(m); setPlan(null); }} /> {m} Excel</label>)}</div>
      <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); load(e.dataTransfer.files[0]); }} className="block border-2 border-dashed border-brand rounded-lg bg-white p-8 text-center cursor-pointer">
        {busy ? 'Working…' : 'Drop an Excel file here, or click to choose'}
        <input type="file" accept=".xlsx,.xls" className="sr-only" onChange={(e) => { load(e.target.files[0]); e.target.value = ''; }} />
      </label>
      {message && <p role="alert" className="whitespace-pre-line bg-white border-l-4 border-brand p-3">{message}</p>}
      {plan && <>
        <div className="flex flex-wrap gap-2">{counts.map(([k, v]) => <div key={k} className={`${button} capitalize`}>{k}: <b>{v}</b></div>)}</div>
        {issues.length > 0 && <ul className="max-h-40 overflow-auto bg-white border rounded p-3">{issues.map((i, n) => <li key={n} className={i.level === 'error' ? 'text-brand' : ''}>{i.level}: {i.text}</li>)}</ul>}
        <select aria-label="Show records" value={filter} onChange={(e) => setFilter(e.target.value)} className={button}>{['all', 'new', 'updated', 'unchanged', 'conflict'].map((s) => <option key={s}>{s}</option>)}</select>
        <div className="max-h-96 overflow-auto bg-white border rounded">
          {items.filter((i) => filter === 'all' || i.status === filter).slice(0, 300).map((i) => (
            <details key={i.index} className="border-b p-3">
              <summary>{i.status}: {i.date}, {i.data.vehicle}, {i.data.employee || 'no employee'} ({i.sheet} row {i.row})</summary>
              {Object.keys(i.data).map((f) => <p key={f} className={i.changed?.includes(f) ? 'font-semibold' : ''}>{f}: Excel {text(f, i.data[f])}{i.current && `; app ${text(f, i.current[f])}`}{i.overridden?.includes(f) && ' (edited by hand)'}</p>)}
              {i.status === 'conflict' && <select aria-label="Resolve conflict" value={choice[i.index] ?? ''} onChange={(e) => setChoice({ ...choice, [i.index]: e.target.value })} className={button}><option value="">Resolve: {i.conflicts.join(', ')}</option><option value="app">Keep app values</option><option value="excel">Use Excel values</option></select>}
            </details>
          ))}
          {plan.removed.map((r) => <p key={r.id} className="border-b p-3">Not in this file: {r.date}, {r.current.vehicle}, {r.current.employee}. It will be flagged, not deleted.</p>)}
        </div>
        <div className="flex gap-2 items-center">
          <button onClick={confirmImport} disabled={busy || unresolved > 0} className="rounded px-4 py-2 bg-brand text-white disabled:opacity-50">Confirm import</button>
          <button onClick={() => setPlan(null)} disabled={busy} className={button}>Cancel</button>
          {unresolved > 0 && <span>{unresolved} conflicts to resolve</span>}
        </div>
      </>}
    </div>
  );
}
