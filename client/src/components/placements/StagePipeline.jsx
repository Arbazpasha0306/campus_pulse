import { Building2, Check, ExternalLink, MapPin, MessageSquare, XCircle } from 'lucide-react';

const PIPELINE_STEPS = [
  { key: 'applied', label: 'Applied' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'interview', label: 'Interview' },
  { key: 'selected', label: 'Selected' },
];

export default function StagePipeline({ application }) {
  const isRejected = application.stage === 'rejected';
  const activeIdx = PIPELINE_STEPS.findIndex((s) => s.key === application.stage);
  const compLabel = application.package_lpa || application.stipend_monthly || '';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">{application.company_name}</h3>
              {compLabel && (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                  {compLabel}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600">{application.role_title}</p>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              {application.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {application.location}
                </span>
              )}
              <span>
                Applied {new Date(application.applied_at).toLocaleDateString()}
              </span>
              {application.resume_url_snapshot && (
                <a
                  href={application.resume_url_snapshot}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                >
                  Submitted Resume <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>

        <span
          className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold capitalize ${
            isRejected
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : application.stage === 'selected'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-blue-200 bg-blue-50 text-blue-700'
          }`}
        >
          {isRejected && <XCircle className="h-3.5 w-3.5" />}
          {application.stage}
        </span>
      </div>

      {/* Stage Stepper */}
      {isRejected ? (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-3 text-sm text-rose-800">
          Application did not advance further in this drive. Keep exploring other eligible opportunities!
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-4 gap-2">
          {PIPELINE_STEPS.map((step, idx) => {
            const reached = activeIdx >= idx;
            const current = activeIdx === idx;
            return (
              <div key={step.key} className="flex flex-col items-center text-center">
                <div className="flex w-full items-center">
                  <div
                    className={`h-0.5 flex-1 ${
                      idx === 0
                        ? 'bg-transparent'
                        : reached
                          ? 'bg-blue-600'
                          : 'bg-slate-200'
                    }`}
                  />
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                      reached
                        ? step.key === 'selected'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-white text-slate-400'
                    } ${current ? 'ring-4 ring-blue-100' : ''}`}
                  >
                    {reached ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                  </div>
                  <div
                    className={`h-0.5 flex-1 ${
                      idx === PIPELINE_STEPS.length - 1
                        ? 'bg-transparent'
                        : activeIdx > idx
                          ? 'bg-blue-600'
                          : 'bg-slate-200'
                    }`}
                  />
                </div>
                <span
                  className={`mt-1.5 text-xs font-semibold ${
                    reached ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {application.remarks && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
          <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
          <div>
            <span className="font-semibold text-slate-900">Placement Officer Note: </span>
            {application.remarks}
          </div>
        </div>
      )}

      <div className="mt-3 text-right text-[11px] text-slate-400">
        Last updated {new Date(application.updated_at).toLocaleString()}
      </div>
    </div>
  );
}
