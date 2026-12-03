import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import {
  assignProjectEmployee,
  createClient,
  createProject,
  extractErrorMessage,
  fetchClients,
  fetchEmployees,
  fetchProjectAllocations,
  fetchProjects,
} from '../lib/api';
import type { Project, ProjectType } from '../lib/types';

export function ProjectsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole('ADMIN', 'MANAGER', 'FINANCE');
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'projects' | 'clients'>('projects');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Client form
  const [clientCode, setClientCode] = useState('');
  const [clientName, setClientName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [billingCurrency, setBillingCurrency] = useState('USD');

  // Project form
  const [projClientId, setProjClientId] = useState('');
  const [projCode, setProjCode] = useState('');
  const [projName, setProjName] = useState('');
  const [projectType, setProjectType] = useState<ProjectType>('TIME_AND_MATERIALS');
  const [defaultHourlyRate, setDefaultHourlyRate] = useState('120');

  // Allocation form
  const [allocEmpId, setAllocEmpId] = useState('');
  const [roleOnProject, setRoleOnProject] = useState('');
  const [overrideRate, setOverrideRate] = useState('');
  const [allocationPercent, setAllocationPercent] = useState('100');

  const { data: clients = [] } = useQuery({ queryKey: ['clients'], queryFn: fetchClients });
  const { data: projects = [] } = useQuery({ queryKey: ['projects'], queryFn: fetchProjects });
  const { data: employees = [] } = useQuery({ queryKey: ['employees-all'], queryFn: () => fetchEmployees() });
  const { data: allocations = [] } = useQuery({
    queryKey: ['project-allocations', selectedProject?.id],
    queryFn: () => fetchProjectAllocations(selectedProject!.id),
    enabled: Boolean(selectedProject),
  });

  const clientMutation = useMutation({
    mutationFn: createClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setClientCode('');
      setClientName('');
      setContactName('');
      setContactEmail('');
      setError(null);
      setFeedback('Client created.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const projectMutation = useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setProjCode('');
      setProjName('');
      setError(null);
      setFeedback('Project created.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const allocMutation = useMutation({
    mutationFn: (payload: {
      employeeId: string;
      roleOnProject?: string;
      overrideHourlyRate?: number | null;
      allocationPercent?: number;
    }) => assignProjectEmployee(selectedProject!.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-allocations', selectedProject?.id] });
      setAllocEmpId('');
      setRoleOnProject('');
      setOverrideRate('');
      setError(null);
      setFeedback('Team allocation & rate card saved.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleCreateClient(e: FormEvent) {
    e.preventDefault();
    clientMutation.mutate({
      code: clientCode,
      name: clientName,
      contactName: contactName || undefined,
      contactEmail: contactEmail || undefined,
      billingCurrency,
    });
  }

  function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    const cid = projClientId || clients[0]?.id;
    if (!cid) return;
    projectMutation.mutate({
      clientId: cid,
      code: projCode,
      name: projName,
      projectType,
      defaultHourlyRate: Number(defaultHourlyRate || 0),
    });
  }

  function handleAssign(e: FormEvent) {
    e.preventDefault();
    if (!allocEmpId || !selectedProject) return;
    allocMutation.mutate({
      employeeId: allocEmpId,
      roleOnProject: roleOnProject || undefined,
      overrideHourlyRate: overrideRate ? Number(overrideRate) : null,
      allocationPercent: Number(allocationPercent || 100),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Clients, Projects &amp; Rate Cards</h1>
          <p className="text-sm text-slate-500">Manage client engagements, default rates, and employee-level rate overrides</p>
        </div>
        <div className="flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('projects')}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'projects' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Projects ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('clients')}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'clients' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Clients ({clients.length})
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

      {tab === 'projects' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Project</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Default Rate</th>
                    <th className="px-4 py-3">Team</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projects.map((p) => (
                    <tr
                      key={p.id}
                      className={`hover:bg-slate-50 ${selectedProject?.id === p.id ? 'bg-indigo-50/60' : ''}`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="font-mono text-xs text-slate-500">{p.code}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{p.clientName}</td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-600">{p.projectType}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {p.projectType === 'NON_BILLABLE'
                          ? 'Non-billable'
                          : `${p.billingCurrency} ${p.defaultHourlyRate}/hr`}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedProject(p)}
                          className="text-xs font-medium text-indigo-600 hover:underline"
                        >
                          Team &amp; Rates →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {canManage && (
              <form
                onSubmit={handleCreateProject}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
              >
                <h2 className="text-base font-semibold text-slate-900">New Project</h2>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Client *</label>
                  <select
                    required
                    value={projClientId}
                    onChange={(e) => setProjClientId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select client</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.billingCurrency})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Code *</label>
                    <input
                      required
                      placeholder="ACME-APP"
                      value={projCode}
                      onChange={(e) => setProjCode(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Default Rate/hr</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={defaultHourlyRate}
                      onChange={(e) => setDefaultHourlyRate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Project Name *</label>
                  <input
                    required
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Billing Model *</label>
                  <select
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value as ProjectType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="TIME_AND_MATERIALS">TIME_AND_MATERIALS</option>
                    <option value="FIXED_PRICE">FIXED_PRICE</option>
                    <option value="RETAINER">RETAINER</option>
                    <option value="NON_BILLABLE">NON_BILLABLE</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={projectMutation.isPending}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Create Project
                </button>
              </form>
            )}
          </div>

          {selectedProject && (
            <div className="rounded-xl border border-indigo-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Team &amp; Rate Cards — {selectedProject.name} ({selectedProject.code})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Default project rate: {selectedProject.billingCurrency} {selectedProject.defaultHourlyRate}/hr
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  Close ✕
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="overflow-hidden rounded-lg border border-slate-200 lg:col-span-2">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Employee</th>
                        <th className="px-3 py-2.5">Role</th>
                        <th className="px-3 py-2.5">Override</th>
                        <th className="px-3 py-2.5">Effective Rate</th>
                        <th className="px-3 py-2.5">Alloc %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allocations.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-4 text-center text-slate-500">
                            No employees assigned yet.
                          </td>
                        </tr>
                      ) : (
                        allocations.map((a) => (
                          <tr key={a.id}>
                            <td className="px-3 py-2.5 font-medium text-slate-900">
                              {a.employeeName} <span className="text-xs text-slate-400">({a.employeeCode})</span>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">{a.roleOnProject || '—'}</td>
                            <td className="px-3 py-2.5 text-slate-600">
                              {a.overrideHourlyRate != null ? `${a.billingCurrency} ${a.overrideHourlyRate}` : 'Default'}
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-indigo-700">
                              {a.billingCurrency} {a.effectiveHourlyRate}/hr
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">{a.allocationPercent}%</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {canManage && (
                  <form onSubmit={handleAssign} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">Assign / Update Employee</h3>
                    <select
                      required
                      value={allocEmpId}
                      onChange={(e) => setAllocEmpId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Select employee</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.fullName} ({emp.employeeCode})
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="Role on project (e.g. Senior Dev)"
                      value={roleOnProject}
                      onChange={(e) => setRoleOnProject(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Override rate (opt)"
                        value={overrideRate}
                        onChange={(e) => setOverrideRate(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        min="1"
                        max="100"
                        placeholder="Alloc %"
                        value={allocationPercent}
                        onChange={(e) => setAllocationPercent(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={allocMutation.isPending}
                      className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                      Save Assignment
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'clients' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Currency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clients.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-700">{c.code}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{c.contactName || '—'}</div>
                      <div className="text-xs text-slate-400">{c.contactEmail}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">{c.billingCurrency}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {canManage && (
            <form
              onSubmit={handleCreateClient}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
            >
              <h2 className="text-base font-semibold text-slate-900">New Client</h2>
              <input
                required
                placeholder="Code (e.g. INITECH)"
                value={clientCode}
                onChange={(e) => setClientCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Client Name *"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Contact Name"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Contact Email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={billingCurrency}
                onChange={(e) => setBillingCurrency(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="INR">INR</option>
              </select>
              <button
                type="submit"
                disabled={clientMutation.isPending}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Create Client
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
