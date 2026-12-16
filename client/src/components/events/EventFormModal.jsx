import { useEffect, useState } from 'react';
import Button from '../Button';
import Modal from '../Modal';
import SmartFillBar from '../admin/SmartFillBar';
import { toLocalDateTimeInput } from '../../utils/format';

const EVENT_CATEGORIES = ['tech', 'workshop', 'cultural', 'sports', 'seminar', 'academic', 'other'];

export default function EventFormModal({
  isOpen,
  onClose,
  onSave,
  editingItem = null,
  departments = [],
}) {
  const buildInitial = () => {
    if (editingItem) {
      return {
        title: editingItem.title || '',
        description: editingItem.description || '',
        venue: editingItem.venue || editingItem.location || '',
        category: editingItem.category || 'tech',
        club_name: editingItem.club_name || '',
        department_id: editingItem.department_id || '',
        start_time: toLocalDateTimeInput(editingItem.start_time),
        end_time: toLocalDateTimeInput(editingItem.end_time),
        registration_deadline: toLocalDateTimeInput(editingItem.registration_deadline),
        capacity: editingItem.capacity ? String(editingItem.capacity) : '',
        status: editingItem.status || 'published',
      };
    }

    return {
      title: '',
      description: '',
      venue: '',
      category: 'tech',
      club_name: '',
      department_id: '',
      start_time: '',
      end_time: '',
      registration_deadline: '',
      capacity: '',
      status: 'published',
    };
  };

  const [form, setForm] = useState(buildInitial);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) setForm(buildInitial());
  }, [isOpen, editingItem]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSave({
        title: form.title,
        description: form.description,
        venue: form.venue,
        category: form.category,
        club_name: form.club_name,
        department_id: form.department_id || null,
        start_time: new Date(form.start_time).toISOString(),
        end_time: new Date(form.end_time).toISOString(),
        registration_deadline: form.registration_deadline
          ? new Date(form.registration_deadline).toISOString()
          : null,
        capacity: form.capacity ? Number.parseInt(form.capacity, 10) : null,
        status: form.status,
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
      title={editingItem ? 'Edit Campus Event' : 'Create Campus Event'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!editingItem && (
          <SmartFillBar
            preferredModuleType="event"
            onExtracted={(parsed) => {
              const ev = parsed?.event || {};
              setForm((prev) => ({
                ...prev,
                title: ev.title || prev.title,
                description: ev.description || prev.description,
                venue: ev.venue || prev.venue,
                category: ev.category || prev.category,
                club_name: ev.clubName || prev.club_name,
                start_time: ev.startTime ? toLocalDateTimeInput(ev.startTime) : prev.start_time,
                end_time: ev.endTime ? toLocalDateTimeInput(ev.endTime) : prev.end_time,
                registration_deadline: ev.registrationDeadline
                  ? toLocalDateTimeInput(ev.registrationDeadline)
                  : prev.registration_deadline,
                capacity: ev.capacity ? String(ev.capacity) : prev.capacity,
              }));
            }}
          />
        )}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Event Title</label>
          <input
            type="text"
            required
            minLength={3}
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g., Cloudflare Workers Hands-On Lab"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {EVENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Club / Host</label>
            <input
              type="text"
              value={form.club_name}
              onChange={(e) => setForm((p) => ({ ...p, club_name: e.target.value }))}
              placeholder="e.g., Developer Club"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Seat Capacity</label>
            <input
              type="number"
              min={1}
              value={form.capacity}
              onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
              placeholder="Unlimited"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Venue</label>
            <input
              type="text"
              required
              value={form.venue}
              onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
              placeholder="e.g., Block A Auditorium"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Department</label>
            <select
              value={form.department_id}
              onChange={(e) => setForm((p) => ({ ...p, department_id: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Campus-Wide</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Start Time</label>
            <input
              type="datetime-local"
              required
              value={form.start_time}
              onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">End Time</label>
            <input
              type="datetime-local"
              required
              value={form.end_time}
              onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              RSVP Deadline (Optional)
            </label>
            <input
              type="datetime-local"
              value={form.registration_deadline}
              onChange={(e) => setForm((p) => ({ ...p, registration_deadline: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Description</label>
          <textarea
            required
            minLength={10}
            rows={4}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Describe the agenda, prerequisites, and speaker details..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        {editingItem && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="published">Published</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled (notifies all attendees)</option>
            </select>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={submitting}>
            {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Publish Event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
