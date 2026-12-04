import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, ArrowRightLeft, Award, TrendingDown, TrendingUp, X } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  assignEmployeeManager,
  extractErrorMessage,
  fetchDepartments,
  fetchDesignations,
  fetchEmployee,
  fetchEmployeeJobChanges,
  fetchEmployees,
  recordEmployeeJobChange,
} from '../lib/api';
import type { JobChangeType } from '../lib/types';

const CHANGE_BADGE: Record<JobChangeType, { label: string; bg: string; dot: string }> = {
  PROMOTION: { label: 'Promotion', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  DEMOTION: { label: 'Demotion', bg: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  TRANSFER: { label: 'Transfer', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { hasAnyRole } = useAuth();
  const { notify } = useToast();
  const canManage = hasAnyRole('ADMIN', 'HR');
  const queryClient = useQueryClient();

  const [selectedManagerId, setSelectedManagerId] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Promote / Demote / Transfer modal state
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [changeType, setChangeType] = useState<JobChangeType>('PROMOTION');
  const [newDesignationId, setNewDesignationId] = useState('');
  const [newDepartmentId, setNewDepartmentId] = useState('');
  const [newBaseSalary, setNewBaseSalary] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(todayIso());
  const [reason, setReason] = useState('');

  const { data: employee, isLoading } = useQuery({
    queryKey: ['employee', id],
    queryFn: () => fetchEmployee(id!),
    enabled: Boolean(id),
  });

  const { data: allEmployees = [] } = useQuery({
    queryKey: ['employees-all'],
    queryFn: () => fetchEmployees(),
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
    enabled: canManage,
  });

  const { data: designations = [] } = useQuery({
    queryKey: ['designations'],
    queryFn: () => fetchDesignations(),
    enabled: canManage,
  });

  const { data: jobChanges = [] } = useQuery({
    queryKey: ['employee-job-changes', id],
    queryFn: () => fetchEmployeeJobChanges(id!),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (employee) {
      setSelectedManagerId(employee.reportingManagerId || '');
    }
  }, [employee]);

  function openJobChangeModal(initialType: JobChangeType) {
    setChangeType(initialType);
    setNewDesignationId(employee?.designationId || '');
    setNewDepartmentId(employee?.departmentId || '');
    setNewBaseSalary('');
    setEffectiveDate(todayIso());
    setReason('');
    setJobModalOpen(true);
  }

  const managerMutation = useMutation({
    mutationFn: (mgrId: string | null) => assignEmployeeManager(id!, mgrId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employee', id] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['org-tree'] });
      setError(null);
      setMessage('Reporting manager updated successfully.');
    },
    onError: (err) => {
      setMessage(null);
      setError(extractErrorMessage(err));
    },
  });

  const jobChangeMutation = useMutation({
    mutationFn: () =>
      recordEmployeeJobChange(id!, {
        changeType,
        newDesignationId: newDesignationId || null,
        newDepartmentId: newDepartmentId || null,
        newBaseSalary: newBaseSalary.trim() !== '' ? Number(newBaseSalary) : null,
        effectiveDate,
        reason: reason.trim() || undefined,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['employee', id] });
      queryClient.invalidateQueries({ queryKey: ['employee-job-changes', id] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employees-all'] });
      queryClient.invalidateQueries({ queryKey: ['org-tree'] });
      queryClient.invalidateQueries({ queryKey: ['salary-structures'] });
      setJobModalOpen(false);
      notify(`${CHANGE_BADGE[created.changeType].label} recorded for ${created.employeeName}.`);
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  function handleAssignManager(e: FormEvent) {
    e.preventDefault();
    managerMutation.mutate(selectedManagerId || null);
  }

  function handleSubmitJobChange(e: FormEvent) {
    e.preventDefault();
    jobChangeMutation.mutate();
  }

  if (isLoading || !employee) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading employee profile…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={employee.fullName} avatarUrl={employee.avatarUrl} size="lg" />
          <div>
            <Link to="/employees" className="text-xs font-medium text-indigo-600 hover:underline">
              ← Back to Employee Directory
            </Link>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">{employee.fullName}</h1>
            <p className="text-sm text-slate-500">
              {employee.employeeCode} · {employee.designationTitle || 'No designation'} ·{' '}
              {employee.departmentName || 'No department'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => openJobChangeModal('PROMOTION')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                Promote
              </button>
              <button
                type="button"
                onClick={() => openJobChangeModal('DEMOTION')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <TrendingDown className="h-3.5 w-3.5" />
                Demote
              </button>
            </>
          )}
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            {employee.employmentStatus}
          </span>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Employment Details</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Work Email</dt>
              <dd className="font-medium text-slate-900">{employee.workEmail}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Phone</dt>
              <dd className="font-medium text-slate-900">{employee.phone || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Employment Type</dt>
              <dd className="font-medium text-slate-900">{employee.employmentType}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Join Date</dt>
              <dd className="font-medium text-slate-900">{employee.joinDate}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Current Reporting Manager</dt>
              <dd className="font-medium text-slate-900">{employee.reportingManagerName || 'None (Top-level)'}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-2 text-base font-semibold text-slate-900">Reporting Manager Assignment</h2>
          <p className="mb-4 text-xs text-slate-500">
            Circular reporting chains (e.g. assigning a subordinate or self as manager) are automatically blocked.
          </p>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          {message && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {message}
            </div>
          )}

          {canManage ? (
            <form onSubmit={handleAssignManager} className="space-y-4">
              <select
                value={selectedManagerId}
                onChange={(e) => setSelectedManagerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">None (Top-level)</option>
                {allEmployees.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.employeeCode})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={managerMutation.isPending}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {managerMutation.isPending ? 'Saving…' : 'Update Reporting Manager'}
              </button>
            </form>
          ) : (
            <p className="text-sm text-slate-500">Only ADMIN or HR can reassign reporting managers.</p>
          )}
        </div>
      </div>

      {/* Career & Promotion History */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Career &amp; Promotion History</h2>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => openJobChangeModal('TRANSFER')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Record Transfer
            </button>
          )}
        </div>

        {jobChanges.length === 0 ? (
          <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            No promotions, demotions, or transfers recorded yet.
          </p>
        ) : (
          <ol className="relative ml-3 space-y-5 border-l border-slate-200 pl-6">
            {jobChanges.map((jc) => {
              const badge = CHANGE_BADGE[jc.changeType];
              const deptChanged = jc.previousDepartmentName !== jc.newDepartmentName;
              const salaryChanged =
                jc.newBaseSalary !== null && jc.newBaseSalary !== jc.previousBaseSalary;
              return (
                <li key={jc.id} className="relative">
                  <span
                    className={`absolute -left-[31px] top-1.5 h-3 w-3 rounded-full ring-4 ring-white ${badge.dot}`}
                  />
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.bg}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        Effective {jc.effectiveDate}
                      </span>
                    </div>

                    <div className="mt-2.5 space-y-1 text-sm">
                      <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                        <span className="text-slate-500">
                          {jc.previousDesignationTitle || 'Unassigned'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <span>{jc.newDesignationTitle || 'Unassigned'}</span>
                      </div>

                      {deptChanged && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                          <span>Department:</span>
                          <span className="text-slate-400">
                            {jc.previousDepartmentName || 'None'}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <span className="font-medium text-slate-800">
                            {jc.newDepartmentName || 'None'}
                          </span>
                        </div>
                      )}

                      {salaryChanged && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                          <span>Base Salary:</span>
                          <span className="text-slate-400">
                            {jc.previousBaseSalary !== null
                              ? `$${Number(jc.previousBaseSalary).toLocaleString()}`
                              : 'Not set'}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <span className="font-semibold text-emerald-700">
                            ${Number(jc.newBaseSalary).toLocaleString()}
                          </span>
                        </div>
                      )}

                      {jc.reason && (
                        <p className="pt-1 text-xs italic text-slate-600">“{jc.reason}”</p>
                      )}
                    </div>

                    <div className="mt-2 text-[11px] text-slate-400">
                      Recorded by {jc.recordedBy}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Promote / Demote / Transfer Modal */}
      {jobModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          onClick={() => setJobModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Record Career Change</h2>
                <p className="text-xs text-slate-500">
                  {employee.fullName} · Currently {employee.designationTitle || 'No designation'} (
                  {employee.departmentName || 'No department'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJobModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitJobChange} className="space-y-4">
              {/* Change Type Toggle Pills */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Change Type *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['PROMOTION', 'DEMOTION', 'TRANSFER'] as JobChangeType[]).map((type) => {
                    const active = changeType === type;
                    const activeStyles =
                      type === 'PROMOTION'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                        : type === 'DEMOTION'
                          ? 'border-amber-500 bg-amber-50 text-amber-800'
                          : 'border-indigo-500 bg-indigo-50 text-indigo-800';
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setChangeType(type)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? activeStyles
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {CHANGE_BADGE[type].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    New Designation
                  </label>
                  <select
                    value={newDesignationId}
                    onChange={(e) => setNewDesignationId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Keep current</option>
                    {designations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                        {d.level ? ` (${d.level})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    New Department
                  </label>
                  <select
                    value={newDepartmentId}
                    onChange={(e) => setNewDepartmentId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Keep current</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    New Base Salary (Optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Leave blank to keep current"
                    value={newBaseSalary}
                    onChange={(e) => setNewBaseSalary(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Effective Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Reason / Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder="e.g., Annual review promotion for leading Q3 architecture delivery"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setJobModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={jobChangeMutation.isPending}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                    changeType === 'PROMOTION'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : changeType === 'DEMOTION'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  {jobChangeMutation.isPending
                    ? 'Saving…'
                    : `Confirm ${CHANGE_BADGE[changeType].label}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
