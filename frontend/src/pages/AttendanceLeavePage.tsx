import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  applyLeave,
  cancelLeave,
  checkIn,
  checkOut,
  extractErrorMessage,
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

export function AttendanceLeavePage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'leaves' | 'attendance'>('leaves');
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [reason, setReason] = useState('');

  const { data: leaveTypes = [] } = useQuery({ queryKey: ['leave-types'], queryFn: fetchLeaveTypes });
  const { data: balances = [] } = useQuery({ queryKey: ['my-leave-balances'], queryFn: () => fetchMyLeaveBalances() });
  const { data: myLeaves = [] } = useQuery({ queryKey: ['my-leaves'], queryFn: fetchMyLeaves });
  const { data: myAttendance = [] } = useQuery({ queryKey: ['my-attendance'], queryFn: fetchMyAttendance });

  const todayRecord = myAttendance.find((a) => a.workDate === todayIso);

  const checkInMutation = useMutation({
    mutationFn: () => checkIn(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      setError(null);
      setFeedback('Checked in for today.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => checkOut(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      setError(null);
      setFeedback('Checked out for today.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const applyMutation = useMutation({
    mutationFn: applyLeave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['my-leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['team-leaves'] });
      setShowApplyModal(false);
      setReason('');
      setError(null);
      setFeedback('Leave request submitted for manager approval.');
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
      setFeedback('Leave request cancelled and balance restored.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleApply(e: FormEvent) {
    e.preventDefault();
    const chosenType = leaveTypeId || leaveTypes[0]?.id;
    if (!chosenType) return;
    applyMutation.mutate({ leaveTypeId: chosenType, startDate, endDate, reason: reason || undefined });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">My Attendance &amp; Leave</h1>
          <p className="text-sm text-slate-500">Daily check-in/out, leave balances, and leave applications</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLeaveTypeId(leaveTypes[0]?.id || '');
            setError(null);
            setShowApplyModal(true);
          }}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          + Apply Leave
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {feedback}
        </div>
      )}

      {/* Today's Check-in / Check-out Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Today ({todayIso})</div>
          <div className="mt-1 text-base font-semibold text-slate-900">
            {!todayRecord
              ? 'Not checked in yet'
              : todayRecord.checkOutAt
                ? `Completed · ${formatDuration(todayRecord.workMinutes)} (${todayRecord.status})`
                : `Checked in at ${formatTime(todayRecord.checkInAt)}`}
          </div>
          {todayRecord && (
            <div className="mt-0.5 text-xs text-slate-500">
              In: {formatTime(todayRecord.checkInAt)} · Out: {formatTime(todayRecord.checkOutAt)}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {!todayRecord && (
            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => checkInMutation.mutate()}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {checkInMutation.isPending ? 'Checking in…' : 'Check In'}
            </button>
          )}
          {todayRecord && !todayRecord.checkOutAt && (
            <button
              type="button"
              disabled={checkOutMutation.isPending}
              onClick={() => checkOutMutation.mutate()}
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {checkOutMutation.isPending ? 'Checking out…' : 'Check Out'}
            </button>
          )}
        </div>
      </div>

      {/* Leave Balance Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {balances.map((b) => (
          <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">{b.leaveTypeName}</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                {b.paid ? 'Paid' : 'Unpaid'}
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold text-indigo-700">
              {b.paid ? b.availableDays : '∞'}
              {b.paid && <span className="text-xs font-normal text-slate-500"> / {b.allocatedDays} days</span>}
            </div>
            <div className="mt-2 flex gap-3 text-xs text-slate-500">
              <span>Used: {b.usedDays}</span>
              <span>Pending: {b.pendingDays}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('leaves')}
          className={`border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'leaves' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'
          }`}
        >
          My Leave Requests ({myLeaves.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('attendance')}
          className={`border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'attendance' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'
          }`}
        >
          My Attendance History ({myAttendance.length})
        </button>
      </div>

      {tab === 'leaves' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myLeaves.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    No leave requests yet.
                  </td>
                </tr>
              ) : (
                myLeaves.map((lr) => (
                  <tr key={lr.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{lr.leaveTypeName}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {lr.startDate} → {lr.endDate}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{lr.totalDays}</td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{lr.reason || '—'}</div>
                      {lr.reviewComment && (
                        <div className="text-xs text-slate-400">
                          Review ({lr.reviewerName}): {lr.reviewComment}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          lr.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : lr.status === 'REJECTED'
                              ? 'bg-red-50 text-red-700'
                              : lr.status === 'PENDING'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {lr.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {lr.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => cancelMutation.mutate(lr.id)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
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
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    No attendance records for this month.
                  </td>
                </tr>
              ) : (
                myAttendance.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{a.workDate}</td>
                    <td className="px-4 py-3 text-slate-700">{formatTime(a.checkInAt)}</td>
                    <td className="px-4 py-3 text-slate-700">{formatTime(a.checkOutAt)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{formatDuration(a.workMinutes)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                        {a.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{a.notes || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showApplyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Apply for Leave</h2>
              <button
                type="button"
                onClick={() => setShowApplyModal(false)}
                className="text-sm text-slate-500 hover:text-slate-900"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleApply} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Leave Type *</label>
                <select
                  required
                  value={leaveTypeId}
                  onChange={(e) => setLeaveTypeId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {leaveTypes.map((lt) => (
                    <option key={lt.id} value={lt.id}>
                      {lt.name} ({lt.paid ? 'Paid' : 'Unpaid'})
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">End Date *</label>
                  <input
                    required
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Reason</label>
                <textarea
                  rows={3}
                  placeholder="Optional reason for your manager"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={applyMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {applyMutation.isPending ? 'Submitting…' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
