import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Award, Camera, KeyRound, ShieldCheck, Trash2, User as UserIcon } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  changePassword,
  deleteMyAvatar,
  extractErrorMessage,
  fetchMyEmployeeProfile,
  fetchMyJobChanges,
  updateMe,
  updateMyEmployeePhone,
  uploadMyAvatar,
} from '../lib/api';
import type { JobChangeType } from '../lib/types';

const CAREER_BADGE: Record<JobChangeType, { label: string; bg: string; dot: string }> = {
  PROMOTION: { label: 'Promotion', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  DEMOTION: { label: 'Demotion', bg: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  TRANSFER: { label: 'Transfer', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
};

function passwordStrength(pw: string): { label: string; pct: number; color: string } {
  if (!pw) return { label: '', pct: 0, color: 'bg-slate-200' };
  let score = 0;
  if (pw.length >= 8) score += 25;
  if (/[A-Z]/.test(pw)) score += 25;
  if (/[0-9]/.test(pw)) score += 25;
  if (/[^A-Za-z0-9]/.test(pw)) score += 25;
  if (score <= 25) return { label: 'Weak', pct: 25, color: 'bg-red-500' };
  if (score <= 50) return { label: 'Fair', pct: 50, color: 'bg-amber-500' };
  if (score <= 75) return { label: 'Good', pct: 75, color: 'bg-sky-500' };
  return { label: 'Strong', pct: 100, color: 'bg-emerald-500' };
}

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const { data: empProfile } = useQuery({
    queryKey: ['my-employee-profile'],
    queryFn: fetchMyEmployeeProfile,
    retry: false,
  });

  const { data: myJobChanges = [] } = useQuery({
    queryKey: ['my-job-changes'],
    queryFn: fetchMyJobChanges,
    enabled: Boolean(empProfile),
    retry: false,
  });

  useEffect(() => {
    if (user?.fullName) setFullName(user.fullName);
  }, [user?.fullName]);

  useEffect(() => {
    if (empProfile?.phone) setPhone(empProfile.phone);
  }, [empProfile?.phone]);

  const uploadAvatarMutation = useMutation({
    mutationFn: uploadMyAvatar,
    onSuccess: (updatedUser) => {
      setUser(updatedUser);
      setSelectedFile(null);
      setPreviewUrl(null);
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employees-all'] });
      queryClient.invalidateQueries({ queryKey: ['org-tree'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      notify('Display picture updated!');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const deleteAvatarMutation = useMutation({
    mutationFn: deleteMyAvatar,
    onSuccess: (updatedUser) => {
      setUser(updatedUser);
      setSelectedFile(null);
      setPreviewUrl(null);
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employees-all'] });
      queryClient.invalidateQueries({ queryKey: ['org-tree'] });
      notify('Display picture removed.', 'info');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      const updatedUser = await updateMe(fullName);
      if (empProfile) {
        await updateMyEmployeePhone(phone);
      }
      return updatedUser;
    },
    onSuccess: (updatedUser) => {
      setUser(updatedUser);
      queryClient.invalidateQueries({ queryKey: ['my-employee-profile'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      notify('Profile saved successfully.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  const passwordMutation = useMutation({
    mutationFn: () => changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Password changed! Other sessions have been signed out.');
    },
    onError: (err) => notify(extractErrorMessage(err), 'error'),
  });

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('Image must be 2 MB or smaller.', 'error');
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    saveProfileMutation.mutate();
  }

  function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify('New password and confirmation do not match.', 'error');
      return;
    }
    passwordMutation.mutate();
  }

  const strength = passwordStrength(newPassword);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Profile &amp; Account Settings</h1>
        <p className="text-sm text-slate-500">Manage your display picture, personal details, and password security</p>
      </div>

      {/* Display Picture Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-6">
          <div className="relative">
            <Avatar
              name={user?.fullName || 'User'}
              avatarUrl={previewUrl || user?.avatarUrl}
              size="xl"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-indigo-50 hover:text-indigo-700"
              title="Choose new picture"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Display Picture</h2>
              <p className="text-xs text-slate-500">
                Upload a PNG, JPEG, or WebP photo (max 2 MB). Shown in the header, directory, and org chart.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Choose Image
              </button>
              {selectedFile && (
                <button
                  type="button"
                  disabled={uploadAvatarMutation.isPending}
                  onClick={() => uploadAvatarMutation.mutate(selectedFile)}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {uploadAvatarMutation.isPending ? 'Uploading…' : 'Save Display Picture'}
                </button>
              )}
              {user?.avatarUrl && !selectedFile && (
                <button
                  type="button"
                  disabled={deleteAvatarMutation.isPending}
                  onClick={() => deleteAvatarMutation.mutate()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Details */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <UserIcon className="h-4 w-4 text-indigo-600" />
            <h2>Personal Details</h2>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Full Name *</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Work Email</label>
            <input
              disabled
              value={user?.email || ''}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
            />
          </div>

          {empProfile && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Phone Number</label>
                <input
                  placeholder="+1-555-0199"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
                <div>
                  <span className="text-slate-400">Employee Code</span>
                  <div className="font-semibold text-slate-800">{empProfile.employeeCode}</div>
                </div>
                <div>
                  <span className="text-slate-400">Department</span>
                  <div className="font-semibold text-slate-800">{empProfile.departmentName || '—'}</div>
                </div>
                <div>
                  <span className="text-slate-400">Designation</span>
                  <div className="font-semibold text-slate-800">{empProfile.designationTitle || '—'}</div>
                </div>
                <div>
                  <span className="text-slate-400">Reporting Manager</span>
                  <div className="font-semibold text-slate-800">{empProfile.reportingManagerName || 'None'}</div>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={saveProfileMutation.isPending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saveProfileMutation.isPending ? 'Saving…' : 'Save Profile'}
          </button>
        </form>

        {/* Change Password */}
        <form
          id="security"
          onSubmit={handleChangePassword}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            <h2>Change Password</h2>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Current Password *</label>
            <input
              required
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">New Password *</label>
            <input
              required
              minLength={8}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            {newPassword && (
              <div className="mt-2 space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all ${strength.color}`}
                    style={{ width: `${strength.pct}%` }}
                  />
                </div>
                <div className="text-[11px] font-medium text-slate-500">Strength: {strength.label}</div>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Confirm New Password *</label>
            <input
              required
              minLength={8}
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Changing your password revokes all other active refresh tokens immediately.</span>
          </div>

          <button
            type="submit"
            disabled={passwordMutation.isPending}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {passwordMutation.isPending ? 'Updating Password…' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Read-only Career History */}
      {myJobChanges.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Award className="h-4 w-4 text-indigo-600" />
            <h2>My Career History</h2>
          </div>

          <ol className="relative ml-3 space-y-4 border-l border-slate-200 pl-6">
            {myJobChanges.map((jc) => {
              const badge = CAREER_BADGE[jc.changeType];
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

                    <div className="mt-2 space-y-1 text-sm">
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
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
