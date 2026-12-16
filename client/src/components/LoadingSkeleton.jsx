export default function LoadingSkeleton({ cards = 4, columns = 2 }) {
  const gridClass =
    columns === 1
      ? 'grid-cols-1'
      : columns === 3
        ? 'grid-cols-1 md:grid-cols-3'
        : 'grid-cols-1 md:grid-cols-2';

  return (
    <div className={`grid gap-4 ${gridClass}`} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: cards }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-2/5 rounded bg-slate-200" />
            <div className="h-5 w-16 rounded-full bg-slate-100" />
          </div>
          <div className="mt-3 h-3 w-3/5 rounded bg-slate-100" />
          <div className="mt-4 space-y-2">
            <div className="h-3 w-full rounded bg-slate-100" />
            <div className="h-3 w-4/5 rounded bg-slate-100" />
          </div>
          <div className="mt-4 flex gap-2">
            <div className="h-6 w-20 rounded-lg bg-slate-100" />
            <div className="h-6 w-24 rounded-lg bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
