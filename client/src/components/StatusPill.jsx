const STATUS_STYLES = {
  healthy: {
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-500',
  },
  connected: {
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-500',
  },
  active: {
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-500',
  },
  checking: {
    pill: 'border-blue-200 bg-blue-50 text-blue-800',
    dot: 'bg-blue-500 animate-pulse',
  },
  beta: {
    pill: 'border-blue-200 bg-blue-50 text-blue-800',
    dot: 'bg-blue-600',
  },
  degraded: {
    pill: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  offline: {
    pill: 'border-rose-200 bg-rose-50 text-rose-800',
    dot: 'bg-rose-500',
  },
};

export default function StatusPill({ status = 'checking', label, className = '' }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.checking;
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${style.pill} ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
      <span>{label || status}</span>
    </span>
  );
}
