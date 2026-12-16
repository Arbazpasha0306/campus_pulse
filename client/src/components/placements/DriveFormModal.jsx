import { useEffect, useState } from 'react';
import Button from '../Button';
import Modal from '../Modal';
import SmartFillBar from '../admin/SmartFillBar';

function toLocalDatetimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const DEFAULT_FORM = {
  company_name: '',
  role_title: '',
  job_type: 'full_time',
  package_lpa: '',
  stipend_monthly: '',
  location: '',
  description: '',
  eligible_department_ids: [],
  eligible_semesters: [],
  min_cgpa: '7.0',
  max_backlogs: '0',
  application_deadline: '',
  drive_date: '',
  external_apply_url: '',
  status: 'open',
};

export default function DriveFormModal({
  isOpen,
  onClose,
  departments = [],
  initialDrive = null,
  onSubmit,
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (initialDrive) {
      setForm({
        company_name: initialDrive.company_name || '',
        role_title: initialDrive.role_title || '',
        job_type: initialDrive.job_type || 'full_time',
        package_lpa: initialDrive.package_lpa || '',
        stipend_monthly: initialDrive.stipend_monthly || '',
        location: initialDrive.location || '',
        description: initialDrive.description || '',
        eligible_department_ids: initialDrive.eligible_department_ids || [],
        eligible_semesters: initialDrive.eligible_semesters || [],
        min_cgpa: String(initialDrive.min_cgpa ?? 0),
        max_backlogs: String(initialDrive.max_backlogs ?? 0),
        application_deadline: toLocalDatetimeInput(initialDrive.application_deadline),
        drive_date: toLocalDatetimeInput(initialDrive.drive_date),
        external_apply_url: initialDrive.external_apply_url || '',
        status: initialDrive.status || 'open',
      });
    } else {
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      setForm({
        ...DEFAULT_FORM,
        application_deadline: toLocalDatetimeInput(nextWeek.toISOString()),
      });
    }
  }, [initialDrive, isOpen]);

  const toggleDepartment = (deptId) => {
    setForm((prev) => {
      const exists = prev.eligible_department_ids.includes(deptId);
      return {
        ...prev,
        eligible_department_ids: exists
          ? prev.eligible_department_ids.filter((id) => id !== deptId)
          : [...prev.eligible_department_ids, deptId],
      };
    });
  };

  const toggleSemester = (sem) => {
    setForm((prev) => {
      const exists = prev.eligible_semesters.includes(sem);
      return {
        ...prev,
        eligible_semesters: exists
          ? prev.eligible_semesters.filter((s) => s !== sem)
          : [...prev.eligible_semesters, sem].sort((a, b) => a - b),
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        company_name: form.company_name.trim(),
        role_title: form.role_title.trim(),
        job_type: form.job_type,
        package_lpa: form.package_lpa.trim(),
        stipend_monthly: form.stipend_monthly.trim(),
        location: form.location.trim(),
        description: form.description.trim(),
        eligible_department_ids: form.eligible_department_ids,
        eligible_semesters: form.eligible_semesters,
        min_cgpa: Number(form.min_cgpa || 0),
        max_backlogs: Number(form.max_backlogs || 0),
        application_deadline: new Date(form.application_deadline).toISOString(),
        drive_date: form.drive_date ? new Date(form.drive_date).toISOString() : null,
        external_apply_url: form.external_apply_url.trim(),
        status: form.status,
      };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      const details = err?.response?.data?.error?.details;
      const detailMsg =
        details && typeof details === 'object' ? Object.values(details).join(', ') : '';
      setError(detailMsg || err?.response?.data?.error?.message || 'Failed to save placement drive');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialDrive ? 'Edit Placement Drive' : 'Post New Placement Drive'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!initialDrive && (
          <SmartFillBar
            preferredModuleType="placement"
            onExtracted={(parsed) => {
              const pl = parsed?.placement || {};
              setForm((prev) => ({
                ...prev,
                company_name: pl.companyName || prev.company_name,
                role_title: pl.roleTitle || prev.role_title,
                job_type: pl.jobType || prev.job_type,
                package_lpa: pl.packageLpa || prev.package_lpa,
                stipend_monthly: pl.stipendMonthly || prev.stipend_monthly,
                location: pl.location || prev.location,
                description: pl.description || prev.description,
                eligible_department_ids: pl.eligibleDepartmentIds || prev.eligible_department_ids,
                eligible_semesters: pl.eligibleSemesters || prev.eligible_semesters,
                min_cgpa: pl.minCgpa !== undefined ? String(pl.minCgpa) : prev.min_cgpa,
                max_backlogs:
                  pl.maxBacklogs !== undefined ? String(pl.maxBacklogs) : prev.max_backlogs,
                application_deadline: pl.applicationDeadline
                  ? toLocalDatetimeInput(pl.applicationDeadline)
                  : prev.application_deadline,
              }));
            }}
          />
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Company Name *</label>
            <input
              type="text"
              value={form.company_name}
              onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))}
              placeholder="e.g., Atlassian"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Role Title *</label>
            <input
              type="text"
              value={form.role_title}
              onChange={(e) => setForm((f) => ({ ...f, role_title: e.target.value }))}
              placeholder="e.g., Software Development Engineer"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Job Type</label>
            <select
              value={form.job_type}
              onChange={(e) => setForm((f) => ({ ...f, job_type: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="full_time">Full Time</option>
              <option value="internship">Internship</option>
              <option value="intern_to_fte">Intern + FTE</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Package (LPA)
            </label>
            <input
              type="text"
              value={form.package_lpa}
              onChange={(e) => setForm((f) => ({ ...f, package_lpa: e.target.value }))}
              placeholder="e.g., 18 LPA"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Monthly Stipend (if internship)
            </label>
            <input
              type="text"
              value={form.stipend_monthly}
              onChange={(e) => setForm((f) => ({ ...f, stipend_monthly: e.target.value }))}
              placeholder="e.g., 45,000/month"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="e.g., Bengaluru (Hybrid)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              External Apply URL (optional)
            </label>
            <input
              type="url"
              value={form.external_apply_url}
              onChange={(e) => setForm((f) => ({ ...f, external_apply_url: e.target.value }))}
              placeholder="https://careers.company.com/..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Min CGPA *</label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={form.min_cgpa}
              onChange={(e) => setForm((f) => ({ ...f, min_cgpa: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Max Active Backlogs *
            </label>
            <input
              type="number"
              min="0"
              max="20"
              value={form.max_backlogs}
              onChange={(e) => setForm((f) => ({ ...f, max_backlogs: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Application Deadline *
            </label>
            <input
              type="datetime-local"
              value={form.application_deadline}
              onChange={(e) => setForm((f) => ({ ...f, application_deadline: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Drive Date (optional)
            </label>
            <input
              type="datetime-local"
              value={form.drive_date}
              onChange={(e) => setForm((f) => ({ ...f, drive_date: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Eligible Branches{' '}
            <span className="font-normal text-slate-500">(leave all unchecked for All Branches)</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {departments.map((dept) => {
              const checked = form.eligible_department_ids.includes(dept.id);
              return (
                <label
                  key={dept.id}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    checked
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDepartment(dept.id)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  {dept.code}
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Eligible Semesters{' '}
            <span className="font-normal text-slate-500">(optional — leave empty for any)</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
              const selected = form.eligible_semesters.includes(sem);
              return (
                <button
                  key={sem}
                  type="button"
                  onClick={() => toggleSemester(sem)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    selected
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Sem {sem}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Job Description & Rounds
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Describe role expectations, interview rounds, bond details..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : initialDrive ? 'Update Drive' : 'Publish Drive'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
