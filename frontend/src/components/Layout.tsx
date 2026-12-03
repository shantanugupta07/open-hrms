import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_ORIGIN } from '../lib/api';

export function Layout() {
  const { user, logout, hasAnyRole } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Dashboard', end: true, visible: true },
    { to: '/attendance-leave', label: 'Attendance & Leave', end: false, visible: true },
    { to: '/approvals', label: 'Leave Approvals', end: false, visible: hasAnyRole('ADMIN', 'HR', 'MANAGER') },
    { to: '/timesheets', label: 'Timesheets', end: false, visible: true },
    { to: '/timesheet-approvals', label: 'Timesheet Approvals', end: false, visible: hasAnyRole('ADMIN', 'MANAGER', 'FINANCE') },
    { to: '/projects', label: 'Clients & Projects', end: false, visible: true },
    { to: '/invoices', label: 'Billing & Invoices', end: false, visible: hasAnyRole('ADMIN', 'FINANCE', 'MANAGER') },
    { to: '/analytics', label: 'Finance Analytics', end: false, visible: hasAnyRole('ADMIN', 'FINANCE', 'MANAGER') },
    { to: '/payroll', label: hasAnyRole('ADMIN', 'HR', 'FINANCE') ? 'Payroll (v2)' : 'My Payslips', end: false, visible: true },
    { to: '/departments', label: 'Departments', end: false, visible: true },
    { to: '/employees', label: 'Employees', end: false, visible: true },
    { to: '/org-tree', label: 'Org Hierarchy', end: false, visible: true },
    { to: '/users', label: 'Users & Roles', end: false, visible: hasAnyRole('ADMIN', 'HR') },
  ].filter((item) => item.visible);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-60 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            OO
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">OpenOrg HRMS</div>
            <div className="text-xs text-slate-500">v1.0 · Self-Hosted</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          <a
            href={`${API_ORIGIN}/swagger-ui/index.html`}
            target="_blank"
            rel="noreferrer"
            className="text-indigo-600 hover:underline"
          >
            OpenAPI / Swagger UI ↗
          </a>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
          <div className="text-sm text-slate-500">
            Signed in as <span className="font-medium text-slate-900">{user?.fullName}</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              {user?.roles.map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
                >
                  {role}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
