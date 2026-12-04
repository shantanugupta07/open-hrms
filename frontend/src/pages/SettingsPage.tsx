import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, KeyRound, ShieldCheck, Trash2, User as UserIcon } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  changePassword,
  deleteMyAvatar,
  extractErrorMessage,
  fetchMyEmployeeProfile,
  updateMe,
  updateMyEmployeePhone,
  uploadMyAvatar,
} from '../lib/api';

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
    </div>
  );
}
