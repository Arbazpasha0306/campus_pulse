import { History, Search } from 'lucide-react';
import Badge from '../Badge';
import EmptyState from '../EmptyState';
import LoadingSpinner from '../LoadingSpinner';

export default function AuditLogTable({
  logs = [],
  loading = false,
  actionFilter = '',
  onActionFilterChange,
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Security &amp; Publishing Audit Trail</h3>
          <p className="text-xs text-slate-500">
            Tracks notice parsing, document indexing, placement stage updates, timetable overrides, and role changes.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => onActionFilterChange?.(e.target.value)}
            placeholder="Filter action (e.g., PARSE, ROLE)..."
            className="w-full rounded-xl border border-slate-200 py-1.5 pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <LoadingSpinner label="Loading audit logs..." />
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No Audit Logs Found"
          description="No administrative events match your current filter."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs">
                      <div className="font-bold text-slate-900">
                        {log.actor_name || 'System'}
                      </div>
                      {log.actor_role && (
                        <div className="mt-0.5">
                          <Badge variant={log.actor_role}>{log.actor_role}</Badge>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold text-slate-800">
                        {log.action}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="font-semibold capitalize">
                        {(log.target_type || '').replace(/_/g, ' ')}
                      </span>
                      {log.target_id && (
                        <div className="max-w-[140px] truncate font-mono text-[11px] text-slate-400">
                          {log.target_id}
                        </div>
                      )}
                    </td>
                    <td className="max-w-sm px-4 py-3 text-xs text-slate-700">
                      {log.details || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
