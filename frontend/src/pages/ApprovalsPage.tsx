import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  approveLeave,
  extractErrorMessage,
  fetchEmployees,
  fetchTeamAttendance,
  fetchTeamLeaves,
  regularizeAttendance,
  rejectLeave,
} from '../lib/api';

function formatTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ApprovalsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'leaves' | 'attendance'>('leaves');
  const [comments, setComments] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Regularization form
  const [empId, setEmpId] = useState('');
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [inTime, setInTime] = useState('09:00');
  const [outTime, setOutTime] = useState('17:30');
  const [regNotes, setRegNotes] = useState('');

  const { data: teamLeaves = [] } = useQuery({ queryKey: ['team-leaves'], queryFn: fetchTeamLeaves });
  const { data: teamAttendance = [] } = useQuery({ queryKey: ['team-attendance'], queryFn: fetchTeamAttendance });
  const { data: employees = [] } = useQuery({ queryKey: ['employees-all'], queryFn: () => fetchEmployees() });

  const approveMutation = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) => approveLeave(id, comment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['my-leave-balances'] });
      setError(null);
      setFeedback('Leave request approved.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) => rejectLeave(id, comment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['my-leave-balances'] });
      setError(null);
      setFeedback('Leave request rejected.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const regularizeMutation = useMutation({
    mutationFn: regularizeAttendance,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      setRegNotes('');
      setError(null);
      setFeedback('Attendance record regularized.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleRegularize(e: FormEvent) {
    e.preventDefault();
    const targetEmp = empId || employees[0]?.id;
    if (!targetEmp) return;
    regularizeMutation.mutate({
      employeeId: targetEmp,
      workDate,
      checkInAt: new Date(`${workDate}T${inTime}:00Z`).toISOString(),
      checkOutAt: new Date(`${workDate}T${outTime}:00Z`).toISOString(),
      notes: regNotes || undefined,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Team Approvals &amp; Attendance</h1>
          <p className="text-sm text-slate-500">Review team leave requests and regularize attendance entries</p>
        </div>
        <div className="flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('leaves')}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'leaves' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Leave Queue ({teamLeaves.filter((l) => l.status === 'PENDING').length} pending)
          </button>
          <button
            type="button"
            onClick={() => setTab('attendance')}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'attendance' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Team Attendance ({teamAttendance.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {feedback}
        </div>
      )}

      {tab === 'leaves' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Leave</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teamLeaves.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    No team leave requests found.
                  </td>
                </tr>
              ) : (
                teamLeaves.map((lr) => (
                  <tr key={lr.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{lr.employeeName}</div>
                      <div className="text-xs text-slate-500">{lr.employeeCode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {lr.leaveTypeName} ({lr.totalDays}d)
                      </div>
                      <div className="text-xs text-slate-500">{lr.reason || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {lr.startDate} → {lr.endDate}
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
                      {lr.status === 'PENDING' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            placeholder="Optional comment"
                            value={comments[lr.id] || ''}
                            onChange={(e) => setComments((c) => ({ ...c, [lr.id]: e.target.value }))}
                            className="w-36 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => approveMutation.mutate({ id: lr.id, comment: comments[lr.id] })}
                            className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectMutation.mutate({ id: lr.id, comment: comments[lr.id] })}
                            className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {lr.reviewerName ? `${lr.reviewerName}: ${lr.reviewComment || 'Reviewed'}` : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">In / Out</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teamAttendance.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{a.employeeName}</div>
                      <div className="text-xs text-slate-500">{a.employeeCode}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{a.workDate}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatTime(a.checkInAt)} → {formatTime(a.checkOutAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                        {a.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleRegularize}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-semibold text-slate-900">Regularize Attendance</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Employee *</label>
              <select
                required
                value={empId}
                onChange={(e) => setEmpId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select employee</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Work Date *</label>
              <input
                required
                type="date"
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Check In (UTC)</label>
                <input
                  required
                  type="time"
                  value={inTime}
                  onChange={(e) => setInTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Check Out (UTC)</label>
                <input
                  required
                  type="time"
                  value={outTime}
                  onChange={(e) => setOutTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
              <input
                placeholder="Reason for regularization"
                value={regNotes}
                onChange={(e) => setRegNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={regularizeMutation.isPending}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {regularizeMutation.isPending ? 'Saving…' : 'Save Regularization'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
