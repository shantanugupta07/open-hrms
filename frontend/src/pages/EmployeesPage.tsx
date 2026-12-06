import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  Download,
  LayoutGrid,
  List,
  Lock,
  Mail,
  Phone,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonCardGrid, SkeletonTableRows } from '../components/ui/Skeleton';
import { SlideOver } from '../components/ui/SlideOver';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createEmployee,
  extractErrorMessage,
  fetchDepartments,
  fetchDesignations,
  fetchEmployees,
} from '../lib/api';
import { exportToCsv } from '../lib/exportCsv';
import type { Employee, EmploymentStatus, EmploymentType, RoleName } from '../lib/types';

function computeNextEmployeeCode(employees: { employeeCode: string }[]): string {
  let maxNum = 0;
  for (const emp of employees) {
    const match = /^EMP-(\d+)$/i.exec(emp.employeeCode.trim());
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `EMP-${String(maxNum + 1).padStart(3, '0')}`;
}

const STATUS_STYLE: Record<EmploymentStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ON_LEAVE: 'bg-amber-50 text-amber-700 border-amber-200',
  RESIGNED: 'bg-slate-100 text-slate-600 border-slate-200',
  TERMINATED: 'bg-red-50 text-red-700 border-red-200',
};

const STATUS_TABS: { value: EmploymentStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_LEAVE', label: 'On Leave' },
  { value: 'RESIGNED', label: 'Resigned' },
  { value: 'TERMINATED', label: 'Terminated' },
];

