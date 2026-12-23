import { NavLink, Outlet } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
export default function AppLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen md:flex bg-mist text-navy">
      <aside className="bg-navy text-white md:w-60 p-4">
        <p className="font-bold text-lg border-l-4 border-brand pl-3 mb-6">Robi Transport</p>
        <nav className="space-y-1 text-sm">
          {[['/', 'Dashboard'], ['/daily', 'Daily Distribution'], ['/import', 'Excel Import'], ['/availability', 'Vehicle Availability'], ['/bookings', 'Booking Management'], ['/timeline', 'Schedule Timeline'], ['/vehicles', 'Vehicle Master'], ['/drivers', 'Driver Management'], ['/vendors', 'Vendor Management'], ['/departments', 'Department Management'], ['/reports', 'Monthly Reports'], ['/history', 'Import History'], ['/audit', 'Audit History'], ...(['SUPER_ADMIN', 'ADMIN'].includes(user.role) ? [['/users', 'User Management']] : []), ['/settings', 'Settings']].map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => `block rounded px-3 py-2 ${isActive ? 'bg-brand' : ''}`}>{label}</NavLink>)}
        </nav>
      </aside>
      <div className="flex-1">
        <header className="bg-white border-b px-6 py-3 flex justify-end items-center gap-4 text-sm">
          <span>{user.name} ({user.role.replaceAll('_', ' ').toLowerCase()})</span>
          <button onClick={() => logout().catch(() => alert('Sign out failed. Try again.'))} className="flex items-center gap-1 text-brand"><LogOut size={16} />Sign out</button>
        </header>
        <main className="p-6"><Outlet /></main>
      </div>
    </div>
  );
}
