import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, GraduationCap, Lock, Save, Settings, UserCheck } from 'lucide-react';
import { filesApi } from '../services/api';
import { authService } from '../services/authService';
import { departmentService } from '../services/departmentService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Card } from '../components/Card';
import FileUploadField from '../components/FileUploadField';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/PageHeader';
import { getErrorMessage, getInitials } from '../utils/format';

export default function ProfilePage() {
  const { refreshUser } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState([]);
  const [profile, setProfile] = useState({
    full_name: '',
    email: '',
    role: 'student',
    department_id: '',
    student_id_number: '',
    phone: '',
    bio: '',
    semester: '',
    section: '',
    cgpa: '',
    active_backlogs: '0',
    resume_url: '',
    avatar_file_id: null,
  });

  const [prefs, setPrefs] = useState({
    email_enabled: true,
    push_enabled: true,
    academic_alerts: true,
    event_reminders: true,
    emergency_alerts: true,
    department_only: false,
  });

  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    Promise.all([authService.getProfile(), departmentService.listDepartments()])
      .then(([profileRes, deptList]) => {
        const p = profileRes.profile;
        setProfile({
          full_name: p.full_name || '',
          email: p.email || '',
          role: p.role || 'student',
          department_id: p.department_id || '',
          student_id_number: p.student_id_number || '',
          phone: p.phone || '',
          bio: p.bio || '',
          semester: p.semester ?? '',
          section: p.section || '',
          cgpa: p.cgpa ?? '',
          active_backlogs: String(p.active_backlogs ?? 0),
          resume_url: p.resume_url || '',
          avatar_file_id: p.avatar_file_id || null,
        });
        const pr = profileRes.preferences;
        setPrefs({
          email_enabled: pr.email_enabled === 1,
          push_enabled: pr.push_enabled === 1,
          academic_alerts: pr.academic_alerts === 1,
          event_reminders: pr.event_reminders === 1,
          emergency_alerts: pr.emergency_alerts === 1,
          department_only: pr.department_only === 1,
        });
        setDepartments(deptList);
      })
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to load profile')))
      .finally(() => setLoading(false));
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await authService.updateMe({
        full_name: profile.full_name,
        department_id: profile.department_id || null,
        phone: profile.phone,
        bio: profile.bio,
        semester: profile.semester === '' ? null : Number.parseInt(profile.semester, 10),
        section: profile.section,
        cgpa: profile.cgpa === '' ? null : Number.parseFloat(profile.cgpa),
        active_backlogs: profile.active_backlogs === '' ? 0 : Number.parseInt(profile.active_backlogs, 10),
        resume_url: profile.resume_url,
        avatar_file_id: profile.avatar_file_id,
      });
      await refreshUser();
      toast.success('Profile & academic info updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await authService.updatePreferences(prefs);
      toast.success('Notification preferences saved');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save preferences'));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await authService.changePassword(passwords);
      setPasswords({ current_password: '', new_password: '' });
      toast.success('Password changed and other sessions revoked');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to change password'));
    } finally {
      setSavingPwd(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading your profile..." />;
  }

  const avatarUrl = profile.avatar_file_id ? filesApi.getUrl(profile.avatar_file_id) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Academic Details"
        subtitle="View your assigned campus role and keep your academic & notification settings up to date."
        badge={<Badge variant={profile.role}>{profile.role}</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSaveProfile} className="space-y-5 lg:col-span-2">
          <Card className="space-y-5" padding="p-6">
            <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={profile.full_name}
                  className="h-16 w-16 rounded-full object-cover ring-2 ring-blue-100"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-lg font-bold text-blue-700">
                  {getInitials(profile.full_name)}
                </div>
              )}
              <div>
                <h2 className="text-lg font-bold text-slate-900">{profile.full_name}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge variant={profile.role}>{profile.role}</Badge>
                  {profile.student_id_number && (
                    <span className="text-xs font-medium text-slate-500">
                      ID: {profile.student_id_number}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={profile.full_name}
                  onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  disabled
                  value={profile.email}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Department</label>
                <select
                  value={profile.department_id}
                  onChange={(e) => setProfile((p) => ({ ...p, department_id: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">None / Campus-Wide</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Phone</label>
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Academic Information Section */}
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <GraduationCap className="h-4 w-4 text-blue-600" />
                Academic & Placement Eligibility Info
              </div>
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Semester</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={profile.semester}
                    onChange={(e) => setProfile((p) => ({ ...p, semester: e.target.value }))}
                    placeholder="e.g. 6"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Section</label>
                  <input
                    type="text"
                    maxLength={12}
                    value={profile.section}
                    onChange={(e) => setProfile((p) => ({ ...p, section: e.target.value.toUpperCase() }))}
                    placeholder="e.g. A"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">CGPA (0-10)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={10}
                    value={profile.cgpa}
                    onChange={(e) => setProfile((p) => ({ ...p, cgpa: e.target.value }))}
                    placeholder="e.g. 8.75"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Active Backlogs
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={profile.active_backlogs}
                    onChange={(e) => setProfile((p) => ({ ...p, active_backlogs: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Resume Link (Optional HTTPS URL)
                </label>
                <input
                  type="url"
                  value={profile.resume_url}
                  onChange={(e) => setProfile((p) => ({ ...p, resume_url: e.target.value }))}
                  placeholder="https://drive.google.com/..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Bio</label>
              <textarea
                rows={3}
                value={profile.bio}
                onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <FileUploadField
              label="Profile Avatar (R2 Storage)"
              category="avatar"
              accept="image/*"
              isPublic
              value={profile.avatar_file_id}
              onChange={(fileId) => setProfile((p) => ({ ...p, avatar_file_id: fileId }))}
            />

            <div className="flex justify-end">
              <Button type="submit" variant="primary" disabled={savingProfile}>
                <UserCheck className="h-4 w-4" />
                {savingProfile ? 'Saving...' : 'Save Profile & Academic Info'}
              </Button>
            </div>
          </Card>
        </form>

        <div className="space-y-6">
          <form onSubmit={handleSavePrefs}>
            <Card className="space-y-4" padding="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BellRing className="h-5 w-5 text-blue-600" />
                  <h2 className="text-base font-bold text-slate-900">Alert Preferences</h2>
                </div>
                <Link
                  to="/settings/notifications"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Quiet Hours &amp; Push
                </Link>
              </div>

              {[
                { key: 'academic_alerts', label: 'Academic & Exam Notices' },
                { key: 'event_reminders', label: 'Event & RSVP Reminders' },
                { key: 'emergency_alerts', label: 'Emergency Campus Alerts' },
                { key: 'email_enabled', label: 'Email Digests' },
                { key: 'push_enabled', label: 'In-App Instant Alerts' },
                { key: 'department_only', label: 'My Department Only (Non-Urgent)' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-sm text-slate-700"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                </label>
              ))}

              <Button type="submit" variant="primary" size="sm" className="w-full" disabled={savingPrefs}>
                <Save className="h-4 w-4" />
                {savingPrefs ? 'Saving...' : 'Update Preferences'}
              </Button>
            </Card>
          </form>

          <form onSubmit={handlePasswordChange}>
            <Card className="space-y-4" padding="p-6">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-blue-600" />
                <h2 className="text-base font-bold text-slate-900">Change Password</h2>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={passwords.current_password}
                  onChange={(e) =>
                    setPasswords((p) => ({ ...p, current_password: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwords.new_password}
                  onChange={(e) =>
                    setPasswords((p) => ({ ...p, new_password: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <Button type="submit" variant="secondary" size="sm" className="w-full" disabled={savingPwd}>
                {savingPwd ? 'Updating...' : 'Change Password'}
              </Button>
            </Card>
          </form>
        </div>
      </div>
    </div>
  );
}
