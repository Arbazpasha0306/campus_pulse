import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, ExternalLink, Search, Users } from 'lucide-react';
import placementService from '../services/placementService';
import departmentService from '../services/departmentService';
import PageHeader from '../components/PageHeader';
import Button from '../components/Button';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';

const STAGES = ['applied', 'shortlisted', 'interview', 'selected', 'rejected'];

export default function PlacementApplicantsPage() {
  const { id } = useParams();

  const [drive, setDrive] = useState(null);
  const [summary, setSummary] = useState({
    total: 0,
    applied: 0,
    shortlisted: 0,
    interview: 0,
    selected: 0,
    rejected: 0,
  });
  const [applicants, setApplicants] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [departmentId, setDepartmentId] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [minCgpa, setMinCgpa] = useState('');
  const [search, setSearch] = useState('');

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStage, setBulkStage] = useState('shortlisted');
  const [bulkRemarks, setBulkRemarks] = useState('');
  const [updating, setUpdating] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  useEffect(() => {
    departmentService
      .listDepartments()
      .then((list) => setDepartments(list || []))
      .catch(() => {});
  }, []);

  const loadApplicants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await placementService.listApplicants(id, {
        departmentId,
        stage: stageFilter,
        minCgpa,
        search,
      });
      setDrive(data.drive);
      setSummary(data.summary);
      setApplicants(data.applicants || []);
      setSelectedIds([]);
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to load drive applicants');
    } finally {
      setLoading(false);
    }
  }, [id, departmentId, stageFilter, minCgpa, search]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadApplicants();
    }, 150);
    return () => clearTimeout(t);
  }, [loadApplicants]);

  const allSelected = applicants.length > 0 && selectedIds.length === applicants.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(applicants.map((a) => a.id));
    }
  };

  const toggleRow = (appId) => {
    setSelectedIds((prev) =>
      prev.includes(appId) ? prev.filter((item) => item !== appId) : [...prev, appId]
    );
  };

  const handleBulkUpdate = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    setUpdating(true);
    setBanner('');
    try {
      const res = await placementService.bulkUpdateStages(id, {
        applicationIds: selectedIds,
        stage: bulkStage,
        remarks: bulkRemarks.trim(),
      });
      setBanner(
        `Updated ${res.updatedCount} applicant(s) to "${res.stage}" and sent urgent notifications.`
      );
      setBulkRemarks('');
      await loadApplicants();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Bulk stage update failed');
    } finally {
      setUpdating(false);
    }
  };

  const handleInlineStageChange = async (appId, newStage) => {
    setUpdating(true);
    try {
      await placementService.bulkUpdateStages(id, {
        applicationIds: [appId],
        stage: newStage,
      });
      setBanner(`Applicant stage updated to "${newStage}" and student notified.`);
      await loadApplicants();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to update applicant stage');
    } finally {
      setUpdating(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await placementService.exportApplicantsCsv(id, {
        departmentId,
        stage: stageFilter,
        minCgpa,
        search,
      });
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to export CSV');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/placements"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Placement Portal
        </Link>

        <PageHeader
          title={
            drive
              ? `${drive.company_name} — Applicants`
              : 'Drive Applicants'
          }
          subtitle={drive ? `${drive.role_title} • Min CGPA ${Number(drive.min_cgpa).toFixed(1)}` : ''}
          actions={
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          }
        />
      </div>

      {banner && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner('')}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Applicants
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Shortlisted
          </p>
          <p className="mt-1 text-2xl font-bold text-indigo-600">{summary.shortlisted}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Interviewing
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{summary.interview}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Selected
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{summary.selected}</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, USN..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="">All Branches</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} — {d.name}
            </option>
          ))}
        </select>

        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm capitalize text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="all">All Stages</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <input
          type="number"
          step="0.1"
          min="0"
          max="10"
          value={minCgpa}
          onChange={(e) => setMinCgpa(e.target.value)}
          placeholder="Min CGPA filter (e.g., 8.0)"
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <form
          onSubmit={handleBulkUpdate}
          className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-center"
        >
          <span className="text-sm font-bold text-blue-900">
            {selectedIds.length} selected
          </span>

          <select
            value={bulkStage}
            onChange={(e) => setBulkStage(e.target.value)}
            className="rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm font-semibold capitalize text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                Move to {s}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={bulkRemarks}
            onChange={(e) => setBulkRemarks(e.target.value)}
            placeholder="Optional note (e.g., Technical round at 10 AM)"
            className="flex-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />

          <Button type="submit" disabled={updating}>
            {updating ? 'Updating...' : 'Apply Bulk Update'}
          </Button>
        </form>
      )}

      {/* Applicants Table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner label="Loading applicants..." />
        </div>
      ) : applicants.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Applicants Found"
          description="No student applications match the selected filters."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="rounded border-slate-300 text-blue-600"
                      aria-label="Select all applicants"
                    />
                  </th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Academics</th>
                  <th className="px-4 py-3">Resume</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Remarks</th>
                  <th className="px-4 py-3">Applied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applicants.map((app) => {
                  const resumeUrl = app.resume_url_snapshot || app.profile_resume_url;
                  const isChecked = selectedIds.includes(app.id);
                  return (
                    <tr key={app.id} className={isChecked ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'}>
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleRow(app.id)}
                          className="rounded border-slate-300 text-blue-600"
                          aria-label={`Select ${app.full_name}`}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{app.full_name}</div>
                        <div className="text-xs text-slate-500">{app.email}</div>
                        {app.student_id_number && (
                          <div className="text-[11px] font-medium text-slate-400">
                            {app.student_id_number}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <div className="font-semibold">
                          {app.department_code || '—'}{' '}
                          {app.semester ? `• Sem ${app.semester}` : ''}
                        </div>
                        <div className="text-slate-500">
                          CGPA: <strong>{app.cgpa ?? '—'}</strong> &bull; Backlogs:{' '}
                          <strong>{app.active_backlogs ?? 0}</strong>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {resumeUrl ? (
                          <a
                            href={resumeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                          >
                            Resume <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={app.stage}
                          disabled={updating}
                          onChange={(e) => handleInlineStageChange(app.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold capitalize text-slate-800 focus:border-blue-500 focus:outline-none"
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="max-w-xs px-4 py-3.5 text-xs text-slate-600">
                        {app.remarks ? (
                          <span className="line-clamp-2">{app.remarks}</span>
                        ) : (
                          <Badge variant="low">None</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {new Date(app.applied_at).toLocaleDateString()}
                      </td>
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
