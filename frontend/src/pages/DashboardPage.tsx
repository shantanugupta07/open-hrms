import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Briefcase,
  Calendar,
  Check,
  Clock,
  DollarSign,
  Play,
  Square,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Avatar } from '../components/Avatar';
import { ProgressRing } from '../components/ui/ProgressRing';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  approveLeave,
  approveTimesheet,
  checkIn,
  checkOut,
  extractErrorMessage,
  fetchBillingAnalytics,
  fetchEmployees,
  fetchHolidays,
  fetchMyAttendance,
  fetchMyLeaveBalances,
  fetchMyPayslips,
  fetchMyProjectAllocations,
  fetchMyWeeklyTimesheet,
  fetchTeamLeaves,
  fetchTeamTimesheets,
  rejectLeave,
  rejectTimesheet,
} from '../lib/api';

function formatElapsed(startIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user, hasAnyRole } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const isManager = hasAnyRole('ADMIN', 'HR', 'MANAGER');
  const isHrOrAdmin = hasAnyRole('ADMIN', 'HR');
  const isFinanceOrAdmin = hasAnyRole('ADMIN', 'FINANCE');

  const todayIso = new Date().toISOString().slice(0, 10);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data: myAttendance = [] } = useQuery({ queryKey: ['my-attendance'], queryFn: fetchMyAttendance });
  const { data: leaveBalances = [] } = useQuery({
    queryKey: ['my-leave-balances'],
    queryFn: () => fetchMyLeaveBalances(),
  });
  const { data: weeklyTs } = useQuery({
    queryKey: ['my-weekly-timesheet', 'current'],
    queryFn: () => fetchMyWeeklyTimesheet(),
  });
  const { data: holidays = [] } = useQuery({
    queryKey: ['holidays'],
    queryFn: () => fetchHolidays(new Date().getUTCFullYear()),
  });
  const { data: myProjects = [] } = useQuery({
    queryKey: ['my-project-allocations'],
    queryFn: fetchMyProjectAllocations,
  });
  const { data: myPayslips = [] } = useQuery({
    queryKey: ['my-payslips'],
    queryFn: fetchMyPayslips,
  });

  const { data: teamLeaves = [] } = useQuery({
    queryKey: ['team-leaves'],
    queryFn: fetchTeamLeaves,
    enabled: isManager,
  });
  const { data: teamTimesheets = [] } = useQuery({
    queryKey: ['team-timesheets', 'SUBMITTED'],
    queryFn: () => fetchTeamTimesheets('SUBMITTED'),
    enabled: hasAnyRole('ADMIN', 'MANAGER', 'FINANCE'),
  });
  const { data: employees = [] } = useQuery({
    queryKey: ['employees-all'],
    queryFn: () => fetchEmployees(),
    enabled: isHrOrAdmin,
  });
  const { data: analytics } = useQuery({
    queryKey: ['billing-analytics', 'dashboard'],
    queryFn: () => fetchBillingAnalytics(`${todayIso.slice(0, 5)}01-01`, todayIso),
    enabled: isFinanceOrAdmin,
  });

  const todayRecord = myAttendance.find((a) => a.workDate === todayIso);
  const isCheckedInActive = Boolean(todayRecord?.checkInAt && !todayRecord?.checkOutAt);

  useEffect(() => {
    if (!isCheckedInActive) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isCheckedInActive]);

  const checkInMutation = useMutation({
    mutationFn: () => checkIn(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      notify('Shift started — have a focused day.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => checkOut(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      notify('Checked out for today.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const approveLeaveMut = useMutation({
    mutationFn: (id: string) => approveLeave(id, 'Approved from dashboard'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-leaves'] });
      notify('Leave request approved.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const rejectLeaveMut = useMutation({
    mutationFn: (id: string) => rejectLeave(id, 'Rejected from dashboard'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-leaves'] });
      notify('Leave request rejected.', 'info');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const approveTsMut = useMutation({
    mutationFn: (id: string) => approveTimesheet(id, 'Approved from dashboard'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-timesheets'] });
      notify('Timesheet entry approved.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const rejectTsMut = useMutation({
    mutationFn: (id: string) => rejectTimesheet(id, 'Needs revision'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-timesheets'] });
      notify('Timesheet entry rejected.', 'info');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const pendingLeaves = teamLeaves.filter((l) => l.status === 'PENDING').slice(0, 4);
  const pendingTs = teamTimesheets.slice(0, 4);

  const headcountByDept = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of employees) {
      const name = e.departmentName || 'Unassigned';
      counts[name] = (counts[name] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [employees]);

  const billingChartData = useMemo(() => {
    if (!analytics) return [];
    return [
      { label: 'Invoiced', value: Number(analytics.totalInvoiced), color: '#1B4D3E' },
      { label: 'Collected', value: Number(analytics.totalCollected), color: '#4E9F80' },
      { label: 'Outstanding', value: Number(analytics.totalOutstanding), color: '#C45D3E' },
    ];
  }, [analytics]);

  const upcomingHolidays = holidays.filter((h) => h.holidayDate >= todayIso).slice(0, 4);
  const paidBalances = leaveBalances.filter((b) => b.paid).slice(0, 3);
  const weeklyHoursPct = Math.min(100, Math.round(((weeklyTs?.totalHours ?? 0) / 40) * 100));
  const latestPayslip = myPayslips[0] || null;

  const dailyHoursChart = useMemo(() => {
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const byDate: Record<string, { billable: number; nonBillable: number }> = {};
    for (const e of weeklyTs?.entries ?? []) {
      if (!byDate[e.workDate]) byDate[e.workDate] = { billable: 0, nonBillable: 0 };
      if (e.billable) byDate[e.workDate].billable += Number(e.hours);
      else byDate[e.workDate].nonBillable += Number(e.hours);
    }
    if (!weeklyTs?.weekStart) {
      return labels.map((day) => ({ day, billable: 0, nonBillable: 0 }));
    }
    const start = new Date(`${weeklyTs.weekStart}T00:00:00Z`);
    return labels.map((day, idx) => {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + idx);
      const iso = d.toISOString().slice(0, 10);
      return {
        day,
        billable: byDate[iso]?.billable ?? 0,
        nonBillable: byDate[iso]?.nonBillable ?? 0,
      };
    });
  }, [weeklyTs]);

  const formattedDate = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-7">
      {/* Editorial Daily Briefing Header (No generic gradient banner) */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DEC9] pb-6 dark:border-[#2A2621]">
        <div className="flex items-center gap-4">
          <Avatar name={user?.fullName || 'User'} avatarUrl={user?.avatarUrl} size="lg" />
          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-[#8B8275]">
              {formattedDate}
            </div>
            <h1 className="mt-0.5 font-editorial text-3xl font-semibold tracking-tight text-[#1A1815] sm:text-4xl dark:text-[#F4EFE6]">
              {getTimeGreeting()}, {user?.fullName?.split(' ')[0]}.
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {user?.roles.map((r) => (
                <span
                  key={r}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DAC8] bg-[#FDFCF9] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#5E584F] dark:border-[#2E2A24] dark:bg-[#1B1916] dark:text-[#ACA396]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1B4D3E] dark:bg-[#4E9F80]" />
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/attendance-leave"
            className="rounded-full border border-[#D8CFC0] bg-[#FDFCF9] px-4 py-2 text-xs font-semibold text-[#2D2924] transition hover:border-[#1B4D3E] hover:text-[#1B4D3E] dark:border-[#36312A] dark:bg-[#1B1916] dark:text-[#E6DFD3] dark:hover:border-[#4E9F80]"
          >
            Request Leave
          </Link>
          <Link
            to="/timesheets"
            className="rounded-full bg-[#1B4D3E] px-4 py-2 text-xs font-semibold text-[#FDFCF9] shadow-xs transition hover:bg-[#13382D] dark:bg-[#2C6E58] dark:hover:bg-[#235947]"
          >
            Log Time
          </Link>
        </div>
      </header>

      {/* Asymmetric Bento Top Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Signature Focal Card: Live Shift Studio (Deep Forest Pine) */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-[#15362C] p-6 text-[#F5F2EB] shadow-sm lg:col-span-5 dark:border dark:border-[#2B4F42] dark:bg-[#163128]">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#E8B87D]/15 blur-2xl" />

          <div className="relative z-10 flex items-center justify-between">
            <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#A7C4B8]">
              <Clock className="h-3.5 w-3.5 text-[#E8B87D]" />
              Shift Studio
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5F2EB]/15 bg-[#F5F2EB]/10 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#FDFCF9]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isCheckedInActive
                    ? 'bg-[#8CE0B8] animate-live-dot'
                    : todayRecord?.checkOutAt
                      ? 'bg-[#E8B87D]'
                      : 'bg-[#8FB0A2]'
                }`}
              />
              {isCheckedInActive ? 'On Shift' : todayRecord?.checkOutAt ? todayRecord.status : 'Standby'}
            </span>
          </div>

          <div className="relative z-10 my-6">
            <div className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#FDFCF9] sm:text-4xl">
              {isCheckedInActive && todayRecord?.checkInAt
                ? formatElapsed(todayRecord.checkInAt, nowMs)
                : todayRecord?.workMinutes != null
                  ? `${Math.floor(todayRecord.workMinutes / 60)}h ${todayRecord.workMinutes % 60}m`
                  : '00h 00m 00s'}
            </div>
            <div className="mt-2 font-mono text-xs text-[#A7C4B8]">
              {todayRecord?.checkInAt
                ? `In ${new Date(todayRecord.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${
                    todayRecord.checkOutAt
                      ? ` · Out ${new Date(todayRecord.checkOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : ' · Timer running live'
                  }`
                : 'Ready when you are — start your workday below.'}
            </div>
          </div>

          <div className="relative z-10">
            {!todayRecord ? (
              <button
                type="button"
                disabled={checkInMutation.isPending}
                onClick={() => checkInMutation.mutate()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F5F2EB] px-4 py-2.5 text-sm font-semibold text-[#15362C] transition hover:bg-[#E8B87D] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {checkInMutation.isPending ? 'Starting shift…' : 'Clock In Now'}
              </button>
            ) : isCheckedInActive ? (
              <button
                type="button"
                disabled={checkOutMutation.isPending}
                onClick={() => checkOutMutation.mutate()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#C45D3E] px-4 py-2.5 text-sm font-semibold text-[#FDFCF9] transition hover:bg-[#A84A2E] disabled:opacity-60"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                {checkOutMutation.isPending ? 'Ending shift…' : 'Clock Out'}
              </button>
            ) : (
              <Link
                to="/attendance-leave"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#F5F2EB]/20 bg-[#F5F2EB]/10 py-2.5 text-xs font-semibold text-[#FDFCF9] transition hover:bg-[#F5F2EB]/20"
              >
                View Attendance Ledger <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* Right 7-Column Pair: Weekly Hours + Leave Ledger */}
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
          {/* Weekly Hours Pulse */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#7A7267]">
                <TrendingUp className="h-3.5 w-3.5 text-[#1B4D3E] dark:text-[#7CC8AA]" />
                Weekly Pulse
              </span>
              <Link
                to="/timesheets"
                className="text-xs font-semibold text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]"
              >
                Grid →
              </Link>
            </div>

            <div className="my-5">
              <div className="flex items-baseline justify-between">
                <span className="font-editorial text-4xl font-semibold tabular-nums text-[#1A1815] dark:text-[#F4EFE6]">
                  {weeklyTs?.totalHours ?? 0}
                  <span className="ml-0.5 font-mono text-base font-normal text-[#8B8275]">h</span>
                </span>
                <span className="font-mono text-xs text-[#7A7267]">/ 40h ({weeklyHoursPct}%)</span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#2A2621]">
                <div
                  className="h-full rounded-full bg-[#1B4D3E] transition-all duration-500 dark:bg-[#4E9F80]"
                  style={{ width: `${weeklyHoursPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-[#EFE9DC] pt-4 text-xs dark:border-[#28241F]">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#8B8275]">
                  Billable
                </span>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#1B4D3E] dark:text-[#7CC8AA]">
                  {weeklyTs?.billableHours ?? 0}h
                </div>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#8B8275]">
                  Internal
                </span>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#464038] dark:text-[#CFC6B8]">
                  {weeklyTs?.nonBillableHours ?? 0}h
                </div>
              </div>
            </div>
          </div>

          {/* Leave Ledger */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#7A7267]">
                <Calendar className="h-3.5 w-3.5 text-[#C45D3E]" />
                Leave Ledger
              </span>
              <Link
                to="/attendance-leave"
                className="text-xs font-semibold text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]"
              >
                Apply →
              </Link>
            </div>

            <div className="mt-4 space-y-3.5">
              {paidBalances.length === 0 ? (
                <p className="text-xs text-[#8B8275]">No leave balances configured.</p>
              ) : (
                paidBalances.map((b, idx) => {
                  const pct =
                    b.allocatedDays > 0 ? Math.round((b.availableDays / b.allocatedDays) * 100) : 0;
                  const barColors = [
                    'bg-[#1B4D3E] dark:bg-[#4E9F80]',
                    'bg-[#C45D3E]',
                    'bg-[#C99738]',
                  ];
                  return (
                    <div key={b.id}>
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium text-[#2D2924] dark:text-[#E6DFD3]">
                          {b.leaveTypeName}
                        </span>
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-[#1A1815] dark:text-[#F4EFE6]">
                          {b.availableDays}
                          <span className="text-[#8B8275]">/{b.allocatedDays}d</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#2A2621]">
                        <div
                          className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Manager / HR / Admin Action Center */}
      {isManager && (pendingLeaves.length > 0 || pendingTs.length > 0) && (
        <section className="rounded-3xl border border-[#C45D3E]/30 bg-[#FDFCF9] p-6 dark:border-[#C45D3E]/35 dark:bg-[#1B1916]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#C45D3E]" />
                <h2 className="font-editorial text-xl font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                  Awaiting Your Review
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#7A7267]">
                Approve or decline pending team requests directly from your briefing.
              </p>
            </div>
            <div className="flex gap-4 text-xs font-semibold">
              <Link to="/approvals" className="text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]">
                All Leaves →
              </Link>
              <Link
                to="/timesheet-approvals"
                className="text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]"
              >
                All Timesheets →
              </Link>
            </div>
          </div>

          <div className="grid gap-3.5 md:grid-cols-2">
            {pendingLeaves.map((lr) => (
              <div
                key={lr.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5DEC9] bg-[#F7F4EE] p-4 dark:border-[#2E2A24] dark:bg-[#151311]"
              >
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#C45D3E]/12 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#A84A2E] dark:text-[#F29B8E]">
                    Leave
                  </span>
                  <div className="mt-1.5 truncate text-sm font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                    {lr.employeeName} · {lr.leaveTypeName} ({lr.totalDays}d)
                  </div>
                  <div className="truncate font-mono text-[11px] text-[#7A7267]">
                    {lr.startDate} → {lr.endDate} {lr.reason ? `· ${lr.reason}` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => approveLeaveMut.mutate(lr.id)}
                    className="rounded-full bg-[#1B4D3E] p-2 text-white transition hover:bg-[#13382D] dark:bg-[#2C6E58]"
                    title="Approve"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectLeaveMut.mutate(lr.id)}
                    className="rounded-full border border-[#C45D3E]/40 bg-transparent p-2 text-[#C45D3E] transition hover:bg-[#C45D3E] hover:text-white"
                    title="Reject"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {pendingTs.map((ts) => (
              <div
                key={ts.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5DEC9] bg-[#F7F4EE] p-4 dark:border-[#2E2A24] dark:bg-[#151311]"
              >
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1B4D3E]/12 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#1B4D3E] dark:bg-[#4E9F80]/20 dark:text-[#8CE0B8]">
                    Timesheet
                  </span>
                  <div className="mt-1.5 truncate text-sm font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                    {ts.employeeName} · {ts.hours}h on {ts.projectName}
                  </div>
                  <div className="truncate font-mono text-[11px] text-[#7A7267]">
                    {ts.workDate} · {ts.taskSummary}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => approveTsMut.mutate(ts.id)}
                    className="rounded-full bg-[#1B4D3E] p-2 text-white transition hover:bg-[#13382D] dark:bg-[#2C6E58]"
                    title="Approve"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectTsMut.mutate(ts.id)}
                    className="rounded-full border border-[#C45D3E]/40 bg-transparent p-2 text-[#C45D3E] transition hover:bg-[#C45D3E] hover:text-white"
                    title="Reject"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Personal Insights Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 lg:col-span-7 dark:border-[#2E2A24] dark:bg-[#1B1916]">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                Time Distribution
              </span>
              <h2 className="font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                Daily Hours This Week
              </h2>
            </div>
            <Link
              to="/timesheets"
              className="text-xs font-semibold text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]"
            >
              Timesheet Grid →
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyHoursChart} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DC" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7A7267' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#7A7267' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="billable" name="Billable (h)" stackId="a" fill="#1B4D3E" radius={[0, 0, 0, 0]} />
                <Bar dataKey="nonBillable" name="Internal (h)" stackId="a" fill="#D4C9B4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#7A7267]">
                <Briefcase className="h-3.5 w-3.5 text-[#1B4D3E] dark:text-[#7CC8AA]" />
                Active Projects ({myProjects.length})
              </span>
              <Link
                to="/my-projects"
                className="text-xs font-semibold text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]"
              >
                View All →
              </Link>
            </div>
            {myProjects.length === 0 ? (
              <p className="text-xs text-[#8B8275]">No active project assignments yet.</p>
            ) : (
              <ul className="divide-y divide-[#EFE9DC] text-sm dark:divide-[#28241F]">
                {myProjects.slice(0, 3).map((p) => (
                  <li key={p.allocationId} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0 pr-3">
                      <div className="truncate font-medium text-[#1A1815] dark:text-[#F4EFE6]">
                        {p.projectName}
                      </div>
                      <div className="truncate text-xs text-[#7A7267]">
                        {p.clientName} · {p.roleOnProject || 'Team Member'}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#E2DAC8] bg-[#F5F2EB] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1B4D3E] dark:border-[#2E2A24] dark:bg-[#151311] dark:text-[#7CC8AA]">
                      {p.allocationPercent}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#7A7267]">
                <Wallet className="h-3.5 w-3.5 text-[#C99738]" />
                Latest Payslip
              </span>
              <Link
                to="/payroll"
                className="text-xs font-semibold text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]"
              >
                All Payslips →
              </Link>
            </div>
            {latestPayslip ? (
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-editorial text-2xl font-semibold tabular-nums text-[#1A1815] dark:text-[#F4EFE6]">
                    {latestPayslip.currency} {latestPayslip.netPay}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#7A7267]">
                    {latestPayslip.payYear}-{String(latestPayslip.payMonth).padStart(2, '0')} · Gross{' '}
                    {latestPayslip.currency} {latestPayslip.grossPay}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DAC8] bg-[#F5F2EB] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-[#1B4D3E] dark:border-[#2E2A24] dark:bg-[#151311] dark:text-[#7CC8AA]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      latestPayslip.status === 'PAID' ? 'bg-[#1B4D3E]' : 'bg-[#C99738]'
                    }`}
                  />
                  {latestPayslip.status}
                </span>
              </div>
            ) : (
              <p className="text-xs text-[#8B8275]">No payslips generated yet.</p>
            )}
          </section>
        </div>
      </div>

      {/* Role-Specific Analytics Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {isHrOrAdmin && (
          <section className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                  Organization
                </span>
                <h2 className="flex items-center gap-2 font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                  <Users className="h-4 w-4 text-[#1B4D3E] dark:text-[#7CC8AA]" />
                  Headcount ({employees.length})
                </h2>
              </div>
              <Link
                to="/employees"
                className="text-xs font-semibold text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]"
              >
                Directory →
              </Link>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={headcountByDept} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DC" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#7A7267' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7A7267' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1B4D3E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {isFinanceOrAdmin && analytics && (
          <section className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ProgressRing
                  value={Math.round(Number(analytics.orgUtilizationPercent))}
                  max={100}
                  size={52}
                  strokeWidth={5}
                  colorClass="stroke-[#1B4D3E] dark:stroke-[#4E9F80]"
                  label={`${Math.round(Number(analytics.orgUtilizationPercent))}%`}
                />
                <div>
                  <span className="flex items-center gap-1.5 font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                    <DollarSign className="h-4 w-4 text-[#1B4D3E] dark:text-[#7CC8AA]" />
                    Billing &amp; Utilization
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#7A7267]">
                    {analytics.orgBillableHours}h billable · {analytics.orgNonBillableHours}h internal
                  </span>
                </div>
              </div>
              <Link
                to="/analytics"
                className="text-xs font-semibold text-[#1B4D3E] hover:underline dark:text-[#7CC8AA]"
              >
                Full Analytics →
              </Link>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={billingChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DC" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#7A7267' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#7A7267' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => [`$${val}`, 'Amount']} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {billingChartData.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Upcoming Holidays */}
        <section className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#7A7267]">
              <Calendar className="h-3.5 w-3.5 text-[#C45D3E]" />
              Upcoming Holidays
            </span>
          </div>
          {upcomingHolidays.length === 0 ? (
            <p className="text-sm text-[#8B8275]">No upcoming holidays remaining this year.</p>
          ) : (
            <ul className="divide-y divide-[#EFE9DC] dark:divide-[#28241F]">
              {upcomingHolidays.map((h) => (
                <li key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-[#2D2924] dark:text-[#E6DFD3]">{h.name}</span>
                  <span className="rounded-full border border-[#E5DEC9] bg-[#F5F2EB] px-2.5 py-0.5 font-mono text-xs text-[#5E584F] dark:border-[#2E2A24] dark:bg-[#151311] dark:text-[#ACA396]">
                    {h.holidayDate}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
