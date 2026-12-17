import { Link, useLocation } from 'react-router-dom';
import { Award, ClipboardCheck, LogOut, ShieldCheck, Trophy } from 'lucide-react';
import CollegeCrest from './CollegeCrest';
import { ROLES, useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, role, assignedDepartment, signOut } = useAuth();
  const location = useLocation();

  const navItems = [];
  if (role === ROLES.ADMIN) {
    navItems.push({ to: '/admin', label: 'Admin Panel', icon: ShieldCheck });
    navItems.push({ to: '/review', label: 'Reviewer Desk', icon: ClipboardCheck });
  } else if (role === ROLES.REVIEWER) {
    navItems.push({ to: '/review', label: 'Reviewer Desk', icon: ClipboardCheck });
  } else if (role === ROLES.APPLICANT) {
    navItems.push({ to: '/apply', label: 'My Application', icon: Award });
  }

  navItems.push({ to: '/leaderboard', label: 'Leaderboard', icon: Trophy });

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3 min-w-0">
          <CollegeCrest className="h-10 w-10 shrink-0" />
          <div className="min-w-0">
            <p className="truncate font-serif text-lg font-bold tracking-tight text-maroon-900 sm:text-xl">
              Santhome Research Awards
            </p>
            <p className="truncate text-xs font-medium text-slate-500">
              St. Thomas College (Autonomous), Thrissur &bull; 2025–2026
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-maroon-50 text-maroon-900 ring-1 ring-maroon-800/15'
                    : 'text-slate-600 hover:bg-stone-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="max-w-[200px] truncate text-xs font-semibold text-slate-800">
                  {user.email}
                </p>
                <p className="text-[11px] font-medium uppercase tracking-wider text-gold-600">
                  {role}
                  {role === ROLES.REVIEWER && assignedDepartment
                    ? ` · ${assignedDepartment}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-maroon-700/30 hover:bg-maroon-50 hover:text-maroon-900 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-800 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-maroon-900"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
