import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Bot,
  Briefcase,
  CalendarDays,
  Megaphone,
  UploadCloud,
  Users,
} from 'lucide-react';

const FUNNEL_COLORS = ['#2563eb', '#4f46e5', '#f59e0b', '#10b981', '#f43f5e'];

export default function AnalyticsCharts({ analytics, days = 30, onDaysChange }) {
  if (!analytics) return null;

  const { kpis, announcementEngagement, eventTurnout, placementFunnel, aiInsights } =
    analytics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">
          Live D1 engagement telemetry across campus modules
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">Window:</span>
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onDaysChange?.(d)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                days === d
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Last {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Active Users</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{kpis.usersByRole.total}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {kpis.usersByRole.student} students &bull; {kpis.usersByRole.faculty} faculty
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Notice Read Rate</span>
            <Megaphone className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {kpis.announcementReadRatePercent}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {kpis.announcementsPublished} notices published
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Event QR Turnout</span>
            <CalendarDays className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {kpis.eventTurnoutPercent}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {kpis.eventRegistrations} total registrations
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Placement Apps</span>
            <Briefcase className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {kpis.totalPlacementApplications}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {kpis.activePlacementDrives} open drives
          </p>
        </div>

        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">AI Answer Rate</span>
            <Bot className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {kpis.aiAnsweredRatePercent}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {kpis.aiQueriesCount} questions logged
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Announcement Read Rate by Department */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">
            Announcement Read Rate by Department (%)
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            Targeted student notice read engagement across engineering branches
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={announcementEngagement}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="departmentCode" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar
                  dataKey="readRatePercent"
                  name="Read Rate %"
                  fill="#2563eb"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Event Registrations vs QR Check-In Turnout */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">
            Event Registrations vs. QR Check-In Turnout
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            Confirmed seats vs. scanned QR attendance across recent campus events
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventTurnout}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="shortTitle" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="registeredCount"
                  name="Registered"
                  fill="#6366f1"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="attendedCount"
                  name="QR Attended"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Placement Funnel */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Placement Pipeline Funnel</h3>
          <p className="mb-4 text-xs text-slate-500">
            Candidate distribution across recruitment stages
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={placementFunnel} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis
                  type="category"
                  dataKey="stage"
                  width={84}
                  tick={{ fontSize: 12, fill: '#334155' }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Students" radius={[0, 6, 6, 0]}>
                  {placementFunnel.map((entry, idx) => (
                    <Cell key={entry.stage} fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. AI Assistant Topics & Policy Gaps */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  AI Assistant Topics &amp; Policy Gaps
                </h3>
                <p className="text-xs text-slate-500">
                  {aiInsights.documentCounts.active} active docs &bull;{' '}
                  {aiInsights.documentCounts.archived} archived docs
                </p>
              </div>
              <Link
                to="/assistant"
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Upload Missing Policy
              </Link>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {aiInsights.topTopics.map((t) => (
                <span
                  key={t.topic}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  {t.topic.replace(/_/g, ' ')}: <strong className="text-blue-700">{t.count}</strong>
                </span>
              ))}
            </div>

            <div className="mt-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-800">
                <AlertCircle className="h-3.5 w-3.5" />
                Recent Unanswered Student Questions (Policy Gaps)
              </div>
              {aiInsights.unansweredQuestions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                  All student queries were covered by active policy documents!
                </p>
              ) : (
                <ul className="max-h-40 space-y-2 overflow-y-auto pr-1">
                  {aiInsights.unansweredQuestions.map((q) => (
                    <li
                      key={q.id}
                      className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950"
                    >
                      <div className="font-medium">&ldquo;{q.question}&rdquo;</div>
                      <div className="mt-0.5 text-[11px] text-amber-800">
                        {q.student_name || 'Student'} &bull;{' '}
                        {new Date(q.created_at).toLocaleDateString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
