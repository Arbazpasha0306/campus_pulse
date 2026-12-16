import { useEffect, useState } from 'react';
import Button from '../Button';
import Modal from '../Modal';

const DEFAULT_FORM = {
  department_id: '',
  semester: '6',
  section: 'B',
  day_of_week: '1',
  start_time: '09:00',
  end_time: '10:00',
  subject_code: '',
  subject_name: '',
  faculty_name: '',
  room: '',
  slot_type: 'lecture',
  elective_group: '',
};

export default function SlotFormModal({
  isOpen,
  onClose,
  departments = [],
  defaultCohort = {},
  initialSlot = null,
  onSubmit,
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (initialSlot) {
      setForm({
        department_id: initialSlot.department_id || '',
        semester: String(initialSlot.semester ?? 6),
        section: initialSlot.section || 'A',
        day_of_week: String(initialSlot.day_of_week ?? 1),
        start_time: initialSlot.start_time || '09:00',
        end_time: initialSlot.end_time || '10:00',
        subject_code: initialSlot.subject_code || '',
        subject_name: initialSlot.subject_name || '',
        faculty_name: initialSlot.faculty_name || '',
        room: initialSlot.room || '',
        slot_type: initialSlot.slot_type || 'lecture',
        elective_group: initialSlot.elective_group || '',
      });
    } else {
      setForm({
        ...DEFAULT_FORM,
        department_id: defaultCohort.departmentId || departments[0]?.id || '',
        semester: String(defaultCohort.semester || 6),
        section: defaultCohort.section || 'B',
      });
    }
  }, [initialSlot, isOpen, defaultCohort.departmentId, defaultCohort.semester, defaultCohort.section, departments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        department_id: form.department_id,
        semester: Number(form.semester),
        section: form.section.trim().toUpperCase() || 'A',
        day_of_week: Number(form.day_of_week),
        start_time: form.start_time,
        end_time: form.end_time,
        subject_code: form.subject_code.trim().toUpperCase(),
        subject_name: form.subject_name.trim(),
        faculty_name: form.faculty_name.trim(),
        room: form.room.trim(),
        slot_type: form.slot_type,
        elective_group: form.elective_group.trim() || null,
      });
      onClose();
    } catch (err) {
      const details = err?.response?.data?.error?.details;
      const detailMsg =
        details && typeof details === 'object' ? Object.values(details).join(', ') : '';
      setError(detailMsg || err?.response?.data?.error?.message || 'Failed to save class slot');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialSlot ? 'Edit Timetable Slot' : 'Add Timetable Class Slot'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Department *
            </label>
            <select
              value={form.department_id}
              onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
            <label className="mb-1 block text-xs font-semibold text-slate-700">Semester *</label>
            <select
              value={form.semester}
              onChange={(e) => setForm((f) => ({ ...f, semester: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Sem {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Section *</label>
            <input
              type="text"
              value={form.section}
              onChange={(e) => setForm((f) => ({ ...f, section: e.target.value }))}
              placeholder="e.g., B"
              maxLength={8}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Day *</label>
            <select
              value={form.day_of_week}
              onChange={(e) => setForm((f) => ({ ...f, day_of_week: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="1">Monday</option>
              <option value="2">Tuesday</option>
              <option value="3">Wednesday</option>
              <option value="4">Thursday</option>
              <option value="5">Friday</option>
              <option value="6">Saturday</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Start Time *</label>
            <input
              type="time"
              value={form.start_time}
              onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">End Time *</label>
            <input
              type="time"
              value={form.end_time}
              onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Subject Code *
            </label>
            <input
              type="text"
              value={form.subject_code}
              onChange={(e) => setForm((f) => ({ ...f, subject_code: e.target.value }))}
              placeholder="CS601"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Subject Name *
            </label>
            <input
              type="text"
              value={form.subject_name}
              onChange={(e) => setForm((f) => ({ ...f, subject_name: e.target.value }))}
              placeholder="Distributed Systems"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Room / Lab *</label>
            <input
              type="text"
              value={form.room}
              onChange={(e) => setForm((f) => ({ ...f, room: e.target.value }))}
              placeholder="LH-201"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Faculty Name</label>
            <input
              type="text"
              value={form.faculty_name}
              onChange={(e) => setForm((f) => ({ ...f, faculty_name: e.target.value }))}
              placeholder="Dr. Meera Nair"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Slot Type</label>
            <select
              value={form.slot_type}
              onChange={(e) => setForm((f) => ({ ...f, slot_type: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="lecture">Lecture</option>
              <option value="lab">Lab</option>
              <option value="tutorial">Tutorial</option>
              <option value="elective">Elective</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Elective Group (optional)
            </label>
            <input
              type="text"
              value={form.elective_group}
              onChange={(e) => setForm((f) => ({ ...f, elective_group: e.target.value }))}
              placeholder="e.g., PE-1"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : initialSlot ? 'Update Slot' : 'Add Class Slot'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
