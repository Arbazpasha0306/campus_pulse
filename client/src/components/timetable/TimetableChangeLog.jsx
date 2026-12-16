import { ArrowRight, History } from 'lucide-react';
import EmptyState from '../EmptyState';

const CHANGE_BADGES = {
  room_swap: 'border-amber-200 bg-amber-50 text-amber-800',
  rescheduled: 'border-blue-200 bg-blue-50 text-blue-700',
  cancelled: 'border-rose-200 bg-rose-50 text-rose-700',
  restored: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  created: 'border-slate-200 bg-slate-100 text-slate-700',
  updated: 'border-slate-200 bg-slate-100 text-slate-700',
};

const CHANGE_LABELS = {
  room_swap: 'Room Swap',
  rescheduled: 'Rescheduled',
  cancelled: 'Cancelled',
  restored: 'Restored',
  created: 'Created',
  updated: 'Updated',
};

function formatChangeSide(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const parts = [];
  if (obj.start_time && obj.end_time) parts.push(`${obj.start_time}–${obj.end_time}`);
  if (obj.room) parts.push(obj.room);
  if (obj.status === 'cancelled') parts.push('Cancelled');
  if (obj.status === 'scheduled' && parts.length === 0) parts.push('Scheduled');
  return parts.join(' • ');
}

export default function TimetableChangeLog({ changes = [] }) {
  if (changes.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No Recent Schedule Changes"
        description="Room swaps, time reschedules, and class cancellations will appear here."
      />
    );
  }

  return (
    <div className="space-y-3">
      {changes.map((item) => {
        const beforeStr = formatChangeSide(item.previous_values);
        const afterStr = formatChangeSide(item.new_values);
        return (
          <div
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                    CHANGE_BADGES[item.change_type] || CHANGE_BADGES.updated
                  }`}
                >
                  {CHANGE_LABELS[item.change_type] || item.change_type}
                </span>
                {item.department_code && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {item.department_code} &bull; Sem {item.semester} Sec {item.section}
                  </span>
                )}
              </div>

              <span className="text-xs text-slate-400">
                {new Date(item.created_at).toLocaleString()}
              </span>
            </div>

            <p className="mt-2 text-sm font-bold text-slate-900">{item.summary}</p>

            {(beforeStr || afterStr) && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {beforeStr && (
                  <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-500 line-through">
                    {beforeStr}
                  </span>
                )}
                {beforeStr && afterStr && (
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                )}
                {afterStr && (
                  <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900">
                    {afterStr}
                  </span>
                )}
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              {item.reason && (
                <span>
                  Reason: <strong className="text-slate-700">{item.reason}</strong>
                </span>
              )}
              {item.effective_date && <span>Effective: {item.effective_date}</span>}
              {item.changed_by_name && <span>By {item.changed_by_name}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
