import { Link, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import CollegeCrest from './CollegeCrest';
import { ROLES, useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, role, assignedDepartment, signOut } = useAuth();
  const location = useLocation();

  const navItems = [];
  if (role === ROLES.ADMIN) {
    navItems.push({ to: '/admin', label: 'Administration' });
    navItems.push({ to: '/review', label: 'Reviewer Desk' });
  } else if (role === ROLES.REVIEWER) {
    navItems.push({ to: '/review', label: 'Reviewer Desk' });
  } else if (role === ROLES.APPLICANT) {
    navItems.push({ to: '/apply', label: 'Application' });
  }

  navItems.push({ to: '/leaderboard', label: 'Leaderboard' });

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <CollegeCrest className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-slate-900">
                Santhome Research Awards
              </p>
              <p className="truncate text-[11px] text-slate-500">
                St. Thomas College (Autonomous), Thrissur
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative px-3 py-4 text-xs font-medium transition-colors ${
                    active
                      ? 'text-navy-800 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-3 bottom-0 h-0.5 bg-navy-800" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="max-w-[210px] truncate text-xs font-medium text-slate-700">
                  {user.email}
                </p>
                <p className="text-[11px] capitalize text-slate-500">
                  {role}
                  {role === ROLES.REVIEWER && assignedDepartment
                    ? ` · ${assignedDepartment}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-500" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <Link
              to="/"
              className="rounded-md bg-navy-800 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-navy-900"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
