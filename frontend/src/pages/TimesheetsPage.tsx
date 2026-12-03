import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createTimesheetEntry,
  deleteTimesheetEntry,
  extractErrorMessage,
  fetchMyProjects,
  fetchMyWeeklyTimesheet,
  submitTimesheetWeek,
} from '../lib/api';

function getMondayIso(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function shiftDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function TimesheetsPage() {
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => getMondayIso(new Date()));
  const [projectId, setProjectId] = useState('');
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [taskSummary, setTaskSummary] = useState('');
  const [hours, setHours] = useState('8');
  const [billable, setBillable] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: myProjects = [] } = useQuery({ queryKey: ['my-projects'], queryFn: fetchMyProjects });
  const { data: weekly } = useQuery({
    queryKey: ['my-weekly-timesheet', weekStart],
    queryFn: () => fetchMyWeeklyTimesheet(weekStart),
  });

  const createMutation = useMutation({
    mutationFn: createTimesheetEntry,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-weekly-timesheet', weekStart] });
      setTaskSummary('');
      setError(null);
      setFeedback('Timesheet entry logged as DRAFT.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTimesheetEntry,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-weekly-timesheet', weekStart] });
      setError(null);
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const submitWeekMutation = useMutation({
    mutationFn: () => submitTimesheetWeek(weekStart),
    onSuccess: (submitted) => {
      queryClient.invalidateQueries({ queryKey: ['my-weekly-timesheet', weekStart] });
      queryClient.invalidateQueries({ queryKey: ['team-timesheets'] });
      setError(null);
      setFeedback(`Submitted ${submitted.length} timesheet entries for manager approval.`);
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const chosenProj = projectId || myProjects[0]?.id;
    if (!chosenProj) {
      setError('No active projects assigned to your profile.');
      return;
    }
    createMutation.mutate({
      projectId: chosenProj,
      workDate,
      taskSummary,
      hours: Number(hours),
      billable,
    });
  }

  const hasSubmittable = Boolean(
    weekly?.entries.some((e) => e.status === 'DRAFT' || e.status === 'REJECTED'),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Weekly Timesheet</h1>
          <p className="text-sm text-slate-500">Log project hours and submit weekly timesheets for manager approval</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftDays(w, -7))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            ← Prev Week
          </button>
          <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 border border-slate-200">
            {weekly ? `${weekly.weekStart} to ${weekly.weekEnd}` : weekStart}
          </span>
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftDays(w, 7))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Next Week →
          </button>
          <button
            type="button"
            disabled={!hasSubmittable || submitWeekMutation.isPending}
            onClick={() => submitWeekMutation.mutate()}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitWeekMutation.isPending ? 'Submitting…' : 'Submit Week'}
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

      {/* Streams-computed Billable vs Non-Billable Summary */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs uppercase text-slate-500">Total Hours</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{weekly?.totalHours ?? 0}h</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs uppercase text-slate-500">Billable Hours</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{weekly?.billableHours ?? 0}h</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs uppercase text-slate-500">Non-Billable</div>
          <div className="mt-1 text-2xl font-bold text-slate-700">{weekly?.nonBillableHours ?? 0}h</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs uppercase text-slate-500">Billable Ratio</div>
          <div className="mt-1 text-2xl font-bold text-indigo-700">{weekly?.billableRatioPercent ?? 0}%</div>
        </div>
      </div>

      {/* Add Entry Form */}
      <form
        onSubmit={handleAdd}
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-12"
      >
        <div className="sm:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-700">Project *</label>
          <select
            required
            value={projectId || myProjects[0]?.id || ''}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
          >
            {myProjects.length === 0 ? (
              <option value="">No allocated projects</option>
            ) : (
              myProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))
            )}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-700">Date *</label>
          <input
            required
            type="date"
            value={workDate}
            onChange={(e) => setWorkDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="mb-1 block text-xs font-medium text-slate-700">Task Summary *</label>
          <input
            required
            placeholder="What did you work on?"
            value={taskSummary}
            onChange={(e) => setTaskSummary(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-1">
          <label className="mb-1 block text-xs font-medium text-slate-700">Hours *</label>
          <input
            required
            type="number"
            min="0.25"
            max="24"
            step="0.25"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
          />
        </div>
        <div className="flex items-end justify-between gap-2 sm:col-span-2">
          <label className="flex items-center gap-1.5 pb-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={billable}
              onChange={(e) => setBillable(e.target.checked)}
            />
            Billable
          </label>
          <button
            type="submit"
            disabled={createMutation.isPending || myProjects.length === 0}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            + Log
          </button>
        </div>
      </form>

      {/* Weekly Entries Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Task Summary</th>
              <th className="px-4 py-3">Hours</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!weekly || weekly.entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                  No entries logged for this week.
                </td>
              </tr>
            ) : (
              weekly.entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{entry.workDate}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{entry.projectName}</div>
                    <div className="text-xs text-slate-400">
                      {entry.clientName} · {entry.billable ? 'Billable' : 'Non-billable'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>{entry.taskSummary}</div>
                    {entry.reviewComment && (
                      <div className="text-xs text-slate-400">
                        Review ({entry.reviewerName}): {entry.reviewComment}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{entry.hours}h</td>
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
                    {(entry.status === 'DRAFT' || entry.status === 'REJECTED') && (
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(entry.id)}
                        className="text-xs font-medium text-red-600 hover:underline"
                      >
                        Delete
                      </button>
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
