import { useEffect, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../services/api.js';
export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/dashboard').then((r) => setData(r.data)).catch(() => setError('Could not load the dashboard. Refresh to try again.')); }, []);
  if (error) return <p role="alert" className="text-brand">{error}</p>;
  if (!data) return <p>Loading…</p>;
  const today = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'full' }).format(new Date());
  const stats = [['Active users', data.activeUsers], ['Database', data.database ? 'Connected' : 'Offline'], ['Active vehicles', data.totalVehicles], ['Bookings today', data.bookingsToday]];
  return (
    <>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mb-6 text-sm">{today}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([label, value]) => <div key={label} className="bg-white border rounded-lg p-4"><p className="text-sm">{label}</p><p className="text-2xl font-semibold">{value}</p></div>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2 mt-4">
        {[['Bookings, last 7 days', data.trend], ['Today by department', data.departments]].map(([title, rows]) => <div key={title} className="bg-white border rounded-lg p-4">
          <h2 className="font-semibold mb-2">{title}</h2>
          {rows.length ? <ResponsiveContainer width="100%" height={240}><BarChart data={rows}><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Bar dataKey="bookings" fill="#d71920" /></BarChart></ResponsiveContainer> : <p className="text-sm">No bookings today.</p>}
        </div>)}
      </div>
    </>
  );
}
