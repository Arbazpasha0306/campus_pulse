import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import Badge from '../Badge';
import Button from '../Button';

const JOB_TYPE_LABELS = {
  full_time: 'Full Time',
  internship: 'Internship',
  intern_to_fte: 'Intern + FTE',
};

const STAGE_STYLES = {
  applied: 'bg-blue-50 text-blue-700 border-blue-200',
  shortlisted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  interview: 'bg-amber-50 text-amber-800 border-amber-200',
  selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

function getDeadlineBadge(deadlineIso, status) {
  if (status && status !== 'open') {
    return {
      text: status === 'closed' ? 'Closed' : status,
      className: 'bg-slate-100 text-slate-600 border-slate-200 capitalize',
    };
  }
  if (!deadlineIso) return null;
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  if (diffMs < 0) {
    return {
      text: 'Deadline Passed',
      className: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }
  const hours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (hours <= 48) {
    return {
      text: hours <= 24 ? `Closes in ${hours}h` : `Closes in ${Math.ceil(hours / 24)}d`,
      className: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  const formatted = new Date(deadlineIso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  return {
    text: `Apply by ${formatted}`,
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  };
}

export default function DriveCard({ drive, onApply, onViewApplication }) {
  const deadlineBadge = getDeadlineBadge(drive.application_deadline, drive.status);
  const compLabel = drive.package_lpa || drive.stipend_monthly || 'Compensation TBA';
  const eligible = drive.eligibility?.isEligible;
  const reasons = drive.eligibility?.reasons || [];
  const myApp = drive.myApplication;

  const branchLabel =
    drive.eligibleDepartments?.length > 0
      ? drive.eligibleDepartments.map((d) => d.code).join(', ')
      : 'All Branches';

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{drive.company_name}</h3>
              <p className="text-sm font-medium text-slate-700">{drive.role_title}</p>
            </div>
          </div>

          {deadlineBadge && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${deadlineBadge.className}`}
            >
              <Clock className="h-3 w-3" />
              {deadlineBadge.text}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
            <Briefcase className="h-3.5 w-3.5" />
            {compLabel}
          </span>
          <Badge variant="normal">{JOB_TYPE_LABELS[drive.job_type] || drive.job_type}</Badge>
          {drive.location && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              {drive.location}
            </span>
          )}
        </div>

        {drive.description && (
          <p className="line-clamp-2 text-sm text-slate-600">{drive.description}</p>
        )}

        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 text-xs">
          <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
            Branches: {branchLabel}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
            Min CGPA: {Number(drive.min_cgpa ?? 0).toFixed(1)}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
            Max Backlogs: {drive.max_backlogs ?? 0}
          </span>
          {drive.eligible_semesters?.length > 0 && (
            <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
              Sem: {drive.eligible_semesters.join(', ')}
            </span>
          )}
        </div>

        {!myApp && !eligible && reasons.length > 0 && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-rose-800">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Why you are not eligible:
            </div>
            <ul className="list-disc space-y-0.5 pl-4 text-xs text-rose-700">
              {reasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-2">
          {drive.external_apply_url && (
            <a
              href={drive.external_apply_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600"
            >
              Job Link <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {myApp ? (
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${
                STAGE_STYLES[myApp.stage] || STAGE_STYLES.applied
              }`}
            >
              {myApp.stage}
            </span>
            <Button variant="secondary" size="sm" onClick={() => onViewApplication?.(drive)}>
              View Status
            </Button>
          </div>
        ) : eligible ? (
          <Button size="sm" onClick={() => onApply?.(drive)}>
            <CheckCircle2 className="h-4 w-4" />
            Apply Now
          </Button>
        ) : (
          <Button size="sm" variant="secondary" disabled>
            Not Eligible
          </Button>
        )}
      </div>
    </div>
  );
}
