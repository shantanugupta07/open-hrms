import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  Plus,
  Square,
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ProgressRing } from '../components/ui/ProgressRing';
import { SlideOver } from '../components/ui/SlideOver';
import { useToast } from '../context/ToastContext';
import {
  applyLeave,
  cancelLeave,
  checkIn,
  checkOut,
  extractErrorMessage,
  fetchHolidays,
  fetchLeaveTypes,
  fetchMyAttendance,
  fetchMyLeaveBalances,
  fetchMyLeaves,
} from '../lib/api';

function formatTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(mins: number | null) {
  if (mins == null) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

const LEAVE_RING_COLORS = [
  'stroke-indigo-600 dark:stroke-indigo-400',
  'stroke-emerald-600 dark:stroke-emerald-400',
  'stroke-amber-500 dark:stroke-amber-400',
  'stroke-violet-600 dark:stroke-violet-400',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AttendanceLeavePage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [tab, setTab] = useState<'leaves' | 'attendance'>('leaves');
  const [showApplyDrawer, setShowApplyDrawer] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [reason, setReason] = useState('');

  // Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayIso, setSelectedDayIso] = useState<string>(todayIso);

  const { data: leaveTypes = [] } = useQuery({
    queryKey: ['leave-types'],
    queryFn: fetchLeaveTypes,
  });
  const { data: balances = [] } = useQuery({
    queryKey: ['my-leave-balances'],
    queryFn: () => fetchMyLeaveBalances(),
  });
  const { data: myLeaves = [] } = useQuery({
    queryKey: ['my-leaves'],
    queryFn: fetchMyLeaves,
  });
  const { data: myAttendance = [] } = useQuery({
    queryKey: ['my-attendance'],
    queryFn: fetchMyAttendance,
  });
  const { data: holidays = [] } = useQuery({
    queryKey: ['holidays', calMonth.getFullYear()],
    queryFn: () => fetchHolidays(calMonth.getFullYear()),
  });

  const todayRecord = myAttendance.find((a) => a.workDate === todayIso);

  const attendanceByDate = useMemo(() => {
    const map = new Map<string, (typeof myAttendance)[number]>();
    for (const a of myAttendance) map.set(a.workDate, a);
    return map;
  }, [myAttendance]);

  const holidayByDate = useMemo(() => {
    const map = new Map<string, (typeof holidays)[number]>();
    for (const h of holidays) map.set(h.holidayDate, h);
    return map;
  }, [holidays]);

  const calendarCells = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { iso: string | null; day: number | null; isWeekend: boolean }[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ iso: null, day: null, isWeekend: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month, d);
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = dateObj.getDay();
      cells.push({ iso, day: d, isWeekend: dow === 0 || dow === 6 });
    }
    return cells;
  }, [calMonth]);

  const selectedAttendance = attendanceByDate.get(selectedDayIso);
  const selectedHoliday = holidayByDate.get(selectedDayIso);

  const checkInMutation = useMutation({
    mutationFn: () => checkIn(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      setError(null);
      notify('Checked in for today.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => checkOut(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      setError(null);
      notify('Checked out for today.', 'info');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const applyMutation = useMutation({
    mutationFn: applyLeave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['my-leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['team-leaves'] });
      setShowApplyDrawer(false);
      setReason('');
      setError(null);
      notify('Leave request submitted for manager approval.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelLeave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['my-leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['team-leaves'] });
      setError(null);
      notify('Leave request cancelled and balance restored.', 'info');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleApplyLeave(e: FormEvent) {
    e.preventDefault();
    const chosenType = leaveTypeId || leaveTypes[0]?.id || '';
    applyMutation.mutate({
      leaveTypeId: chosenType,
      startDate,
      endDate,
      reason: reason || undefined,
    });
  }

  function shiftMonth(delta: number) {
    setCalMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  return (
    <div className="space-y-6">
      {/* Header + Check-In/Out Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance &amp; Leave
          </h1>
          <p className="text-sm text-slate-500">
            Track daily shifts, inspect your monthly calendar, and manage time-off requests
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!todayRecord?.checkInAt ? (
            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => checkInMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {checkInMutation.isPending ? 'Checking in…' : 'Check In'}
            </button>
          ) : !todayRecord.checkOutAt ? (
            <button
              type="button"
              disabled={checkOutMutation.isPending}
              onClick={() => checkOutMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-60"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              {checkOutMutation.isPending ? 'Checking out…' : 'Check Out'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              <Clock className="h-3.5 w-3.5" />
              Shift Complete ({formatDuration(todayRecord.workMinutes)})
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setLeaveTypeId(leaveTypes[0]?.id || '');
              setShowApplyDrawer(true);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Apply Leave
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Leave Balance Progress Ring Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {balances.map((b, idx) => (
          <div
            key={b.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {b.leaveTypeCode}
              </div>
              <div className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                {b.leaveTypeName}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums text-slate-500">
                <span>Used: {b.usedDays}</span>
                <span>Pending: {b.pendingDays}</span>
              </div>
            </div>
            <ProgressRing
              value={b.availableDays}
              max={Math.max(b.allocatedDays, 1)}
              size={60}
              strokeWidth={6}
              colorClass={LEAVE_RING_COLORS[idx % LEAVE_RING_COLORS.length]}
              label={`${b.availableDays}`}
              sublabel={`of ${b.allocatedDays}`}
            />
          </div>
        ))}
      </div>

      {/* Segmented Tab Bar */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab('leaves')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
            tab === 'leaves'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          My Leave Requests ({myLeaves.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('attendance')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
            tab === 'attendance'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Attendance Calendar &amp; Logs ({myAttendance.length})
        </button>
      </div>

      {tab === 'leaves' ? (
        myLeaves.length === 0 ? (
          <EmptyState
            icon={CalendarIcon}
            title="No leave requests yet"
            description="When you apply for annual, sick, or personal leave, you can track approval status here."
            action={
              <button
                type="button"
                onClick={() => {
                  setLeaveTypeId(leaveTypes[0]?.id || '');
                  setShowApplyDrawer(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Apply Leave
              </button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Days</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Reviewer</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myLeaves.map((req) => (
                    <tr key={req.id} className="transition hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {req.leaveTypeName}
                        {req.reason && (
                          <div className="text-xs font-normal text-slate-500">{req.reason}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {req.startDate} → {req.endDate}
                      </td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-slate-800">
                        {req.totalDays}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            req.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : req.status === 'PENDING'
                                ? 'bg-amber-50 text-amber-700'
                                : req.status === 'REJECTED'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {req.reviewerName || '—'}
                        {req.reviewComment && (
                          <div className="text-slate-400">“{req.reviewComment}”</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {(req.status === 'PENDING' || req.status === 'APPROVED') && (
                          <button
                            type="button"
                            onClick={() => cancelMutation.mutate(req.id)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-5">
          {/* Interactive Monthly Attendance Calendar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {calMonth.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
                </h2>
                <p className="text-xs text-slate-500">
                  Click any date to inspect check-in, check-out, and shift duration
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedDayIso(todayIso);
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Legend */}
            <div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Half-Day / On Leave
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Regularized
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-violet-500" /> Holiday
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.iso || cell.day === null) {
                  return <div key={`empty-${idx}`} className="h-12 rounded-xl" />;
                }
                const att = attendanceByDate.get(cell.iso);
                const hol = holidayByDate.get(cell.iso);
                const isSelected = selectedDayIso === cell.iso;
                const isToday = cell.iso === todayIso;

                let dotColor = '';
                if (att?.status === 'PRESENT') dotColor = 'bg-emerald-500';
                else if (att?.status === 'HALF_DAY' || att?.status === 'ON_LEAVE') dotColor = 'bg-amber-500';
                else if (att?.status === 'REGULARIZED') dotColor = 'bg-indigo-500';
                else if (hol) dotColor = 'bg-violet-500';

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDayIso(cell.iso!)}
                    className={`flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-semibold tabular-nums transition ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-xs'
                        : isToday
                          ? 'border-indigo-300 bg-white text-indigo-700'
                          : cell.isWeekend
                            ? 'border-transparent bg-slate-50 text-slate-400 hover:border-slate-200'
                            : 'border-slate-100 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {dotColor && <span className={`mt-1 h-1.5 w-1.5 rounded-full ${dotColor}`} />}
                  </button>
                );
              })}
            </div>

            {/* Selected Day Inspector */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-xs">
              <div className="font-mono font-semibold text-slate-800">{selectedDayIso}</div>
              {selectedHoliday ? (
                <span className="rounded-full bg-violet-50 px-2.5 py-0.5 font-semibold text-violet-700">
                  Holiday: {selectedHoliday.name}
                </span>
              ) : selectedAttendance ? (
                <div className="flex flex-wrap items-center gap-4 text-slate-600">
                  <span>
                    In: <strong className="text-slate-900">{formatTime(selectedAttendance.checkInAt)}</strong>
                  </span>
                  <span>
                    Out: <strong className="text-slate-900">{formatTime(selectedAttendance.checkOutAt)}</strong>
                  </span>
                  <span>
                    Duration:{' '}
                    <strong className="text-slate-900">
                      {formatDuration(selectedAttendance.workMinutes)}
                    </strong>
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                    {selectedAttendance.status}
                  </span>
                </div>
              ) : (
                <span className="text-slate-400">No attendance log recorded for this date.</span>
              )}
            </div>
          </div>

          {/* Detailed Attendance Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Check In</th>
                    <th className="px-4 py-3">Check Out</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myAttendance.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No attendance logs yet. Use Check In above to start your workday.
                      </td>
                    </tr>
                  ) : (
                    myAttendance.map((log) => (
                      <tr key={log.id} className="transition hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                          {log.workDate}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{formatTime(log.checkInAt)}</td>
                        <td className="px-4 py-3 text-slate-700">{formatTime(log.checkOutAt)}</td>
                        <td className="px-4 py-3 font-medium text-slate-700">
                          {formatDuration(log.workMinutes)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {log.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {log.notes || '—'}
                          {log.regularizedByName && ` (Regularized by ${log.regularizedByName})`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Apply Leave Slide-Over */}
      <SlideOver
        open={showApplyDrawer}
        onClose={() => setShowApplyDrawer(false)}
        title="Apply for Leave"
        subtitle="Select your leave type and dates; your manager will be notified automatically"
        size="md"
      >
        <form onSubmit={handleApplyLeave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Leave Type *</label>
            <select
              required
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {leaveTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name} ({lt.code})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Start Date *</label>
              <input
                required
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">End Date *</label>
              <input
                required
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Reason</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional note for your manager…"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowApplyDrawer(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={applyMutation.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {applyMutation.isPending ? 'Submitting…' : 'Submit Request'}
            </button>
          </div>
        </form>
      </SlideOver>
    </div>
  );
}
