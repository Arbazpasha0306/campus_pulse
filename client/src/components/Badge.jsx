const VARIANT_STYLES = {
  primary: 'bg-blue-50 text-blue-700 border-blue-200',
  accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  urgent: 'bg-rose-50 text-rose-700 border-rose-200',
  high: 'bg-amber-50 text-amber-800 border-amber-200',
  normal: 'bg-blue-50 text-blue-700 border-blue-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
  super_admin: 'bg-blue-50 text-blue-800 border-blue-200',
  admin: 'bg-blue-50 text-blue-800 border-blue-200',
  faculty: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  placement_officer: 'bg-amber-50 text-amber-800 border-amber-200',
  club_lead: 'bg-purple-50 text-purple-700 border-purple-200',
  student: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
  ongoing: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-slate-100 text-slate-600 border-slate-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  draft: 'bg-amber-50 text-amber-700 border-amber-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
  default: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function Badge({ children, variant = 'default', className = '' }) {
  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.default;
  const display = typeof children === 'string' ? children.replace(/_/g, ' ') : children;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${style} ${className}`}
    >
      {display}
    </span>
  );
}
