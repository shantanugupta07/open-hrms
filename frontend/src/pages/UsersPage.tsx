import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Eye, EyeOff, KeyRound, RefreshCw, Shield, ShieldAlert, X } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  adminResetUserPassword,
  createUser,
  extractErrorMessage,
  fetchUsers,
  updateUserRoles,
  updateUserStatus,
} from '../lib/api';
import type { RoleName, User } from '../lib/types';

const ALL_ROLES: RoleName[] = ['ADMIN', 'HR', 'MANAGER', 'FINANCE', 'EMPLOYEE'];

function generateStrongPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!';
  const all = upper + lower + digits + symbols;
  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)];
  const base = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = 0; i < 8; i++) {
    base.push(pick(all));
  }
  return base.sort(() => Math.random() - 0.5).join('');
}

export function UsersPage() {
  const { user: currentUser, hasAnyRole } = useAuth();
  const { notify } = useToast();
  const isAdmin = hasAnyRole('ADMIN');
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRoles, setSelectedRoles] = useState<RoleName[]>(['EMPLOYEE']);
  const [error, setError] = useState<string | null>(null);

  // Edit roles modal state
  const [rolesTarget, setRolesTarget] = useState<User | null>(null);
  const [editingRoles, setEditingRoles] = useState<RoleName[]>([]);

  // Admin password reset modal state
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: fetchUsers,
  });

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setEmail('');
      setFullName('');
      setPassword('');
      setSelectedRoles(['EMPLOYEE']);
      setError(null);
      notify('User account created.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => updateUserStatus(id, active),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      notify(`${updated.fullName} ${updated.active ? 'activated' : 'deactivated'}.`, 'info');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const updateRolesMutation = useMutation({
    mutationFn: ({ id, roles }: { id: string; roles: RoleName[] }) => updateUserRoles(id, roles),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      notify(`Updated roles for ${updated.fullName}.`);
      setRolesTarget(null);
      setEditingRoles([]);
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, pw }: { id: string; pw: string }) => adminResetUserPassword(id, pw),
    onSuccess: () => {
      notify(`Password reset for ${resetTarget?.fullName}. Their active sessions were revoked.`);
      setResetTarget(null);
      setNewPassword('');
      setConfirmPassword('');
      setShowPassword(false);
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  function toggleRole(role: RoleName) {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selectedRoles.length === 0) {
      setError('Select at least one role.');
      return;
    }
    createMutation.mutate({ email, fullName, password, roles: selectedRoles });
  }

  function openRolesModal(target: User) {
    setRolesTarget(target);
    setEditingRoles([...target.roles]);
  }

  function toggleEditingRole(role: RoleName) {
    if (rolesTarget?.id === currentUser?.id && role === 'ADMIN') {
      return;
    }
    setEditingRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  }

  function handleSaveRoles(e: FormEvent) {
    e.preventDefault();
    if (!rolesTarget) return;
    if (editingRoles.length === 0) {
      notify('Select at least one role.', 'error');
      return;
    }
    updateRolesMutation.mutate({ id: rolesTarget.id, roles: editingRoles });
  }

  function openResetModal(target: User) {
    setResetTarget(target);
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  }

  function handleGenerate() {
    const generated = generateStrongPassword();
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
  }

  async function handleCopy() {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      notify('Temporary password copied to clipboard.', 'info');
    } catch {
      notify('Could not copy automatically — please copy manually.', 'error');
    }
  }

  function handleResetSubmit(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    if (newPassword !== confirmPassword) {
      notify('Passwords do not match.', 'error');
      return;
    }
    resetPasswordMutation.mutate({ id: resetTarget.id, pw: newPassword });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Users &amp; RBAC</h1>
        <p className="text-sm text-slate-500">Manage authentication accounts, roles, and admin password resets</p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Roles</th>
                <th className="px-4 py-3">Status</th>
                {isAdmin && <th className="px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.fullName} avatarUrl={u.avatarUrl} size="sm" />
                      <div>
                        <div className="font-medium text-slate-900">{u.fullName}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.roles.map((r) => (
                        <span
                          key={r}
                          className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        u.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {u.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openRolesModal(u)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline"
                          title="Edit roles"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          Edit Roles
                        </button>
                        <button
                          type="button"
                          onClick={() => openResetModal(u)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-indigo-700"
                          title="Reset password"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset PW
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleMutation.mutate({ id: u.id, active: !u.active })}
                          className="text-xs font-medium text-indigo-600 hover:underline"
                        >
                          {u.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Create System Account</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              For non-employee / admin logins. Use Employee Directory to onboard regular staff.
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Full Name *</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Email *</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Password *</label>
            <input
              required
              minLength={8}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Roles *</label>
            <div className="flex flex-wrap gap-2">
              {ALL_ROLES.map((r) => (
                <label
                  key={r}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium ${
                    selectedRoles.includes(r)
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={selectedRoles.includes(r)}
                    onChange={() => toggleRole(r)}
                  />
                  {r}
                </label>
              ))}
            </div>
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {createMutation.isPending ? 'Creating…' : 'Create User'}
          </button>
        </form>
      </div>

      {/* Edit Roles Modal */}
      {rolesTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          onClick={() => setRolesTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Edit User Roles</h2>
                <p className="text-xs text-slate-500">
                  {rolesTarget.fullName} ({rolesTarget.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRolesTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRoles} className="mt-4 space-y-4">
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-700">
                  Assigned Roles (select one or more)
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_ROLES.map((r) => {
                    const active = editingRoles.includes(r);
                    const lockedSelfAdmin = rolesTarget.id === currentUser?.id && r === 'ADMIN';
                    return (
                      <button
                        key={r}
                        type="button"
                        disabled={lockedSelfAdmin}
                        onClick={() => toggleEditingRole(r)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        } ${lockedSelfAdmin ? 'cursor-not-allowed opacity-70' : ''}`}
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>
                {rolesTarget.id === currentUser?.id && (
                  <p className="mt-2 text-[11px] text-slate-500">
                    Your own ADMIN role is locked to prevent accidental self-lockout.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRolesTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateRolesMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {updateRolesMutation.isPending ? 'Saving…' : 'Save Roles'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          onClick={() => setResetTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <Avatar name={resetTarget.fullName} avatarUrl={resetTarget.avatarUrl} size="md" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">Reset User Password</h2>
                  <p className="text-xs text-slate-500">
                    {resetTarget.fullName} ({resetTarget.email})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleResetSubmit} className="mt-4 space-y-4">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">New Password *</label>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Generate Strong
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    required
                    minLength={8}
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    disabled={!newPassword}
                    onClick={handleCopy}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                    title="Copy password"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Confirm New Password *</label>
                <input
                  required
                  minLength={8}
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Resetting this password immediately revokes all active refresh tokens for{' '}
                  <strong>{resetTarget.fullName}</strong>.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordMutation.isPending}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {resetPasswordMutation.isPending ? 'Resetting…' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
