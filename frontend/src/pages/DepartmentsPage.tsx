import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import {
  createDepartment,
  createDesignation,
  extractErrorMessage,
  fetchDepartments,
  fetchDesignations,
} from '../lib/api';

export function DepartmentsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole('ADMIN', 'HR');
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'departments' | 'designations'>('departments');
  const [error, setError] = useState<string | null>(null);

  // Department form
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [costCenter, setCostCenter] = useState('');
  const [parentDepartmentId, setParentDepartmentId] = useState('');

  // Designation form
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('');
  const [desigDeptId, setDesigDeptId] = useState('');

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
  });

  const { data: designations = [] } = useQuery({
    queryKey: ['designations'],
    queryFn: () => fetchDesignations(),
  });

  const createDeptMutation = useMutation({
    mutationFn: createDepartment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      setCode('');
      setName('');
      setCostCenter('');
      setParentDepartmentId('');
      setError(null);
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const createDesigMutation = useMutation({
    mutationFn: createDesignation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['designations'] });
      setTitle('');
      setLevel('');
      setDesigDeptId('');
      setError(null);
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleCreateDept(e: FormEvent) {
    e.preventDefault();
    createDeptMutation.mutate({
      code,
      name,
      costCenter: costCenter || undefined,
      parentDepartmentId: parentDepartmentId || null,
    });
  }

  function handleCreateDesig(e: FormEvent) {
    e.preventDefault();
    createDesigMutation.mutate({
      title,
      level: level || undefined,
      departmentId: desigDeptId || null,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Departments &amp; Designations</h1>
          <p className="text-sm text-slate-500">Manage organizational units, parent hierarchies, and job titles</p>
        </div>
        <div className="flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => { setTab('departments'); setError(null); }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'departments' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Departments ({departments.length})
          </button>
          <button
            type="button"
            onClick={() => { setTab('designations'); setError(null); }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'designations' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Designations ({designations.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {tab === 'departments' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Parent</th>
                  <th className="px-4 py-3">Cost Center</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departments.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-700">{d.code}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                    <td className="px-4 py-3 text-slate-600">{d.parentDepartmentName || '—'}</td>
                    <td className="px-4 py-3 text-slate-500">{d.costCenter || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {canManage && (
            <form
              onSubmit={handleCreateDept}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <h2 className="text-base font-semibold text-slate-900">New Department</h2>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Code *</label>
                <input
                  required
                  placeholder="e.g. DATA"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Name *</label>
                <input
                  required
                  placeholder="e.g. Data Engineering"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Cost Center</label>
                <input
                  placeholder="e.g. CC-220"
                  value={costCenter}
                  onChange={(e) => setCostCenter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Parent Department</label>
                <select
                  value={parentDepartmentId}
                  onChange={(e) => setParentDepartmentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">None (Root Department)</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={createDeptMutation.isPending}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {createDeptMutation.isPending ? 'Creating…' : 'Create Department'}
              </button>
            </form>
          )}
        </div>
      )}

      {tab === 'designations' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Department</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {designations.map((des) => (
                  <tr key={des.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{des.title}</td>
                    <td className="px-4 py-3 text-slate-600">{des.level || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{des.departmentName || 'All Departments'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {canManage && (
            <form
              onSubmit={handleCreateDesig}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <h2 className="text-base font-semibold text-slate-900">New Designation</h2>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Title *</label>
                <input
                  required
                  placeholder="e.g. Staff Engineer"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Level</label>
                <input
                  placeholder="e.g. L6"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Department</label>
                <select
                  value={desigDeptId}
                  onChange={(e) => setDesigDeptId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={createDesigMutation.isPending}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {createDesigMutation.isPending ? 'Creating…' : 'Create Designation'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
