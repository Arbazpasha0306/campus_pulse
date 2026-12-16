import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import Button from '../Button';
import FileUploadField from '../FileUploadField';
import Modal from '../Modal';
import SmartFillBar from '../admin/SmartFillBar';

const CATEGORIES = ['academic', 'exam', 'placement', 'event', 'emergency', 'general'];
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function AnnouncementComposerModal({
  isOpen,
  onClose,
  onSave,
  editingItem = null,
  departments = [],
  userRole = 'student',
}) {
  const isClubLead = userRole === 'club_lead';

  const buildInitial = () => {
    if (editingItem) {
      return {
        title: editingItem.title || '',
        body: editingItem.content || editingItem.body || '',
        channel: isClubLead ? 'club' : (editingItem.channel || 'mandatory'),
        category: editingItem.category || 'academic',
        priority: isClubLead ? 'normal' : (editingItem.priority || 'normal'),
        is_campus_wide: editingItem.is_campus_wide ?? true,
        target_department_ids: editingItem.target_department_ids || [],
        target_semesters: editingItem.target_semesters || [],
        is_pinned: Boolean(editingItem.is_pinned),
        attachment_file_id: editingItem.attachment_file_id || null,
      };
    }

    return {
      title: '',
      body: '',
      channel: isClubLead ? 'club' : 'mandatory',
      category: isClubLead ? 'event' : 'academic',
      priority: 'normal',
      is_campus_wide: true,
      target_department_ids: [],
      target_semesters: [],
      is_pinned: false,
      attachment_file_id: null,
    };
  };

  const [form, setForm] = useState(buildInitial);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitial());
    }
  }, [isOpen, editingItem, userRole]);

  const toggleDepartment = (deptId) => {
    setForm((prev) => {
      const exists = prev.target_department_ids.includes(deptId);
      const next = exists
        ? prev.target_department_ids.filter((id) => id !== deptId)
        : [...prev.target_department_ids, deptId];
      return { ...prev, target_department_ids: next };
    });
  };

  const toggleSemester = (sem) => {
    setForm((prev) => {
      const exists = prev.target_semesters.includes(sem);
      const next = exists
        ? prev.target_semesters.filter((s) => s !== sem)
        : [...prev.target_semesters, sem];
      return { ...prev, target_semesters: next };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSave({
        title: form.title,
        body: form.body,
        channel: isClubLead ? 'club' : form.channel,
        category: form.category,
        priority: isClubLead ? 'normal' : form.priority,
        is_campus_wide: form.is_campus_wide,
        target_department_ids: form.is_campus_wide ? [] : form.target_department_ids,
        target_semesters: form.is_campus_wide ? [] : form.target_semesters,
        is_pinned: form.is_pinned,
        attachment_file_id: form.attachment_file_id,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingItem ? 'Edit Announcement' : 'Publish Announcement'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!editingItem && (
          <SmartFillBar
            preferredModuleType="announcement"
            onExtracted={(parsed) => {
              const a = parsed?.announcement || {};
              setForm((prev) => ({
                ...prev,
                title: a.title || prev.title,
                body: a.body || prev.body,
                channel: isClubLead ? 'club' : a.channel || prev.channel,
                category: a.category || prev.category,
                priority: isClubLead ? 'normal' : a.priority || prev.priority,
                is_campus_wide:
                  typeof a.isCampusWide === 'boolean' ? a.isCampusWide : prev.is_campus_wide,
                target_department_ids: a.targetDepartmentIds || prev.target_department_ids,
                target_semesters: a.targetSemesters || prev.target_semesters,
                is_pinned: typeof a.isPinned === 'boolean' ? a.isPinned : prev.is_pinned,
              }));
            }}
          />
        )}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Title</label>
          <input
            type="text"
            required
            minLength={3}
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g., CSE Sem 6 Lab Evaluation Schedule"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              Channel
              {isClubLead && <Lock className="h-3.5 w-3.5 text-slate-400" />}
            </label>
            <select
              disabled={isClubLead}
              value={form.channel}
              onChange={(e) => setForm((p) => ({ ...p, channel: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-600"
            >
              <option value="mandatory">Mandatory Academic & Placement</option>
              <option value="club">Clubs & General</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              Priority
              {isClubLead && <Lock className="h-3.5 w-3.5 text-slate-400" />}
            </label>
            <select
              disabled={isClubLead}
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-600"
            >
              <option value="normal">Normal</option>
              {!isClubLead && <option value="urgent">Urgent</option>}
            </select>
          </div>
        </div>

        {/* Target Audience Selector */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800">Target Audience</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, is_campus_wide: true }))}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                  form.is_campus_wide ? 'bg-blue-600 text-white' : 'text-slate-600'
                }`}
              >
                All Campus
              </button>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, is_campus_wide: false }))}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                  !form.is_campus_wide ? 'bg-blue-600 text-white' : 'text-slate-600'
                }`}
              >
                Specific Dept & Sem
              </button>
            </div>
          </div>

          {!form.is_campus_wide && (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-600">
                  Target Departments (select one or more)
                </p>
                <div className="flex flex-wrap gap-2">
                  {departments.map((d) => {
                    const active = form.target_department_ids.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggleDepartment(d.id)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        {d.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-600">
                  Target Semesters (optional — leave empty for all semesters)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SEMESTERS.map((sem) => {
                    const active = form.target_semesters.includes(sem);
                    return (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => toggleSemester(sem)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          active
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                        }`}
                      >
                        Sem {sem}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Notice Body</label>
          <textarea
            required
            minLength={10}
            rows={5}
            value={form.body}
            onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
            placeholder="Write the full announcement message, deadlines, and instructions..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <FileUploadField
          label="Attachment (Optional PDF, Doc, or Image via R2)"
          category="attachment"
          value={form.attachment_file_id}
          onChange={(fileId) => setForm((p) => ({ ...p, attachment_file_id: fileId }))}
        />

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.is_pinned}
              onChange={(e) => setForm((p) => ({ ...p, is_pinned: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Pin notice to top
          </label>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={submitting}>
              {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Publish Notice'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
