import { useEffect, useState } from 'react';
import Button from '../Button';
import Modal from '../Modal';

export default function SlotChangeModal({ isOpen, onClose, slot, onSubmit }) {
  const [action, setAction] = useState('room_swap');
  const [overrideRoom, setOverrideRoom] = useState('');
  const [overrideStart, setOverrideStart] = useState('');
  const [overrideEnd, setOverrideEnd] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (slot) {
      setAction('room_swap');
      setOverrideRoom(slot.override_room || slot.room || '');
      setOverrideStart(slot.override_start_time || slot.start_time || '09:00');
      setOverrideEnd(slot.override_end_time || slot.end_time || '10:00');
      setEffectiveDate('');
      setReason('');
    }
  }, [slot, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!slot) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        action,
        reason: reason.trim(),
        effective_date: effectiveDate || undefined,
      };
      if (action === 'room_swap') {
        payload.override_room = overrideRoom.trim();
      } else if (action === 'rescheduled') {
        payload.override_start_time = overrideStart;
        payload.override_end_time = overrideEnd;
        if (overrideRoom.trim()) payload.override_room = overrideRoom.trim();
      }
      await onSubmit(slot.id, payload);
      onClose();
    } catch (err) {
      const details = err?.response?.data?.error?.details;
      const detailMsg =
        details && typeof details === 'object' ? Object.values(details).join(', ') : '';
      setError(detailMsg || err?.response?.data?.error?.message || 'Failed to publish timetable update');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen && Boolean(slot)}
      onClose={onClose}
      title={slot ? `Update ${slot.subject_code} — ${slot.subject_name}` : 'Update Slot'}
      maxWidth="max-w-lg"
    >
      {slot && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <div>
              Current schedule:{' '}
              <strong className="text-slate-900">
                {slot.override_start_time || slot.start_time}–
                {slot.override_end_time || slot.end_time}
              </strong>{' '}
              in{' '}
              <strong className="text-slate-900">
                {slot.override_room || slot.room}
              </strong>
            </div>
            <div className="mt-0.5">
              Submitting sends an urgent notification to{' '}
              <strong className="text-slate-900">
                {slot.department_code || 'Dept'} &bull; Sem {slot.semester} Sec {slot.section}
              </strong>{' '}
              students only.
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Change Action
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'room_swap', label: 'Room Swap' },
                { key: 'rescheduled', label: 'Reschedule' },
                { key: 'cancelled', label: 'Cancel Class' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setAction(opt.key)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    action === opt.key
                      ? opt.key === 'cancelled'
                        ? 'border-rose-500 bg-rose-50 text-rose-700'
                        : 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {action === 'room_swap' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                New Room / Lab *
              </label>
              <input
                type="text"
                value={overrideRoom}
                onChange={(e) => setOverrideRoom(e.target.value)}
                placeholder="e.g., Lab-3B"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
          )}

          {action === 'rescheduled' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  New Start *
                </label>
                <input
                  type="time"
                  value={overrideStart}
                  onChange={(e) => setOverrideStart(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  New End *
                </label>
                <input
                  type="time"
                  value={overrideEnd}
                  onChange={(e) => setOverrideEnd(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Room (optional)
                </label>
                <input
                  type="text"
                  value={overrideRoom}
                  onChange={(e) => setOverrideRoom(e.target.value)}
                  placeholder={slot.room}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Effective Date (optional)
            </label>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reason (shown to students) *
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Projector maintenance in LH-201"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              minLength={3}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={action === 'cancelled' ? 'danger' : 'primary'}
              disabled={saving}
            >
              {saving ? 'Publishing...' : 'Publish & Notify Students'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
