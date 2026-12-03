import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchDepartments, fetchEmployees, fetchSystemInfo, fetchUsers } from '../lib/api';

export function DashboardPage() {
  const { user, hasAnyRole } = useAuth();
  const systemQuery = useQuery({ queryKey: ['system-info'], queryFn: fetchSystemInfo });
  const deptQuery = useQuery({ queryKey: ['departments'], queryFn: fetchDepartments });
  const empQuery = useQuery({ queryKey: ['employees'], queryFn: () => fetchEmployees() });
  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: fetchUsers,
    enabled: hasAnyRole('ADMIN', 'HR'),
  });

  const stats = [
    { label: 'Employees', value: empQuery.data?.length ?? '—', to: '/employees' },
    { label: 'Departments', value: deptQuery.data?.length ?? '—', to: '/departments' },
    ...(hasAnyRole('ADMIN', 'HR')
      ? [{ label: 'User Accounts', value: usersQuery.data?.length ?? '—', to: '/users' }]
      : []),
    {
      label: 'API & DB Health',
      value: systemQuery.data ? `${systemQuery.data.status} / ${systemQuery.data.database}` : 'Checking…',
      to: '/org-tree',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Welcome back, {user?.fullName}</h1>
        <p className="text-sm text-slate-500">
          Phase 1 Workspace — Identity, RBAC, Departments, Employee Directory &amp; Org Hierarchy
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            to={s.to}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300"
          >
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{s.label}</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{s.value}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Link
          to="/employees"
          className="rounded-xl border border-slate-200 bg-white p-5 hover:border-indigo-300"
        >
          <h2 className="text-sm font-semibold text-slate-900">Employee Directory →</h2>
          <p className="mt-1 text-sm text-slate-500">
            Search employees, onboard new hires, and manage profiles &amp; reporting managers.
          </p>
        </Link>
        <Link
          to="/departments"
          className="rounded-xl border border-slate-200 bg-white p-5 hover:border-indigo-300"
        >
          <h2 className="text-sm font-semibold text-slate-900">Departments &amp; Designations →</h2>
          <p className="mt-1 text-sm text-slate-500">
            Organize departments, parent hierarchies, cost centers, and job designations.
          </p>
        </Link>
        <Link
          to="/org-tree"
          className="rounded-xl border border-slate-200 bg-white p-5 hover:border-indigo-300"
        >
          <h2 className="text-sm font-semibold text-slate-900">Org Hierarchy Chart →</h2>
          <p className="mt-1 text-sm text-slate-500">
            Inspect the multi-level reporting tree assembled in a single pass via Java Streams.
          </p>
        </Link>
      </div>
    </div>
  );
}
