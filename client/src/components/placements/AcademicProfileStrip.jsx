import { useEffect, useState } from 'react';
import { ExternalLink, GraduationCap, Pencil } from 'lucide-react';
import { usersApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import Button from '../Button';
import Modal from '../Modal';

export default function AcademicProfileStrip({ departments = [], onProfileUpdated }) {
  const { user, refreshUser } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    department_id: '',
    semester: '',
    cgpa: '',
    active_backlogs: '0',
    resume_url: '',
  });

  useEffect(() => {
    if (user) {
      setForm({
        department_id: user.department_id || '',
        semester: user.semester ?? '',
        cgpa: user.cgpa ?? '',
        active_backlogs: user.active_backlogs ?? 0,
        resume_url: user.resume_url || '',
      });
    }
  }, [user, isOpen]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await usersApi.updateMe({
        department_id: form.department_id || null,
        semester: form.semester !== '' ? Number(form.semester) : null,
        cgpa: form.cgpa !== '' ? Number(form.cgpa) : null,
        active_backlogs: form.active_backlogs !== '' ? Number(form.active_backlogs) : 0,
        resume_url: form.resume_url.trim(),
      });
      await refreshUser();
      setIsOpen(false);
      if (onProfileUpdated) onProfileUpdated();
    } catch (err) {
      const details = err?.response?.data?.error?.details;
      const detailMsg =
        details && typeof details === 'object' ? Object.values(details).join(', ') : '';
      setError(
        detailMsg || err?.response?.data?.error?.message || 'Failed to update academic profile'
      );
    } finally {
      setSaving(false);
    }
  };

  const deptLabel = user?.department_code || user?.department_name || 'Not set';
  const isIncomplete =
    !user?.department_id ||
    user?.cgpa === null ||
    user?.cgpa === undefined ||
    user?.active_backlogs === null ||
    user?.active_backlogs === undefined;

  return (
    <>
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Your Academic Eligibility Profile
                </span>
                {isIncomplete && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                    Complete profile for matching
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>
                  Branch: <strong className="text-slate-900">{deptLabel}</strong>
                </span>
                <span>
                  Semester:{' '}
                  <strong className="text-slate-900">
                    {user?.semester ? `Sem ${user.semester}` : 'Not set'}
                  </strong>
                </span>
                <span>
                  CGPA:{' '}
                  <strong className="text-slate-900">
                    {user?.cgpa !== null && user?.cgpa !== undefined ? user.cgpa : 'Not set'}
                  </strong>
                </span>
                <span>
                  Active Backlogs:{' '}
                  <strong className="text-slate-900">{user?.active_backlogs ?? 0}</strong>
                </span>
                <span>
                  Resume:{' '}
                  {user?.resume_url ? (
                    <a
                      href={user.resume_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                    >
                      View Link <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <strong className="text-slate-500">Not added</strong>
                  )}
                </span>
              </div>
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={() => setIsOpen(true)}>
            <Pencil className="h-3.5 w-3.5" />
            Edit Academic Profile
          </Button>
        </div>
      </div>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Edit Academic Profile"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Department / Branch
              </label>
              <select
                value={form.department_id}
                onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                required
              >
                <option value="">Select branch</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Current Semester
              </label>
              <select
                value={form.semester}
                onChange={(e) => setForm((f) => ({ ...f, semester: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Select semester</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                CGPA (0 - 10)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={form.cgpa}
                onChange={(e) => setForm((f) => ({ ...f, cgpa: e.target.value }))}
                placeholder="e.g., 8.50"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Active Backlogs
              </label>
              <input
                type="number"
                min="0"
                max="20"
                value={form.active_backlogs}
                onChange={(e) => setForm((f) => ({ ...f, active_backlogs: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Resume Link (Google Drive / Portfolio PDF)
            </label>
            <input
              type="url"
              value={form.resume_url}
              onChange={(e) => setForm((f) => ({ ...f, resume_url: e.target.value }))}
              placeholder="https://drive.google.com/file/d/..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setIsOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save & Recalculate'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
