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
  UserMinus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  API_ORIGIN,
  fetchMyPayslips,
  fetchResignationQueue,
  fetchTeamLeaves,
  fetchTeamTimesheets,
} from '../lib/api';
import { Avatar } from './Avatar';
import { BrandMark } from './BrandMark';
import { CommandPalette } from './CommandPalette';
import { WorkdayDock } from './WorkdayDock';

const SIDEBAR_COLLAPSED_KEY = 'openorg_sidebar_collapsed';

const ROUTE_BREADCRUMBS: Record<string, { section: string; label: string }> = {
  '/': { section: 'Workspace', label: 'Dashboard' },
  '/attendance-leave': { section: 'Workspace', label: 'Attendance & Leave' },
  '/timesheets': { section: 'Workspace', label: 'My Timesheets' },
  '/payroll': { section: 'Workspace', label: 'Payroll & Payslips' },
  '/my-projects': { section: 'Workspace', label: 'My Projects' },
  '/resignation': { section: 'Workspace', label: 'Resignation' },
  '/settings': { section: 'Account', label: 'Profile & Settings' },
  '/approvals': { section: 'Operations', label: 'Leave Approvals' },
  '/resignation-approvals': { section: 'Operations', label: 'Resignation Approvals' },
  '/timesheet-approvals': { section: 'Operations', label: 'Timesheet Approvals' },
  '/projects': { section: 'Operations', label: 'Clients & Projects' },
  '/invoices': { section: 'Operations', label: 'Billing & Invoices' },
  '/analytics': { section: 'Operations', label: 'Finance Analytics' },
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

  const { data: resignationQueue = [] } = useQuery({
    queryKey: ['resignation-queue'],
    queryFn: fetchResignationQueue,
    enabled: canApproveLeaves,
    staleTime: 30_000,
  });

  const isHrOrAdmin = hasAnyRole('ADMIN', 'HR');
  const isManagerOrAdmin = hasAnyRole('ADMIN', 'MANAGER');
  const pendingResignationCount = resignationQueue.filter(
    (r) =>
      (r.status === 'PENDING_MANAGER' && isManagerOrAdmin) ||
      (r.status === 'PENDING_HR' && isHrOrAdmin),
  ).length;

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
        tone: 'bg-[#C45D3E]',
      });
    }
    if (canApproveTimesheets && pendingTimesheetCount > 0) {
      items.push({
        id: 'timesheets',
        title: `${pendingTimesheetCount} Submitted ${pendingTimesheetCount === 1 ? 'Timesheet' : 'Timesheets'}`,
        detail: 'Awaiting manager or finance approval',
        to: '/timesheet-approvals',
        tone: 'bg-[#C99738]',
      });
    }
    if (canApproveLeaves && pendingResignationCount > 0) {
      items.push({
        id: 'resignations',
        title: `${pendingResignationCount} ${pendingResignationCount === 1 ? 'Resignation' : 'Resignations'} Awaiting Action`,
        detail: 'Review and process 2-stage exit requests',
        to: '/resignation-approvals',
        tone: 'bg-[#C45D3E]',
      });
    }
    if (latestPayslip) {
      items.push({
        id: `payslip-${latestPayslip.id}`,
        title: `Payslip Ready (${latestPayslip.payYear}-${String(latestPayslip.payMonth).padStart(2, '0')})`,
        detail: `Status: ${latestPayslip.status} · Net ${latestPayslip.currency} ${Number(latestPayslip.netPay).toLocaleString()}`,
        to: '/payroll',
        tone: 'bg-[#1B4D3E]',
      });
    }
    return items;
  }, [canApproveLeaves, canApproveTimesheets, pendingLeaveCount, pendingTimesheetCount, latestPayslip]);

  const unreadActionCount =
    (canApproveLeaves ? pendingLeaveCount + pendingResignationCount : 0) +
    (canApproveTimesheets ? pendingTimesheetCount : 0);

  const breadcrumb = useMemo(() => {
    if (location.pathname.startsWith('/employees/')) {
      return { section: 'Organization', label: 'Employee Profile' };
    }
    if (location.pathname.startsWith('/invoices/')) {
      return { section: 'Operations', label: 'Invoice Detail' };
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
        { to: '/resignation', label: 'Resignation', icon: UserMinus, end: false, visible: true, badge: 0 },
      ],
    },
    {
      title: 'Operations',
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
          to: '/resignation-approvals',
          label: 'Resignations',
          icon: UserMinus,
          end: false,
          visible: canApproveLeaves,
          badge: pendingResignationCount,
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
        { to: '/users', label: 'Users & Roles', icon: Shield, end: false, visible: hasAnyRole('ADMIN'), badge: 0 },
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
          className={`flex shrink-0 items-center justify-between px-4 py-5 ${
            isCompact ? 'justify-center px-2' : ''
          }`}
        >
          <Link to="/" className="flex items-center gap-3 overflow-hidden">
            <BrandMark className="h-9 w-9" />
            {!isCompact && (
              <div className="min-w-0">
                <div className="truncate font-editorial text-base font-semibold tracking-tight text-[#1A1815] dark:text-[#F4EFE6]">
                  OpenOrg
                </div>
                <div className="truncate font-mono text-[10px] uppercase tracking-widest text-[#7A7267] dark:text-[#8E8578]">
                  People &amp; Billing
                </div>
              </div>
            )}
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="rounded-lg p-1.5 text-[#7A7267] hover:bg-[#E5DEC9]/60 hover:text-[#1A1815] dark:hover:bg-[#2A2621]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((i) => i.visible);
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.title}>
                {!isCompact ? (
                  <div className="mb-1.5 px-3 font-mono text-[10px] font-medium uppercase tracking-widest text-[#8B8275] dark:text-[#7A7267]">
                    {group.title}
                  </div>
                ) : (
                  <div className="mx-auto mb-2 h-px w-6 bg-[#DDD5C4] dark:bg-[#2E2A24]" />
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
                          } rounded-xl py-2 text-[13.5px] font-medium transition-all duration-150 ${
                            isActive
                              ? 'bg-[#1B4D3E] text-[#FDFCF9] shadow-xs dark:bg-[#2C6E58] dark:text-[#F4EFE6]'
                              : 'text-[#4F4940] hover:bg-[#E5DEC9]/65 hover:text-[#1A1815] dark:text-[#ACA396] dark:hover:bg-[#24211D] dark:hover:text-[#F4EFE6]'
                          }`
                        }
                      >
                        <span className="flex items-center gap-2.5 overflow-hidden">
                          <Icon className="h-4 w-4 shrink-0 opacity-90" />
                          {!isCompact && <span className="truncate">{item.label}</span>}
                        </span>
                        {!isCompact && item.badge > 0 && (
                          <span className="rounded-full bg-[#C45D3E] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#FDFCF9]">
                            {item.badge}
                          </span>
                        )}
                        {isCompact && item.badge > 0 && (
                          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#C45D3E] ring-2 ring-[#EFEAE0] dark:ring-[#12110F]" />
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-[#E2DAC8] p-3 dark:border-[#26231F]">
          {!isCompact && (
            <a
              href={`${API_ORIGIN}/swagger-ui/index.html`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[#6B6358] transition hover:bg-[#E5DEC9]/60 hover:text-[#1B4D3E] dark:text-[#8E8578] dark:hover:bg-[#24211D] dark:hover:text-[#7CC8AA]"
            >
              <span>API Reference</span>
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
              } rounded-xl py-2 text-xs font-medium text-[#6B6358] transition hover:bg-[#E5DEC9]/60 hover:text-[#1A1815] dark:text-[#8E8578] dark:hover:bg-[#24211D] dark:hover:text-[#F4EFE6]`}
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
    <div className="flex min-h-screen bg-[#EFEAE0] dark:bg-[#100F0D]">
      {/* Desktop Sticky Sidebar in Warm Linen Tray */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col bg-[#EFEAE0] transition-all duration-200 lg:flex print:hidden dark:bg-[#100F0D] ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-[#1A1815]/50 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="animate-slide-in-left relative z-10 flex h-full w-72 flex-col bg-[#EFEAE0] shadow-2xl dark:bg-[#151311]">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Elevated Framed Workspace Sheet */}
      <div className="flex min-w-0 flex-1 flex-col lg:p-2.5 lg:pl-0">
        <div className="flex min-h-full flex-1 flex-col overflow-clip bg-[#F7F4EE] lg:rounded-2xl lg:border lg:border-[#E2DAC8] lg:shadow-[0_1px_3px_rgba(26,24,21,0.04)] dark:bg-[#151311] dark:lg:border-[#28241F]">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#E7E0D0]/90 bg-[#F7F4EE]/90 px-4 py-3 backdrop-blur-md sm:px-6 print:hidden dark:border-[#28241F] dark:bg-[#151311]/90">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2DAC8] bg-[#FDFCF9] text-[#4F4940] hover:bg-[#EFEAE0] lg:hidden dark:border-[#2E2A24] dark:bg-[#1B1916] dark:text-[#CFC6B8]"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Editorial Breadcrumbs */}
              <div className="hidden items-center gap-1.5 text-xs md:flex">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#8B8275]">
                  {breadcrumb.section}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-[#C7BFA9] dark:text-[#4D473E]" />
                <span className="font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                  {breadcrumb.label}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="flex w-44 items-center justify-between rounded-full border border-[#E2DAC8] bg-[#FDFCF9] px-3.5 py-1.5 text-xs text-[#7A7267] transition hover:border-[#C7BFA9] hover:text-[#1A1815] sm:w-60 dark:border-[#2E2A24] dark:bg-[#1B1916] dark:text-[#9A9184] dark:hover:border-[#423C34]"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#9A9184]" />
                  <span className="truncate">Search workspace…</span>
                </span>
                <kbd className="hidden rounded-md border border-[#E5DEC9] bg-[#F5F2EB] px-1.5 py-0.5 font-mono text-[10px] text-[#7A7267] sm:inline-block dark:border-[#36312A] dark:bg-[#151311]">
                  ⌘K
                </kbd>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* Persistent Live Workday Capsule */}
              <WorkdayDock />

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
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E2DAC8] bg-[#FDFCF9] text-[#5E584F] transition hover:border-[#C7BFA9] hover:text-[#1A1815] dark:border-[#2E2A24] dark:bg-[#1B1916] dark:text-[#ACA396] dark:hover:text-[#F4EFE6]"
                >
                  <Bell className="h-4 w-4" />
                  {unreadActionCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C45D3E] px-1 font-mono text-[10px] font-bold text-white ring-2 ring-[#F7F4EE] dark:ring-[#151311]">
                      {unreadActionCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="animate-scale-in absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E2DAC8] bg-[#FDFCF9] shadow-xl dark:border-[#2E2A24] dark:bg-[#1B1916]">
                    <div className="flex items-center justify-between border-b border-[#EFE9DC] px-4 py-3 dark:border-[#28241F]">
                      <span className="font-editorial text-sm font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                        Inbox &amp; Alerts
                      </span>
                      <span className="rounded-full bg-[#E7F0EC] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1B4D3E] dark:bg-[#1E3B30] dark:text-[#8CE0B8]">
                        {notifications.length} active
                      </span>
                    </div>
                    <div className="max-h-72 divide-y divide-[#EFE9DC] overflow-y-auto dark:divide-[#28241F]">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-[#8B8275]">
                          All calm — no pending items right now.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <Link
                            key={n.id}
                            to={n.to}
                            onClick={() => setNotifOpen(false)}
                            className="flex items-start gap-3 px-4 py-3 transition hover:bg-[#F5F2EB] dark:hover:bg-[#24211D]"
                          >
                            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.tone}`} />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                                {n.title}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#7A7267]">{n.detail}</div>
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
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2DAC8] bg-[#FDFCF9] text-[#5E584F] transition hover:border-[#C7BFA9] hover:text-[#1A1815] dark:border-[#2E2A24] dark:bg-[#1B1916] dark:text-[#E8B87D] dark:hover:text-[#F4EFE6]"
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
                  className="flex items-center gap-2 rounded-full border border-transparent py-1 pl-1 pr-2.5 transition hover:border-[#E2DAC8] hover:bg-[#FDFCF9] dark:hover:border-[#2E2A24] dark:hover:bg-[#1B1916]"
                >
                  <Avatar name={user?.fullName || 'User'} avatarUrl={user?.avatarUrl} size="sm" />
                  <div className="hidden text-left sm:block">
                    <div className="text-xs font-semibold leading-tight text-[#1A1815] dark:text-[#F4EFE6]">
                      {user?.fullName}
                    </div>
                    <div className="font-mono text-[10px] text-[#7A7267]">{user?.roles[0]}</div>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-[#8B8275]" />
                </button>

                {menuOpen && (
                  <div className="animate-scale-in absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-[#E2DAC8] bg-[#FDFCF9] py-1.5 shadow-xl dark:border-[#2E2A24] dark:bg-[#1B1916]">
                    <div className="border-b border-[#EFE9DC] px-4 py-2.5 dark:border-[#28241F]">
                      <div className="text-sm font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                        {user?.fullName}
                      </div>
                      <div className="truncate text-xs text-[#7A7267]">{user?.email}</div>
                    </div>
                    <Link
                      to="/settings"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#464038] hover:bg-[#F5F2EB] dark:text-[#CFC6B8] dark:hover:bg-[#24211D]"
                    >
                      <Settings className="h-4 w-4 text-[#8B8275]" />
                      <span>My Profile &amp; Display Picture</span>
                    </Link>
                    <Link
                      to="/settings#security"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#464038] hover:bg-[#F5F2EB] dark:text-[#CFC6B8] dark:hover:bg-[#24211D]"
                    >
                      <KeyRound className="h-4 w-4 text-[#8B8275]" />
                      <span>Change Password</span>
                    </Link>
                    <div className="my-1 border-t border-[#EFE9DC] dark:border-[#28241F]" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-[#C45D3E] hover:bg-[#C45D3E]/10"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 p-5 sm:p-8">
            <Outlet />
          </main>
        </div>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
