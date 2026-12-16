import { Calendar, Clock, Trash2 } from 'lucide-react';
import EmptyState from '../EmptyState';

const TYPE_STYLES = {
  exam: {
    badge: 'border-rose-200 bg-rose-50 text-rose-700',
    accent: 'bg-rose-500',
    label: 'Exam',
  },
  deadline: {
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    accent: 'bg-amber-500',
    label: 'Deadline',
  },
  holiday: {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    accent: 'bg-emerald-500',
    label: 'Holiday',
  },
  academic: {
    badge: 'border-blue-200 bg-blue-50 text-blue-700',
    accent: 'bg-blue-500',
    label: 'Academic',
  },
};

const FILTER_OPTIONS = [
  { key: 'all', label: 'All Events' },
  { key: 'exam', label: 'Exams' },
  { key: 'deadline', label: 'Deadlines' },
  { key: 'holiday', label: 'Holidays' },
  { key: 'academic', label: 'Academic' },
];

function getCountdownLabel(startYmd, endYmd) {
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
    new Date()
  );
  if (todayStr >= startYmd && todayStr <= endYmd) {
    return { text: 'Today', className: 'bg-blue-600 text-white' };
  }
  if (endYmd < todayStr) {
    return { text: 'Completed', className: 'bg-slate-100 text-slate-500' };
  }
  const startMs = Date.parse(`${startYmd}T00:00:00Z`);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const days = Math.round((startMs - todayMs) / (1000 * 60 * 60 * 24));
  if (days === 1) return { text: 'Tomorrow', className: 'bg-amber-100 text-amber-800' };
  return { text: `In ${days} days`, className: 'bg-slate-100 text-slate-700' };
}

function formatDateRange(startYmd, endYmd) {
  const opts = { month: 'short', day: 'numeric', year: 'numeric' };
  const s = new Date(`${startYmd}T00:00:00Z`).toLocaleDateString(undefined, {
    ...opts,
    timeZone: 'UTC',
  });
  if (!endYmd || endYmd === startYmd) return s;
  const e = new Date(`${endYmd}T00:00:00Z`).toLocaleDateString(undefined, {
    ...opts,
    timeZone: 'UTC',
  });
  return `${s} – ${e}`;
}

export default function AcademicCalendarView({
  events = [],
  calendarType = 'all',
  onFilterChange,
  isStaff = false,
  onDeleteEvent,
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => onFilterChange?.(opt.key)}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
              calendarType === opt.key
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No Calendar Events"
          description="No academic calendar dates match your selected filter."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {events.map((ev) => {
            const style = TYPE_STYLES[ev.event_type] || TYPE_STYLES.academic;
            const countdown = getCountdownLabel(ev.start_date, ev.end_date);
            const scopeLabel = ev.department_code
              ? `${ev.department_code}${ev.semester ? ` • Sem ${ev.semester}` : ''}`
              : ev.semester
                ? `Sem ${ev.semester}`
                : 'Campus-wide';

            return (
              <div
                key={ev.id}
                className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pl-5 shadow-sm"
              >
                <div className={`absolute bottom-0 left-0 top-0 w-1.5 ${style.accent}`} />

                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${style.badge}`}
                      >
                        {style.label}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {scopeLabel}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{ev.title}</h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${countdown.className}`}
                    >
                      {countdown.text}
                    </span>
                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => onDeleteEvent?.(ev)}
                        className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                        title="Delete event"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>{formatDateRange(ev.start_date, ev.end_date)}</span>
                </div>

                {ev.description && (
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{ev.description}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
