import { Archive, CheckCircle2, FileText, Plus, Search, Trash2 } from 'lucide-react';
import Button from '../Button';
import EmptyState from '../EmptyState';

const CATEGORY_LABELS = {
  academic_rules: 'Academic Rules',
  fees: 'Fees',
  hostel: 'Hostel',
  exam_policy: 'Exam Policy',
  syllabus: 'Syllabus',
  placement_policy: 'Placement Policy',
  other: 'Other',
};

export default function DocumentRepositoryTab({
  documents = [],
  isStaff = false,
  statusFilter = 'all',
  onStatusFilterChange,
  search = '',
  onSearchChange,
  onOpenUpload,
  onToggleStatus,
  onDelete,
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search policy title, filename, or summary..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isStaff && (
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              {[
                { key: 'all', label: 'All' },
                { key: 'active', label: 'Active' },
                { key: 'archived', label: 'Archived' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onStatusFilterChange?.(opt.key)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    statusFilter === opt.key
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {isStaff && (
            <Button size="sm" onClick={onOpenUpload}>
              <Plus className="h-4 w-4" />
              Upload Document
            </Button>
          )}
        </div>
      </div>

      {documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No Policy Documents Found"
          description={
            isStaff
              ? 'Upload PDF circulars or paste policy text to index them for AI Assistant Q&A.'
              : 'No active official documents match your search.'
          }
          action={
            isStaff && (
              <Button size="sm" onClick={onOpenUpload}>
                <Plus className="h-4 w-4" />
                Upload Document
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Category & Year</th>
                  <th className="px-4 py-3">Coverage</th>
                  <th className="px-4 py-3">Status</th>
                  {isStaff && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => {
                  const isActive = doc.status === 'active';
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{doc.title}</div>
                        {doc.summary && (
                          <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-slate-500">
                            {doc.summary}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-semibold text-slate-700">
                          {CATEGORY_LABELS[doc.category] || doc.category}
                        </div>
                        <div className="text-slate-500">
                          {doc.academic_year}
                          {doc.department_code ? ` • ${doc.department_code}` : ' • Campus-wide'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div>{doc.page_count} page(s)</div>
                        <div className="text-slate-400">{doc.chunk_count} chunks</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Archive className="h-3 w-3" />
                          )}
                          {isActive ? 'Active' : 'Archived'}
                        </span>
                      </td>
                      {isStaff && (
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onToggleStatus?.(doc.id, isActive ? 'archived' : 'active')
                              }
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                isActive
                                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {isActive ? 'Archive' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete?.(doc)}
                              className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                              title="Delete document"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
