import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  approveTimesheet,
  extractErrorMessage,
  fetchTeamTimesheets,
  rejectTimesheet,
} from '../lib/api';
import type { TimesheetStatus } from '../lib/types';

export function TimesheetApprovalsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<TimesheetStatus | ''>('SUBMITTED');
  const [comments, setComments] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: entries = [] } = useQuery({
    queryKey: ['team-timesheets', statusFilter],
    queryFn: () => fetchTeamTimesheets(statusFilter),
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) => approveTimesheet(id, comment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-timesheets'] });
      setError(null);
      setFeedback('Timesheet entry approved.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) => rejectTimesheet(id, comment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-timesheets'] });
      setError(null);
      setFeedback('Timesheet entry rejected.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Timesheet Approval Inbox</h1>
          <p className="text-sm text-slate-500">Review and approve submitted team timesheets for client billing</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TimesheetStatus | '')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="SUBMITTED">Submitted (Pending Review)</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All Statuses</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {feedback}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Project &amp; Task</th>
              <th className="px-4 py-3">Date &amp; Hours</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Review</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No timesheet entries in this view.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{entry.employeeName}</div>
                    <div className="text-xs text-slate-500">{entry.employeeCode}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">
                      {entry.projectName} ({entry.billable ? 'Billable' : 'Non-billable'})
                    </div>
                    <div className="text-xs text-slate-500">{entry.taskSummary}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{entry.hours}h</div>
                    <div className="text-xs text-slate-500">{entry.workDate}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        entry.status === 'APPROVED' || entry.status === 'INVOICED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : entry.status === 'SUBMITTED'
                            ? 'bg-amber-50 text-amber-700'
                            : entry.status === 'REJECTED'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {entry.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {entry.status === 'SUBMITTED' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          placeholder="Optional comment"
                          value={comments[entry.id] || ''}
                          onChange={(e) => setComments((c) => ({ ...c, [entry.id]: e.target.value }))}
                          className="w-36 rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => approveMutation.mutate({ id: entry.id, comment: comments[entry.id] })}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectMutation.mutate({ id: entry.id, comment: comments[entry.id] })}
                          className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {entry.reviewerName ? `${entry.reviewerName}: ${entry.reviewComment || 'Reviewed'}` : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
