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
      notify('Checked in! Have a productive day.');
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
      { label: 'Invoiced', value: Number(analytics.totalInvoiced), color: '#4f46e5' },
      { label: 'Collected', value: Number(analytics.totalCollected), color: '#10b981' },
      { label: 'Outstanding', value: Number(analytics.totalOutstanding), color: '#f59e0b' },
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

  return (
    <div className="space-y-6">
      {/* Hero Greeting Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 p-6 text-white shadow-sm">
        <div className="flex items-center gap-4">
          <Avatar name={user?.fullName || 'User'} avatarUrl={user?.avatarUrl} size="lg" />
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-indigo-200">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Welcome back, {user?.fullName?.split(' ')[0]}</h1>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {user?.roles.map((r) => (
                <span key={r} className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/attendance-leave"
            className="rounded-lg bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-xs hover:bg-white/25"
          >
            Apply Leave
          </Link>
          <Link
            to="/timesheets"
            className="rounded-lg bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-xs hover:bg-white/25"
          >
            Log Time
          </Link>
          <Link
            to="/settings"
            className="rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-xs hover:bg-indigo-50"
          >
            My Profile
          </Link>
        </div>
      </div>

      {/* Personal Productivity Row (Every User) */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Live Attendance Timer */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Clock className="h-4 w-4 text-indigo-600" />
              Today&apos;s Attendance
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isCheckedInActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : todayRecord?.checkOutAt
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isCheckedInActive ? 'Live' : todayRecord?.checkOutAt ? todayRecord.status : 'Not Checked In'}
            </span>
          </div>

          <div className="my-4">
            <div className="font-mono text-2xl font-bold text-slate-900">
              {isCheckedInActive && todayRecord?.checkInAt
                ? formatElapsed(todayRecord.checkInAt, nowMs)
                : todayRecord?.workMinutes != null
                  ? `${Math.floor(todayRecord.workMinutes / 60)}h ${todayRecord.workMinutes % 60}m`
                  : '00h 00m 00s'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {todayRecord?.checkInAt
                ? `In: ${new Date(todayRecord.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${
                    todayRecord.checkOutAt
                      ? ` · Out: ${new Date(todayRecord.checkOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : ''
                  }`
                : 'Click below to start your workday'}
            </div>
          </div>

          {!todayRecord ? (
            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => checkInMutation.mutate()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {checkInMutation.isPending ? 'Checking in…' : 'Check In Now'}
            </button>
          ) : isCheckedInActive ? (
            <button
              type="button"
              disabled={checkOutMutation.isPending}
              onClick={() => checkOutMutation.mutate()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              <Square className="h-4 w-4" />
              {checkOutMutation.isPending ? 'Checking out…' : 'Check Out'}
            </button>
          ) : (
            <Link
              to="/attendance-leave"
              className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              View Attendance History <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {/* My Leave Balances */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Calendar className="h-4 w-4 text-emerald-600" />
              Leave Balances
            </span>
            <Link to="/attendance-leave" className="text-xs font-medium text-indigo-600 hover:underline">
              Apply →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {paidBalances.length === 0 ? (
              <p className="text-xs text-slate-400">No leave balances configured.</p>
            ) : (
              paidBalances.map((b) => {
                const pct = b.allocatedDays > 0 ? Math.round((b.availableDays / b.allocatedDays) * 100) : 0;
                return (
                  <div key={b.id}>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{b.leaveTypeName}</span>
                      <span className="font-semibold text-slate-900">
                        {b.availableDays} / {b.allocatedDays}d
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Weekly Timesheet Progress */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <TrendingUp className="h-4 w-4 text-violet-600" />
              This Week&apos;s Hours
            </span>
            <Link to="/timesheets" className="text-xs font-medium text-indigo-600 hover:underline">
              Open Grid →
            </Link>
          </div>

          <div className="my-3">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-slate-900">{weeklyTs?.totalHours ?? 0}h</span>
              <span className="text-xs text-slate-500">Target: 40h ({weeklyHoursPct}%)</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                style={{ width: `${weeklyHoursPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
            <div>
              <span className="text-slate-400">Billable</span>
              <div className="font-semibold text-emerald-700">{weeklyTs?.billableHours ?? 0}h</div>
            </div>
            <div>
              <span className="text-slate-400">Non-Billable</span>
              <div className="font-semibold text-slate-700">{weeklyTs?.nonBillableHours ?? 0}h</div>
            </div>
          </div>
        </div>
      </div>

      {/* Manager / HR / Admin Action Center */}
      {isManager && (pendingLeaves.length > 0 || pendingTs.length > 0) && (
        <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Action Required — Team Approvals</h2>
              <p className="text-xs text-slate-500">Approve or reject pending requests directly from your dashboard</p>
            </div>
            <div className="flex gap-3 text-xs font-medium">
              <Link to="/approvals" className="text-indigo-600 hover:underline">
                All Leaves →
              </Link>
              <Link to="/timesheet-approvals" className="text-indigo-600 hover:underline">
                All Timesheets →
              </Link>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {pendingLeaves.map((lr) => (
              <div
                key={lr.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                    Leave
                  </span>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {lr.employeeName} · {lr.leaveTypeName} ({lr.totalDays}d)
                  </div>
                  <div className="text-xs text-slate-500">
                    {lr.startDate} → {lr.endDate} {lr.reason ? `· ${lr.reason}` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => approveLeaveMut.mutate(lr.id)}
                    className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700"
                    title="Approve"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectLeaveMut.mutate(lr.id)}
                    className="rounded-lg bg-red-600 p-2 text-white hover:bg-red-700"
                    title="Reject"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            {pendingTs.map((ts) => (
              <div
                key={ts.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div>
                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-800">
                    Timesheet
                  </span>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {ts.employeeName} · {ts.hours}h on {ts.projectName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {ts.workDate} · {ts.taskSummary}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => approveTsMut.mutate(ts.id)}
                    className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700"
                    title="Approve"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectTsMut.mutate(ts.id)}
                    className="rounded-lg bg-red-600 p-2 text-white hover:bg-red-700"
                    title="Reject"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Employee Personal Insights Row: Daily Hours Chart + My Projects & Latest Payslip */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-indigo-600" />
              My Daily Hours This Week
            </span>
            <Link to="/timesheets" className="text-xs font-medium text-indigo-600 hover:underline">
              Timesheet Grid →
            </Link>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyHoursChart} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="billable" name="Billable (h)" stackId="a" fill="#10b981" />
                <Bar dataKey="nonBillable" name="Non-Billable (h)" stackId="a" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Briefcase className="h-4 w-4 text-indigo-600" />
                My Active Projects ({myProjects.length})
              </span>
              <Link to="/my-projects" className="text-xs font-medium text-indigo-600 hover:underline">
                View All →
              </Link>
            </div>
            {myProjects.length === 0 ? (
              <p className="text-xs text-slate-400">No active project assignments yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {myProjects.slice(0, 3).map((p) => (
                  <li key={p.allocationId} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-medium text-slate-900">{p.projectName}</div>
                      <div className="text-xs text-slate-500">
                        {p.clientName} · {p.roleOnProject || 'Team Member'}
                      </div>
                    </div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {p.allocationPercent}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Wallet className="h-4 w-4 text-emerald-600" />
                Latest Payslip
              </span>
              <Link to="/payroll" className="text-xs font-medium text-indigo-600 hover:underline">
                All Payslips →
              </Link>
            </div>
            {latestPayslip ? (
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xl font-bold text-slate-900">
                    {latestPayslip.currency} {latestPayslip.netPay}
                  </div>
                  <div className="text-xs text-slate-500">
                    Period {latestPayslip.payYear}-{String(latestPayslip.payMonth).padStart(2, '0')} · Gross{' '}
                    {latestPayslip.currency} {latestPayslip.grossPay}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    latestPayslip.status === 'PAID'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {latestPayslip.status}
                </span>
              </div>
            ) : (
              <p className="text-xs text-slate-400">No payslips generated yet.</p>
            )}
          </section>
        </div>
      </div>

      {/* Role-Specific Visual Analytics Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {isHrOrAdmin && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Users className="h-4 w-4 text-indigo-600" />
                Headcount by Department ({employees.length} total)
              </span>
              <Link to="/employees" className="text-xs font-medium text-indigo-600 hover:underline">
                Directory →
              </Link>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={headcountByDept} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {isFinanceOrAdmin && analytics && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ProgressRing
                  value={Math.round(Number(analytics.orgUtilizationPercent))}
                  max={100}
                  size={52}
                  strokeWidth={5}
                  colorClass="stroke-emerald-600 dark:stroke-emerald-400"
                  label={`${Math.round(Number(analytics.orgUtilizationPercent))}%`}
                />
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <DollarSign className="h-4 w-4 text-emerald-600" />
                    Billing &amp; Utilization (YTD)
                  </span>
                  <span className="text-xs tabular-nums text-slate-500">
                    {analytics.orgBillableHours}h billable · {analytics.orgNonBillableHours}h internal
                  </span>
                </div>
              </div>
              <Link to="/analytics" className="text-xs font-medium text-indigo-600 hover:underline">
                Full Analytics →
              </Link>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={billingChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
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

        {/* Upcoming Holidays (always helpful, especially for pure EMPLOYEE / MANAGER roles) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Calendar className="h-4 w-4 text-rose-500" />
              Upcoming Company Holidays
            </span>
          </div>
          {upcomingHolidays.length === 0 ? (
            <p className="text-sm text-slate-400">No upcoming holidays remaining this year.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingHolidays.map((h) => (
                <li key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-slate-800">{h.name}</span>
                  <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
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
