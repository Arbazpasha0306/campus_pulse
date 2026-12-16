const VARIANT_CLASSES = {
  primary: 'bg-blue-600 text-white hover:bg-blue-700 border-transparent shadow-sm',
  accent: 'bg-emerald-600 text-white hover:bg-emerald-700 border-transparent shadow-sm',
  secondary: 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200 shadow-sm',
  ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 border-transparent',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 border-transparent shadow-sm',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2 text-sm rounded-xl',
  lg: 'px-5 py-2.5 text-sm rounded-xl',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  ...props
}) {
  const vClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 border font-semibold transition focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50 ${vClass} ${sClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
