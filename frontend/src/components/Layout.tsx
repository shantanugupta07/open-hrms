import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { API_ORIGIN, fetchMyPayslips, fetchTeamLeaves, fetchTeamTimesheets } from '../lib/api';
import { Avatar } from './Avatar';
import { CommandPalette } from './CommandPalette';

const SIDEBAR_COLLAPSED_KEY = 'openorg_sidebar_collapsed';

const ROUTE_BREADCRUMBS: Record<string, { section: string; label: string }> = {
  '/': { section: 'Workspace', label: 'Dashboard' },
  '/attendance-leave': { section: 'Workspace', label: 'Attendance & Leave' },
  '/timesheets': { section: 'Workspace', label: 'My Timesheets' },
  '/payroll': { section: 'Workspace', label: 'Payroll & Payslips' },
  '/my-projects': { section: 'Workspace', label: 'My Projects' },
  '/settings': { section: 'Account', label: 'Profile & Settings' },
  '/approvals': { section: 'Approvals & Ops', label: 'Leave Approvals' },
  '/timesheet-approvals': { section: 'Approvals & Ops', label: 'Timesheet Approvals' },
  '/projects': { section: 'Approvals & Ops', label: 'Clients & Projects' },
  '/invoices': { section: 'Approvals & Ops', label: 'Billing & Invoices' },
  '/analytics': { section: 'Approvals & Ops', label: 'Finance Analytics' },
  '/employees': { section: 'Organization', label: 'Employee Directory' },
  '/departments': { section: 'Organization', label: 'Departments' },
  '/org-tree': { section: 'Organization', label: 'Org Hierarchy' },
  '/users': { section: 'Organization', label: 'Users & Roles' },
};

