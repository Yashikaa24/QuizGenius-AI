import { useState } from 'react';
import { KeyRound, Save, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usersApi } from '../api/usersApi';
import { extractApiErrorMessage } from '../api/client';
import { useToast } from '../hooks/useToast';
import { formatDate } from '../utils/formatters';
import { validateFullName, validatePasswordStrength } from '../utils/validators';
import { Alert } from '../components/common/Alert';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/common/Card';

export function ProfileSettingsPage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [role, setRole] = useState(user?.role || 'student');
  const [bio, setBio] = useState(user?.bio || '');
  const [profileError, setProfileError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');

    const nameErr = validateFullName(fullName);
    if (nameErr) return setProfileError(nameErr);

    setIsSavingProfile(true);
    try {
      const updated = await usersApi.updateProfile({
        full_name: fullName.trim(),
        role,
        bio: bio.trim(),
      });
      updateUser(updated);
      toast.success('Profile updated', 'Your profile changes have been saved.');
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Could not update profile.');
      setProfileError(msg);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (!currentPassword) {
      return setPasswordError('Please enter your current password.');
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) return setPasswordError(pwErr);

    if (newPassword !== confirmNewPassword) {
      return setPasswordError('New passwords do not match.');
    }

    setIsSavingPassword(true);
    try {
      await usersApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      toast.success('Password updated', 'Use your new password on your next login.');
    } catch (err) {
      setPasswordError(extractApiErrorMessage(err, 'Could not update password.'));
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Account Summary Banner */}
      <div className="surface-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl brand-gradient text-white flex items-center justify-center text-lg font-extrabold shadow-sm">
            {(user?.full_name || 'QG')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((p) => p[0].toUpperCase())
              .join('')}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">{user?.full_name}</h2>
              <Badge variant="indigo">{user?.role}</Badge>
            </div>
            <p className="text-sm text-slate-500">{user?.email}</p>
          </div>
        </div>

        <div className="text-xs text-slate-500">
          Member since <span className="font-semibold text-slate-700">{formatDate(user?.created_at)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-indigo-600" />
              Profile Details
            </CardTitle>
            <CardDescription>Update your display name, role, and study bio</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {profileError && (
                <Alert variant="error" title="Update failed">
                  {profileError}
                </Alert>
              )}

              <div>
                <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-3.5"
                  required
                />
              </div>

              <div>
                <label htmlFor="prof-role" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Role
                </label>
                <select
                  id="prof-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-3.5"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                </select>
              </div>

              <div>
                <label htmlFor="prof-bio" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Bio / Study Focus
                </label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="What subjects or exams are you preparing for?"
                  className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-3.5"
                />
                <p className="text-[11px] text-slate-400 text-right mt-1 font-mono">
                  {bio.length}/500
                </p>
              </div>

              <Button type="submit" className="w-full" isLoading={isSavingProfile}>
                <Save className="w-4 h-4" />
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Password Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-600" />
              Security & Password
            </CardTitle>
            <CardDescription>Keep your account protected with a strong password</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordError && (
                <Alert variant="error" title="Password error">
                  {passwordError}
                </Alert>
              )}

              <div>
                <label htmlFor="pw-current" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Current Password
                </label>
                <input
                  id="pw-current"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-3.5"
                  required
                />
              </div>

              <div>
                <label htmlFor="pw-new" className="block text-sm font-medium text-slate-700 mb-1.5">
                  New Password
                </label>
                <input
                  id="pw-new"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars, letter + number"
                  className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-3.5"
                  required
                />
              </div>

              <div>
                <label htmlFor="pw-confirm" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  id="pw-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-3.5"
                  required
                />
              </div>

              <Button type="submit" variant="secondary" className="w-full" isLoading={isSavingPassword}>
                <KeyRound className="w-4 h-4" />
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
