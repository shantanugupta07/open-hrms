import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchEmployees } from '../lib/api';
import { Avatar } from './Avatar';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { hasAnyRole } = useAuth();
  const [query, setQuery] = useState('');

  const isStaffManager = hasAnyRole('ADMIN', 'HR', 'MANAGER', 'FINANCE');

  const { data: employees = [] } = useQuery({
    queryKey: ['employees-all'],
    queryFn: () => fetchEmployees(),
    enabled: open && isStaffManager,
  });

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const pages = useMemo(() => {
    const all = [
      { label: 'Dashboard', path: '/', show: true },
      { label: 'My Attendance & Leave', path: '/attendance-leave', show: true },
      { label: 'My Timesheets', path: '/timesheets', show: true },
      { label: 'My Payslips', path: '/payroll', show: true },
      { label: 'My Projects', path: '/my-projects', show: true },
      { label: 'Leave Approvals', path: '/approvals', show: hasAnyRole('ADMIN', 'HR', 'MANAGER') },
      { label: 'Timesheet Approvals', path: '/timesheet-approvals', show: hasAnyRole('ADMIN', 'MANAGER', 'FINANCE') },
      { label: 'Clients & Projects (Org)', path: '/projects', show: isStaffManager },
      { label: 'Billing & Invoices', path: '/invoices', show: hasAnyRole('ADMIN', 'FINANCE', 'MANAGER') },
      { label: 'Finance Analytics', path: '/analytics', show: hasAnyRole('ADMIN', 'FINANCE', 'MANAGER') },
      { label: 'Departments & Designations', path: '/departments', show: isStaffManager },
      { label: 'Employee Directory', path: '/employees', show: isStaffManager },
      { label: 'Org Hierarchy Chart', path: '/org-tree', show: isStaffManager },
      { label: 'Users & Roles', path: '/users', show: hasAnyRole('ADMIN', 'HR') },
      { label: 'My Profile & Account Settings', path: '/settings', show: true },
    ];
    const q = query.trim().toLowerCase();
    return all.filter((p) => p.show && (!q || p.label.toLowerCase().includes(q)));
  }, [query, hasAnyRole, isStaffManager]);

  const matchedEmployees = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return employees.slice(0, 4);
    return employees
      .filter(
        (e) =>
          e.fullName.toLowerCase().includes(q) ||
          e.workEmail.toLowerCase().includes(q) ||
          e.employeeCode.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [employees, query]);

  if (!open) return null;

  function go(path: string) {
    navigate(path);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/45 pt-20 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or search employees…"
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {pages.length > 0 && (
            <div className="mb-2">
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Pages
              </div>
              {pages.map((p) => (
                <button
                  key={p.path}
                  type="button"
                  onClick={() => go(p.path)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <span>{p.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 opacity-50" />
                </button>
              ))}
            </div>
          )}

          {matchedEmployees.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                People
              </div>
              {matchedEmployees.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => go(`/employees/${emp.id}`)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-indigo-50"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar name={emp.fullName} avatarUrl={emp.avatarUrl} size="xs" />
                    <div>
                      <div className="font-medium text-slate-800">{emp.fullName}</div>
                      <div className="text-xs text-slate-400">
                        {emp.designationTitle || emp.employeeCode} · {emp.departmentName || 'Unassigned'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {pages.length === 0 && matchedEmployees.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-400">No matches found.</div>
          )}
        </div>
      </div>
    </div>
  );
}
