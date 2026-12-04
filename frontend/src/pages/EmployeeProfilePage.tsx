import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import {
  assignEmployeeManager,
  extractErrorMessage,
  fetchEmployee,
  fetchEmployees,
} from '../lib/api';

export function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole('ADMIN', 'HR');
  const queryClient = useQueryClient();

  const [selectedManagerId, setSelectedManagerId] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: employee, isLoading } = useQuery({
    queryKey: ['employee', id],
    queryFn: () => fetchEmployee(id!),
    enabled: Boolean(id),
  });

  const { data: allEmployees = [] } = useQuery({
    queryKey: ['employees-all'],
    queryFn: () => fetchEmployees(),
  });

  useEffect(() => {
    if (employee) {
      setSelectedManagerId(employee.reportingManagerId || '');
    }
  }, [employee]);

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

  function handleAssignManager(e: FormEvent) {
    e.preventDefault();
    managerMutation.mutate(selectedManagerId || null);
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
      <div className="flex items-center justify-between">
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
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          {employee.employmentStatus}
        </span>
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
    </div>
  );
}
