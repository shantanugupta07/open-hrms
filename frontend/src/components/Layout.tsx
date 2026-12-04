import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Network,
  Receipt,
  Search,
  Settings,
  Shield,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_ORIGIN, fetchTeamLeaves, fetchTeamTimesheets } from '../lib/api';
import { Avatar } from './Avatar';
import { CommandPalette } from './CommandPalette';

export function Layout() {
  const { user, logout, hasAnyRole } = useAuth();
  const navigate = useNavigate();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const canApproveLeaves = hasAnyRole('ADMIN', 'HR', 'MANAGER');
  const canApproveTimesheets = hasAnyRole('ADMIN', 'MANAGER', 'FINANCE');
  const isStaffManager = hasAnyRole('ADMIN', 'HR', 'MANAGER', 'FINANCE');

  const { data: teamLeaves = [] } = useQuery({
    queryKey: ['team-leaves'],
    queryFn: fetchTeamLeaves,
    enabled: canApproveLeaves,
    staleTime: 30_000,
  });

  const { data: teamTimesheets = [] } = useQuery({
    queryKey: ['team-timesheets', 'SUBMITTED'],
    queryFn: () => fetchTeamTimesheets('SUBMITTED'),
    enabled: canApproveTimesheets,
    staleTime: 30_000,
  });

  const pendingLeaveCount = teamLeaves.filter((l) => l.status === 'PENDING').length;
  const pendingTimesheetCount = teamTimesheets.length;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navGroups = [
    {
      title: 'Workspace',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, visible: true, badge: 0 },
        { to: '/attendance-leave', label: 'Attendance & Leave', icon: CalendarClock, end: false, visible: true, badge: 0 },
        { to: '/timesheets', label: 'My Timesheets', icon: Clock, end: false, visible: true, badge: 0 },
        {
          to: '/payroll',
          label: hasAnyRole('ADMIN', 'HR', 'FINANCE') ? 'Payroll & Payslips' : 'My Payslips',
          icon: Wallet,
          end: false,
          visible: true,
          badge: 0,
        },
        { to: '/my-projects', label: 'My Projects', icon: Briefcase, end: false, visible: true, badge: 0 },
      ],
    },
    {
      title: 'Approvals & Ops',
      items: [
        {
          to: '/approvals',
          label: 'Leave Approvals',
          icon: CheckSquare,
          end: false,
          visible: canApproveLeaves,
          badge: pendingLeaveCount,
        },
        {
          to: '/timesheet-approvals',
          label: 'Timesheet Approvals',
          icon: FileSpreadsheet,
          end: false,
          visible: canApproveTimesheets,
          badge: pendingTimesheetCount,
        },
        {
          to: '/projects',
          label: 'Clients & Projects',
          icon: Briefcase,
          end: false,
          visible: isStaffManager,
          badge: 0,
        },
        {
          to: '/invoices',
          label: 'Billing & Invoices',
          icon: Receipt,
          end: false,
          visible: hasAnyRole('ADMIN', 'FINANCE', 'MANAGER'),
          badge: 0,
        },
        {
          to: '/analytics',
          label: 'Finance Analytics',
          icon: BarChart3,
          end: false,
          visible: hasAnyRole('ADMIN', 'FINANCE', 'MANAGER'),
          badge: 0,
        },
      ],
    },
    {
      title: 'Organization',
      items: [
        { to: '/employees', label: 'Employee Directory', icon: Users, end: false, visible: isStaffManager, badge: 0 },
        { to: '/departments', label: 'Departments', icon: Building2, end: false, visible: isStaffManager, badge: 0 },
        { to: '/org-tree', label: 'Org Hierarchy', icon: Network, end: false, visible: isStaffManager, badge: 0 },
        { to: '/users', label: 'Users & Roles', icon: Shield, end: false, visible: hasAnyRole('ADMIN', 'HR'), badge: 0 },
      ],
    },
  ];

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    navigate('/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-50/80">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white print:hidden">
        <Link to="/" className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white shadow-sm">
            OO
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">OpenOrg HRMS</div>
            <div className="text-[11px] font-medium text-slate-400">Workforce &amp; Billing Suite</div>
          </div>
        </Link>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((i) => i.visible);
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.title}>
                <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`
                        }
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0 opacity-80" />
                          <span>{item.label}</span>
                        </span>
                        {item.badge > 0 && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            {item.badge}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-slate-100 p-3">
          <a
            href={`${API_ORIGIN}/swagger-ui/index.html`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-indigo-600"
          >
            <span>OpenAPI / Swagger Docs</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-6 py-3 backdrop-blur-xs print:hidden">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex w-72 items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 transition hover:border-slate-300 hover:bg-white"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span>Quick search people or pages…</span>
            </span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              Ctrl K
            </kbd>
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-2.5 rounded-xl border border-transparent px-2 py-1 transition hover:border-slate-200 hover:bg-slate-50"
            >
              <Avatar name={user?.fullName || 'User'} avatarUrl={user?.avatarUrl} size="sm" />
              <div className="hidden text-left sm:block">
                <div className="text-sm font-semibold leading-tight text-slate-900">{user?.fullName}</div>
                <div className="text-[11px] text-slate-500">{user?.roles.join(' · ')}</div>
              </div>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                <div className="border-b border-slate-100 px-4 py-2.5">
                  <div className="text-sm font-semibold text-slate-900">{user?.fullName}</div>
                  <div className="truncate text-xs text-slate-500">{user?.email}</div>
                </div>
                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  <span>My Profile &amp; Display Picture</span>
                </Link>
                <Link
                  to="/settings#security"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <KeyRound className="h-4 w-4 text-slate-400" />
                  <span>Change Password</span>
                </Link>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-6">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