export function EmployeesPage() {
  const { hasAnyRole } = useAuth();
  const { notify } = useToast();
  const canManage = hasAnyRole('ADMIN', 'HR');
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState<EmploymentStatus | ''>('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [showOnboardDrawer, setShowOnboardDrawer] = useState(false);
  const [previewEmp, setPreviewEmp] = useState<Employee | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Onboard form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [empDeptId, setEmpDeptId] = useState('');
  const [empDesigId, setEmpDesigId] = useState('');
  const [reportingManagerId, setReportingManagerId] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('FULL_TIME');
  const [joinDate, setJoinDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [createUserAccount, setCreateUserAccount] = useState(true);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [initialPassword, setInitialPassword] = useState('Welcome@123');
  const [role, setRole] = useState<RoleName>('EMPLOYEE');

  function generateTempPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$%';
    let pw = 'Org@';
    for (let i = 0; i < 8; i++) {
      pw += chars[Math.floor(Math.random() * chars.length)];
    }
    setInitialPassword(pw);
  }

  const { data: employees = [], isLoading } = useQuery({
    queryKey: ['employees', q, departmentId, status],
    queryFn: () => fetchEmployees({ q, departmentId, status }),
  });

  const { data: allEmployees = [] } = useQuery({
    queryKey: ['employees-all'],
    queryFn: () => fetchEmployees(),
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
  });

  const { data: designations = [] } = useQuery({
    queryKey: ['designations'],
    queryFn: () => fetchDesignations(),
  });

  const nextEmployeeCode = useMemo(
    () => computeNextEmployeeCode(allEmployees),
    [allEmployees],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { '': allEmployees.length };
    for (const e of allEmployees) {
      counts[e.employmentStatus] = (counts[e.employmentStatus] || 0) + 1;
    }
    return counts;
  }, [allEmployees]);

  const createMutation = useMutation({
    mutationFn: createEmployee,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employees-all'] });
      queryClient.invalidateQueries({ queryKey: ['org-tree'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setShowOnboardDrawer(false);
      setError(null);
      setFirstName('');
      setLastName('');
      setWorkEmail('');
      setPhone('');
      notify(
        createUserAccount && sendWelcomeEmail
          ? `${created.fullName} onboarded (${created.employeeCode}). Welcome email queued for ${created.workEmail}.`
          : `${created.fullName} onboarded as ${created.employeeCode}.`,
      );
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleOnboard(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      employeeCode: nextEmployeeCode,
      firstName,
      lastName,
      workEmail,
      phone: phone || undefined,
      departmentId: empDeptId || null,
      designationId: empDesigId || null,
      reportingManagerId: reportingManagerId || null,
      employmentType,
      joinDate,
      createUserAccount,
      initialPassword: createUserAccount ? initialPassword : undefined,
      userRoles: createUserAccount ? [role] : undefined,
      sendWelcomeEmail: createUserAccount ? sendWelcomeEmail : false,
    });
  }

  function handleExportCsv() {
    exportToCsv(
      `openorg-employees-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Code', 'Full Name', 'Work Email', 'Phone', 'Department', 'Designation', 'Manager', 'Type', 'Status', 'Join Date'],
      employees.map((e) => [
        e.employeeCode,
        e.fullName,
        e.workEmail,
        e.phone,
        e.departmentName,
        e.designationTitle,
        e.reportingManagerName,
        e.employmentType,
        e.employmentStatus,
        e.joinDate,
      ]),
    );
    notify(`Exported ${employees.length} employees to CSV.`, 'info');
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Employee Directory</h1>
          <p className="text-sm text-slate-500">
            Browse people, inspect quick profiles, export rosters, and onboard new hires
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={employees.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setShowOnboardDrawer(true);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Onboard Employee
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills + Search + View Switcher */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value;
              const count = statusCounts[tab.value] || 0;
              return (
                <button
                  key={tab.value || 'ALL'}
                  type="button"
                  onClick={() => setStatus(tab.value)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title="Table view"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'table'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Grid view"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search by name, email, or employee code…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Directory Content: Table vs People Cards Grid */}
      {isLoading ? (
        viewMode === 'grid' ? (
          <SkeletonCardGrid count={6} />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-slate-100">
                <SkeletonTableRows rows={6} cols={5} />
              </tbody>
            </table>
          </div>
        )
      ) : employees.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No employees match these filters"
          description="Try clearing your search or status filter, or onboard a new team member."
          action={
            canManage ? (
              <button
                type="button"
                onClick={() => setShowOnboardDrawer(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Onboard Employee
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {employees.map((emp) => (
            <div
              key={emp.id}
              onClick={() => setPreviewEmp(emp)}
              className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={emp.fullName} avatarUrl={emp.avatarUrl} size="md" />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-indigo-600">
                      {emp.fullName}
                    </h3>
                    <div className="truncate text-xs text-slate-500">
                      {emp.designationTitle || 'Unassigned'}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    STATUS_STYLE[emp.employmentStatus]
                  }`}
                >
                  {emp.employmentStatus}
                </span>
              </div>

              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold text-slate-400">
                    {emp.employeeCode}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Building2 className="h-3 w-3" />
                    {emp.departmentName || 'No dept'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 truncate text-slate-500">
                  <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                  <span className="truncate">{emp.workEmail}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Reporting Manager</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => (
                  <tr
                    key={emp.id}
                    onClick={() => setPreviewEmp(emp)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={emp.fullName} avatarUrl={emp.avatarUrl} size="sm" />
                        <div>
                          <div className="font-semibold text-slate-900">{emp.fullName}</div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono">{emp.employeeCode}</span> · {emp.workEmail}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{emp.departmentName || '—'}</td>
                    <td className="px-4 py-3 text-slate-700">{emp.designationTitle || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{emp.reportingManagerName || '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_STYLE[emp.employmentStatus]
                        }`}
                      >
                        {emp.employmentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Employee Quick-View Slide-Over */}
      <SlideOver
        open={Boolean(previewEmp)}
        onClose={() => setPreviewEmp(null)}
        title={previewEmp?.fullName || ''}
        subtitle={
          previewEmp
            ? `${previewEmp.employeeCode} · ${previewEmp.designationTitle || 'No designation'}`
            : undefined
        }
        size="md"
        footer={
          previewEmp && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPreviewEmp(null)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
              <Link
                to={`/employees/${previewEmp.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
              >
                <span>Open Full Profile &amp; Career History</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )
        }
      >
        {previewEmp && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
              <Avatar name={previewEmp.fullName} avatarUrl={previewEmp.avatarUrl} size="lg" />
              <div className="min-w-0 flex-1">
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    STATUS_STYLE[previewEmp.employmentStatus]
                  }`}
                >
                  {previewEmp.employmentStatus}
                </span>
                <div className="mt-1.5 text-sm font-bold text-slate-900">
                  {previewEmp.designationTitle || 'No designation'}
                </div>
                <div className="text-xs text-slate-500">
                  {previewEmp.departmentName || 'No department'} · {previewEmp.employmentType}
                </div>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  <Mail className="h-3.5 w-3.5" /> Work Email
                </span>
                <span className="font-medium text-slate-900">{previewEmp.workEmail}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  <Phone className="h-3.5 w-3.5" /> Phone
                </span>
                <span className="font-medium text-slate-900">{previewEmp.phone || '—'}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  <Users className="h-3.5 w-3.5" /> Reporting Manager
                </span>
                <span className="font-medium text-slate-900">
                  {previewEmp.reportingManagerName || 'None (Top-level)'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Join Date
                </span>
                <span className="font-mono text-xs font-semibold text-slate-900">
                  {previewEmp.joinDate}
                </span>
              </div>
            </div>
          </div>
        )}
      </SlideOver>

      {/* Onboard New Employee Slide-Over */}
      <SlideOver
        open={showOnboardDrawer}
        onClose={() => setShowOnboardDrawer(false)}
        title="Onboard New Employee"
        subtitle="Assign department, reporting line, and optional login credentials"
        size="lg"
      >
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleOnboard} className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-700">Employee Code</label>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                <Lock className="h-2.5 w-2.5" />
                Auto-generated
              </span>
            </div>
            <input
              disabled
              readOnly
              value={nextEmployeeCode}
              className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-semibold text-slate-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Work Email *</label>
            <input
              required
              type="email"
              placeholder="jane@openorg.com"
              value={workEmail}
              onChange={(e) => setWorkEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">First Name *</label>
            <input
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Last Name *</label>
            <input
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Department</label>
            <select
              value={empDeptId}
              onChange={(e) => setEmpDeptId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">None</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Designation</label>
            <select
              value={empDesigId}
              onChange={(e) => setEmpDesigId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">None</option>
              {designations.map((des) => (
                <option key={des.id} value={des.id}>
                  {des.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Reporting Manager
            </label>
            <select
              value={reportingManagerId}
              onChange={(e) => setReportingManagerId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">None (Top-level)</option>
              {allEmployees.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.employeeCode})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Employment Type *
            </label>
            <select
              value={employmentType}
              onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="FULL_TIME">FULL_TIME</option>
              <option value="PART_TIME">PART_TIME</option>
              <option value="CONTRACTOR">CONTRACTOR</option>
              <option value="INTERN">INTERN</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Join Date *</label>
            <input
              required
              type="date"
              value={joinDate}
              onChange={(e) => setJoinDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={createUserAccount}
                onChange={(e) => setCreateUserAccount(e.target.checked)}
              />
              Also create a login account for this employee
            </label>
            {createUserAccount && (
              <div className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-700">
                        Initial Password
                      </label>
                      <button
                        type="button"
                        onClick={generateTempPassword}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        Generate
                      </button>
                    </div>
                    <input
                      required
                      minLength={8}
                      value={initialPassword}
                      onChange={(e) => setInitialPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Primary Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as RoleName)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="EMPLOYEE">EMPLOYEE</option>
                      <option value="MANAGER">MANAGER</option>
                      <option value="HR">HR</option>
                      <option value="FINANCE">FINANCE</option>
                      {hasAnyRole('ADMIN') && <option value="ADMIN">ADMIN</option>}
                    </select>
                    {!hasAnyRole('ADMIN') && (
                      <p className="mt-1 text-[11px] text-slate-400">
                        ADMIN rights can be granted later by an Admin in Users &amp; Roles.
                      </p>
                    )}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={sendWelcomeEmail}
                    onChange={(e) => setSendWelcomeEmail(e.target.checked)}
                  />
                  Send welcome email with login credentials to work email
                </label>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setShowOnboardDrawer(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
            >
              {createMutation.isPending ? 'Onboarding…' : 'Onboard Employee'}
            </button>
          </div>
        </form>
      </SlideOver>
    </div>
  );
}
