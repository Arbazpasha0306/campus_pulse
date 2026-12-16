import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  Lock,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { usePlacements } from '../hooks/usePlacements';
import placementService from '../services/placementService';
import PageHeader from '../components/PageHeader';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import AcademicProfileStrip from '../components/placements/AcademicProfileStrip';
import DriveCard from '../components/placements/DriveCard';
import StagePipeline from '../components/placements/StagePipeline';
import DriveFormModal from '../components/placements/DriveFormModal';

const JOB_TYPE_FILTERS = [
  { key: 'all', label: 'All Types' },
  { key: 'full_time', label: 'Full Time' },
  { key: 'internship', label: 'Internship' },
  { key: 'intern_to_fte', label: 'Intern + FTE' },
];

export default function PlacementsPage() {
  const { user, isAuthenticated, hasRole } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isStudent = user?.role === 'student';
  const isOfficer = hasRole('placement_officer', 'super_admin');

  const {
    drives,
    myApplications,
    departments,
    scope,
    setScope,
    jobType,
    setJobType,
    status,
    setStatus,
    search,
    setSearch,
    loading,
    error,
    refresh,
  } = usePlacements();

  const [activeTab, setActiveTab] = useState(() => {
    if (!isStudent) return 'drives';
    return searchParams.get('tab') === 'applications' ? 'applications' : 'eligible';
  });

  const [applyTarget, setApplyTarget] = useState(null);
  const [applyResumeUrl, setApplyResumeUrl] = useState('');
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [banner, setBanner] = useState('');

  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [editingDrive, setEditingDrive] = useState(null);

  useEffect(() => {
    if (!isStudent) {
      setActiveTab('drives');
      return;
    }
    const urlTab = searchParams.get('tab');
    if (urlTab === 'applications') {
      setActiveTab('applications');
    }
  }, [isStudent, searchParams]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'eligible') {
      setScope('eligible');
      setSearchParams({});
    } else if (tab === 'all') {
      setScope('all');
      setSearchParams({});
    } else if (tab === 'applications') {
      setSearchParams({ tab: 'applications' });
    }
  };

  const openApplyModal = (drive) => {
    setApplyTarget(drive);
    setApplyResumeUrl(user?.resume_url || '');
    setApplyError('');
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    if (!applyTarget) return;
    setApplying(true);
    setApplyError('');
    try {
      await placementService.applyToDrive(applyTarget.id, {
        resume_url: applyResumeUrl.trim(),
      });
      setBanner(`Application submitted for ${applyTarget.company_name} — ${applyTarget.role_title}!`);
      setApplyTarget(null);
      await refresh();
    } catch (err) {
      const errData = err?.response?.data?.error;
      const reasons = errData?.details?.reasons;
      if (Array.isArray(reasons) && reasons.length > 0) {
        setApplyError(`${errData.message}: ${reasons.join('; ')}`);
      } else {
        setApplyError(errData?.message || 'Unable to submit application');
      }
    } finally {
      setApplying(false);
    }
  };

  const handleSaveDrive = async (payload) => {
    if (editingDrive) {
      await placementService.updateDrive(editingDrive.id, payload);
      setBanner(`Updated drive for ${payload.company_name}.`);
    } else {
      await placementService.createDrive(payload);
      setBanner(`Published placement drive for ${payload.company_name} and notified eligible students.`);
    }
    setEditingDrive(null);
    await refresh();
  };

  const handleCloseDrive = async (drive) => {
    try {
      await placementService.deleteDrive(drive.id, 'close');
      setBanner(`Closed applications for ${drive.company_name}.`);
      await refresh();
    } catch (err) {
      setBanner(err?.response?.data?.error?.message || 'Failed to close drive');
    }
  };

  const handleDeleteDrive = async (drive) => {
    if (!window.confirm(`Delete "${drive.company_name} — ${drive.role_title}"?`)) return;
    try {
      await placementService.deleteDrive(drive.id, 'delete');
      setBanner(`Deleted drive ${drive.company_name}.`);
      await refresh();
    } catch (err) {
      setBanner(err?.response?.data?.error?.message || 'Failed to delete drive');
    }
  };

  const officerStats = useMemo(() => {
    const totalDrives = drives.length;
    const openDrives = drives.filter((d) => d.status === 'open').length;
    const totalApplications = drives.reduce((acc, d) => acc + (d.applicantCount || 0), 0);
    const totalSelected = drives.reduce(
      (acc, d) => acc + (d.stageCounts?.selected || 0),
      0
    );
    return { totalDrives, openDrives, totalApplications, totalSelected };
  }, [drives]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Placement Portal"
        subtitle={
          isOfficer
            ? 'Publish campus recruitment drives, track eligibility, and shortlist applicants.'
            : 'Discover drives matched to your academic profile and track your application stages.'
        }
        badge={
          <Badge variant={isOfficer ? 'placement_officer' : 'primary'}>
            {isOfficer ? 'Officer Console' : 'Career Hub'}
          </Badge>
        }
        actions={
          isOfficer && (
            <Button
              onClick={() => {
                setEditingDrive(null);
                setDriveModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Post Placement Drive
            </Button>
          )
        }
      />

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

      {isStudent && (
        <AcademicProfileStrip departments={departments} onProfileUpdated={refresh} />
      )}

      {isOfficer && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Drives
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{officerStats.totalDrives}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Open Drives
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">{officerStats.openDrives}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Applications Received
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-600">
              {officerStats.totalApplications}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Students Selected
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-600">
              {officerStats.totalSelected}
            </p>
          </div>
        </div>
      )}

      {/* Tabs for Students */}
      {isStudent && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => handleTabChange('eligible')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'eligible'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            Eligible for You
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('all')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Drives
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('applications')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'applications'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            My Applications
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === 'applications'
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {myApplications.length}
            </span>
          </button>
        </div>
      )}

      {/* Filter Bar (when viewing drives) */}
      {activeTab !== 'applications' && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, role, location..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {JOB_TYPE_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setJobType(f.key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  jobType === f.key
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open Only</option>
              <option value="closed">Closed</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>
      )}

      {/* Content Area */}
      {!isAuthenticated ? (
        <EmptyState
          icon={Briefcase}
          title="Sign in to view placement drives"
          description="Log in with your CampusPulse account to see drives matched to your branch and CGPA."
          action={
            <Link to="/login">
              <Button>Sign In</Button>
            </Link>
          }
        />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
          {error}
        </div>
      ) : loading ? (
        <LoadingSkeleton cards={4} columns={2} />
      ) : isStudent && activeTab === 'applications' ? (
        myApplications.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No Applications Yet"
            description="Browse your eligible placement drives and submit your first application."
            action={
              <Button onClick={() => handleTabChange('eligible')}>Browse Eligible Drives</Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {myApplications.map((app) => (
              <StagePipeline key={app.id} application={app} />
            ))}
          </div>
        )
      ) : isOfficer ? (
        drives.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No Placement Drives Found"
            description="Create a new placement drive to automatically notify eligible students."
            action={
              <Button
                onClick={() => {
                  setEditingDrive(null);
                  setDriveModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Post Placement Drive
              </Button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Company & Role</th>
                    <th className="px-4 py-3">Criteria</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3">Applicants</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {drives.map((drive) => {
                    const branches =
                      drive.eligibleDepartments?.length > 0
                        ? drive.eligibleDepartments.map((d) => d.code).join(', ')
                        : 'All';
                    return (
                      <tr key={drive.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-slate-900">{drive.company_name}</div>
                          <div className="text-xs text-slate-600">{drive.role_title}</div>
                          <div className="mt-1 text-xs font-semibold text-emerald-700">
                            {drive.package_lpa || drive.stipend_monthly || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          <div>Branches: {branches}</div>
                          <div>
                            CGPA &ge; {Number(drive.min_cgpa).toFixed(1)} &bull; Backlogs &le;{' '}
                            {drive.max_backlogs}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          {new Date(drive.application_deadline).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-sm font-bold text-slate-900">
                            {drive.applicantCount ?? 0} total
                          </div>
                          {drive.stageCounts && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {drive.stageCounts.shortlisted} shortlisted &bull;{' '}
                              {drive.stageCounts.selected} selected
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={drive.status === 'open' ? 'published' : drive.status}>
                            {drive.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Link
                              to={`/placements/${drive.id}/applicants`}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              <Users className="h-3.5 w-3.5" />
                              Review Applicants
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDrive(drive);
                                setDriveModalOpen(true);
                              }}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              title="Edit Drive"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            {drive.status === 'open' && (
                              <button
                                type="button"
                                onClick={() => handleCloseDrive(drive)}
                                className="rounded-lg border border-amber-200 p-1.5 text-amber-700 hover:bg-amber-50"
                                title="Close Drive"
                              >
                                <Lock className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteDrive(drive)}
                              className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                              title="Delete Drive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : drives.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={
            scope === 'eligible'
              ? 'No Eligible Open Drives Right Now'
              : 'No Placement Drives Match Your Filters'
          }
          description={
            scope === 'eligible'
              ? 'Try switching to "All Drives" to see eligibility criteria or update your academic profile above.'
              : 'Try clearing your search or status filter.'
          }
          action={
            isStudent &&
            scope === 'eligible' && (
              <Button variant="secondary" onClick={() => handleTabChange('all')}>
                View All Drives
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {drives.map((drive) => (
            <DriveCard
              key={drive.id}
              drive={drive}
              onApply={openApplyModal}
              onViewApplication={() => handleTabChange('applications')}
            />
          ))}
        </div>
      )}

      {/* Quick Apply Modal */}
      <Modal
        isOpen={Boolean(applyTarget)}
        onClose={() => setApplyTarget(null)}
        title={applyTarget ? `Apply to ${applyTarget.company_name}` : 'Apply'}
        maxWidth="max-w-md"
      >
        {applyTarget && (
          <form onSubmit={handleApplySubmit} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
              <div className="font-bold text-slate-900">{applyTarget.role_title}</div>
              <div className="mt-0.5 text-xs text-slate-600">
                {applyTarget.package_lpa || applyTarget.stipend_monthly || 'Compensation TBA'}
                {applyTarget.location ? ` • ${applyTarget.location}` : ''}
              </div>
            </div>

            {applyError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {applyError}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Resume URL for this Application
              </label>
              <input
                type="url"
                value={applyResumeUrl}
                onChange={(e) => setApplyResumeUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Pre-filled from your Academic Profile. You can update it for this submission.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                onClick={() => setApplyTarget(null)}
                disabled={applying}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={applying}>
                {applying ? 'Submitting...' : 'Confirm & Submit'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Officer Drive Create/Edit Modal */}
      <DriveFormModal
        isOpen={driveModalOpen}
        onClose={() => {
          setDriveModalOpen(false);
          setEditingDrive(null);
        }}
        departments={departments}
        initialDrive={editingDrive}
        onSubmit={handleSaveDrive}
      />
    </div>
  );
}
