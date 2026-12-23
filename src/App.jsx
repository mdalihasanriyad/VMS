import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import MasterPage from './pages/MasterPage.jsx';
import ExcelImport from './pages/ExcelImport.jsx';
import ImportHistory from './pages/ImportHistory.jsx';
import DailyDistribution from './pages/DailyDistribution.jsx';
import AuditHistory from './pages/AuditHistory.jsx';
import Schedule from './pages/Schedule.jsx';
import BookingManagement from './pages/BookingManagement.jsx';
import MonthlyReports from './pages/MonthlyReports.jsx';
import UserManagement from './pages/UserManagement.jsx';
import Settings from './pages/Settings.jsx';
export default function App() {
  const { user } = useAuth();
  if (user === undefined) return <p className="p-8">Loading…</p>;
  if (!user) return <Routes><Route path="/login" element={<Login />} /><Route path="*" element={<Navigate to="/login" replace />} /></Routes>;
  return <Routes><Route element={<AppLayout />}><Route index element={<Dashboard />} /><Route path="users" element={<UserManagement />} /><Route path="settings" element={<Settings />} /><Route path="reports" element={<MonthlyReports />} /><Route path="availability" element={<Schedule key="a" />} /><Route path="timeline" element={<Schedule key="t" timeline />} /><Route path="bookings" element={<BookingManagement />} /><Route path="daily" element={<DailyDistribution />} /><Route path="audit" element={<AuditHistory />} /><Route path="import" element={<ExcelImport />} /><Route path="history" element={<ImportHistory />} />{['vehicles', 'drivers', 'vendors', 'departments'].map((k) => <Route key={k} path={k} element={<MasterPage key={k} kind={k} />} />)}</Route><Route path="*" element={<Navigate to="/" replace />} /></Routes>;
}