export function Layout() {
  const { user, logout, hasAnyRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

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

  const { data: myPayslips = [] } = useQuery({
    queryKey: ['my-payslips'],
    queryFn: fetchMyPayslips,
    staleTime: 60_000,
  });

  const pendingLeaveCount = teamLeaves.filter((l) => l.status === 'PENDING').length;
  const pendingTimesheetCount = teamTimesheets.length;
  const latestPayslip = myPayslips[0];

  const notifications = useMemo(() => {
    const items: { id: string; title: string; detail: string; to: string; tone: string }[] = [];
    if (canApproveLeaves && pendingLeaveCount > 0) {
      items.push({
        id: 'leaves',
        title: `${pendingLeaveCount} Leave ${pendingLeaveCount === 1 ? 'Request' : 'Requests'} Pending`,
        detail: 'Review and approve team time-off requests',
        to: '/approvals',
        tone: 'bg-amber-500',
      });
    }
    if (canApproveTimesheets && pendingTimesheetCount > 0) {
      items.push({
        id: 'timesheets',
        title: `${pendingTimesheetCount} Submitted ${pendingTimesheetCount === 1 ? 'Timesheet' : 'Timesheets'}`,
        detail: 'Awaiting manager or finance approval',
        to: '/timesheet-approvals',
        tone: 'bg-indigo-500',
      });
    }
    if (latestPayslip) {
      items.push({
        id: `payslip-${latestPayslip.id}`,
        title: `Payslip Ready (${latestPayslip.payYear}-${String(latestPayslip.payMonth).padStart(2, '0')})`,
        detail: `Status: ${latestPayslip.status} · Net ${latestPayslip.currency} ${Number(latestPayslip.netPay).toLocaleString()}`,
        to: '/payroll',
        tone: 'bg-emerald-500',
      });
    }
    return items;
  }, [canApproveLeaves, canApproveTimesheets, pendingLeaveCount, pendingTimesheetCount, latestPayslip]);

  const unreadActionCount =
    (canApproveLeaves ? pendingLeaveCount : 0) +
    (canApproveTimesheets ? pendingTimesheetCount : 0);

  const breadcrumb = useMemo(() => {
    if (location.pathname.startsWith('/employees/')) {
      return { section: 'Organization', label: 'Employee Profile' };
    }
    if (location.pathname.startsWith('/invoices/')) {
      return { section: 'Approvals & Ops', label: 'Invoice Detail' };
    }
    return ROUTE_BREADCRUMBS[location.pathname] || { section: 'Workspace', label: 'Dashboard' };
  }, [location.pathname]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setMenuOpen(false);
        setNotifOpen(false);
        setMobileNavOpen(false);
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
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function toggleSidebarCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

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

  function renderSidebarContent(isCompact: boolean, isMobile = false) {
    return (
      <>
        <div
          className={`flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-4 dark:border-slate-800 ${
            isCompact ? 'justify-center px-2' : ''
          }`}
        >
          <Link to="/" className="flex items-center gap-3 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 font-display text-sm font-extrabold text-white shadow-sm ring-1 ring-indigo-500/20">
              OO
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  OpenOrg HRMS
                </div>
                <div className="truncate text-[11px] font-medium text-slate-400">
                  Workforce &amp; Billing Suite
                </div>
              </div>
            )}
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((i) => i.visible);
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.title}>
                {!isCompact ? (
                  <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.title}
                  </div>
                ) : (
                  <div className="mx-auto mb-2 h-px w-6 bg-slate-200 dark:bg-slate-800" />
                )}
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        title={isCompact ? item.label : undefined}
                        className={({ isActive }) =>
                          `group relative flex items-center ${
                            isCompact ? 'justify-center px-2' : 'justify-between px-3'
                          } rounded-xl py-2 text-sm font-medium transition-all ${
                            isActive
                              ? 'bg-indigo-50 text-indigo-700 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.16)] dark:bg-indigo-500/15 dark:text-indigo-300'
                              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
                          }`
                        }
                      >
                        <span className="flex items-center gap-2.5 overflow-hidden">
                          <Icon className="h-4 w-4 shrink-0 opacity-85" />
                          {!isCompact && <span className="truncate">{item.label}</span>}
                        </span>
                        {!isCompact && item.badge > 0 && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-amber-800">
                            {item.badge}
                          </span>
                        )}
                        {isCompact && item.badge > 0 && (
                          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900" />
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-slate-100 p-3 dark:border-slate-800">
          {!isCompact && (
            <a
              href={`${API_ORIGIN}/swagger-ui/index.html`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-50 hover:text-indigo-600"
            >
              <span>OpenAPI / Swagger Docs</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {!isMobile && (
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`flex w-full items-center ${
                isCompact ? 'justify-center px-2' : 'justify-between px-3'
              } rounded-lg py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200`}
            >
              {!isCompact && <span>Collapse sidebar</span>}
              {isCompact ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50/80 dark:bg-slate-950">
      {/* Desktop Sticky Collapsible Sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200/80 bg-white transition-all duration-200 lg:flex print:hidden dark:border-slate-800 dark:bg-slate-900 ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="animate-slide-in-left relative z-10 flex h-full w-72 flex-col bg-white shadow-2xl dark:bg-slate-900">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 print:hidden dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Dynamic Breadcrumbs */}
            <div className="hidden items-center gap-1.5 text-xs md:flex">
              <span className="font-medium text-slate-400">{breadcrumb.section}</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600" />
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {breadcrumb.label}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex w-48 items-center justify-between rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-1.5 text-xs text-slate-500 transition hover:border-slate-300 hover:bg-white sm:w-64 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-400"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">Quick search…</span>
              </span>
              <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block dark:border-slate-700 dark:bg-slate-900">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setMenuOpen(false);
                }}
                title="Notifications"
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <Bell className="h-4 w-4" />
                {unreadActionCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
                    {unreadActionCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="animate-scale-in absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                    <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
                      Notifications
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {notifications.length} active
                    </span>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-slate-400">
                        You’re all caught up! No pending items.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          to={n.to}
                          onClick={() => setNotifOpen(false)}
                          className="flex items-start gap-3 px-4 py-3 transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        >
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.tone}`} />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">{n.detail}</div>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Light / Dark Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* User Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl border border-transparent px-2 py-1 transition hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800"
              >
                <Avatar name={user?.fullName || 'User'} avatarUrl={user?.avatarUrl} size="sm" />
                <div className="hidden text-left sm:block">
                  <div className="text-sm font-semibold leading-tight text-slate-900 dark:text-slate-100">
                    {user?.fullName}
                  </div>
                  <div className="text-[11px] text-slate-500">{user?.roles.join(' · ')}</div>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {menuOpen && (
                <div className="animate-scale-in absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {user?.fullName}
                    </div>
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
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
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
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
