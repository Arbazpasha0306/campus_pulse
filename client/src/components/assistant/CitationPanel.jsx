import { useEffect, useRef } from 'react';
import { BookOpen, FileText } from 'lucide-react';

const CATEGORY_LABELS = {
  academic_rules: 'Academic Rules',
  fees: 'Fees & Finance',
  hostel: 'Hostel',
  exam_policy: 'Exam Policy',
  syllabus: 'Syllabus',
  placement_policy: 'Placement Policy',
  other: 'Circular',
};

export default function CitationPanel({
  sources = [],
  activeCitationIndex = null,
  onSelectCitation,
}) {
  const cardRefs = useRef({});

  useEffect(() => {
    if (activeCitationIndex && cardRefs.current[activeCitationIndex]) {
      cardRefs.current[activeCitationIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeCitationIndex, sources]);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900">Referenced Sources</h3>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
          {sources.length} {sources.length === 1 ? 'citation' : 'citations'}
        </span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {sources.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
            <FileText className="mb-2 h-8 w-8 text-slate-400" />
            <p className="text-xs font-semibold text-slate-700">No active citations selected</p>
            <p className="mt-1 text-xs text-slate-500">
              Ask a campus policy question or click an inline <code className="font-mono">[1]</code>{' '}
              badge to inspect exact document pages and excerpts.
            </p>
          </div>
        ) : (
          sources.map((src) => {
            const isHighlighted = activeCitationIndex === src.citationIndex;
            return (
              <div
                key={`${src.documentId}-${src.citationIndex}`}
                ref={(el) => {
                  cardRefs.current[src.citationIndex] = el;
                }}
                onClick={() => onSelectCitation?.(src.citationIndex)}
                className={`cursor-pointer rounded-xl border p-3.5 transition ${
                  isHighlighted
                    ? 'border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/15'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-blue-600 px-1.5 text-[11px] font-bold text-white">
                      [{src.citationIndex}]
                    </span>
                    <span className="text-xs font-bold text-slate-900">{src.title}</span>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    Page {src.pageNumber}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Active • {src.academicYear}
                  </span>
                  <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {CATEGORY_LABELS[src.category] || src.category}
                  </span>
                </div>

                <p className="mt-2.5 rounded-lg border border-slate-200/80 bg-white p-2.5 text-xs leading-relaxed text-slate-700">
                  {src.excerpt}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
