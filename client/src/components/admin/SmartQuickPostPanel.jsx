import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Sparkles,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import adminService from '../../services/adminService';
import { announcementService } from '../../services/announcementService';
import { eventService } from '../../services/eventService';
import placementService from '../../services/placementService';
import { extractPagesFromFile } from '../../utils/pdfExtractor';
import { toLocalDateTimeInput } from '../../utils/format';
import Button from '../Button';
import Badge from '../Badge';

const SAMPLE_PLACEMENT_CIRCULAR =
  'Urgent: Infosys hiring CSE & ISE Sem 7 students for Systems Engineer, 9.5 LPA, min 7.5 CGPA, 0 active backlogs, location Bengaluru, apply before 28 Dec 2026.';

const SAMPLE_WORKSHOP_NOTICE =
  'Hands-on EdgeAI & Serverless Workshop organized by Developer Student Club. Venue: Innovation Auditorium, 120 seats available, register by 29 Dec 2026.';

export default function SmartQuickPostPanel({ user, departments = [], onPublished }) {
  const role = user?.role || 'student';
  const isClubLead = role === 'club_lead';
  const canPublishPlacement = role === 'placement_officer' || role === 'super_admin';
  const canPublishEvent = role === 'club_lead' || role === 'faculty' || role === 'super_admin';

  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parsedMeta, setParsedMeta] = useState(null);
  const [moduleType, setModuleType] = useState(
    role === 'placement_officer' ? 'placement' : isClubLead ? 'event' : 'announcement'
  );

  const [annForm, setAnnForm] = useState({
    title: '',
    body: '',
    channel: isClubLead ? 'club' : 'mandatory',
    category: 'academic',
    priority: 'normal',
    is_campus_wide: true,
    target_department_ids: [],
    target_semesters: [],
    is_pinned: false,
  });

  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    category: 'tech',
    club_name: '',
    venue: '',
    start_time: '',
    end_time: '',
    registration_deadline: '',
    capacity: '100',
  });

  const [placeForm, setPlaceForm] = useState({
    company_name: '',
    role_title: '',
    job_type: 'full_time',
    package_lpa: '',
    stipend_monthly: '',
    location: '',
    description: '',
    eligible_department_ids: [],
    eligible_semesters: [],
    min_cgpa: '7.0',
    max_backlogs: '0',
    application_deadline: '',
  });

  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [publishedResult, setPublishedResult] = useState(null);

  const handleFileDrop = async (file) => {
    if (!file) return;
    setError('');
    try {
      const res = await extractPagesFromFile(file);
      const joined = (res.pages || []).map((p) => p.text).join('\n\n');
      if (!joined) {
        setError('No readable text extracted from file.');
      } else {
        setRawText(joined);
      }
    } catch (err) {
      setError(err?.message || 'Failed to read file');
    }
  };

  const handleParse = async (textOverride = null) => {
    const text = (textOverride !== null ? textOverride : rawText).trim();
    if (text.length < 20) {
      setError('Enter or load at least 20 characters of raw circular text first.');
      return;
    }

    setParsing(true);
    setError('');
    setPublishedResult(null);
    try {
      const data = await adminService.parseNotice({ rawText: text });
      setParsedMeta({
        detectedType: data.moduleType,
        confidence: data.confidence,
        mode: data.mode,
        warnings: data.warnings || [],
      });

      // Pick module type respecting role permissions cleanly
      let chosen = data.moduleType;
      if (chosen === 'placement' && !canPublishPlacement) {
        chosen = 'announcement';
      } else if (chosen === 'event' && !canPublishEvent) {
        chosen = 'announcement';
      }
      setModuleType(chosen);

      const a = data.announcement || {};
      setAnnForm({
        title: a.title || '',
        body: a.body || text,
        channel: isClubLead ? 'club' : a.channel || 'mandatory',
        category: a.category || 'academic',
        priority: isClubLead ? 'normal' : a.priority || 'normal',
        is_campus_wide: Boolean(a.isCampusWide),
        target_department_ids: a.targetDepartmentIds || [],
        target_semesters: a.targetSemesters || [],
        is_pinned: Boolean(a.isPinned),
      });

      const ev = data.event || {};
      setEventForm({
        title: ev.title || '',
        description: ev.description || text,
        category: ev.category || 'tech',
        club_name: ev.clubName || '',
        venue: ev.venue || '',
        start_time: toLocalDateTimeInput(ev.startTime),
        end_time: toLocalDateTimeInput(ev.endTime),
        registration_deadline: toLocalDateTimeInput(ev.registrationDeadline),
        capacity: String(ev.capacity ?? 100),
      });

      const pl = data.placement || {};
      setPlaceForm({
        company_name: pl.companyName || '',
        role_title: pl.roleTitle || '',
        job_type: pl.jobType || 'full_time',
        package_lpa: pl.packageLpa || '',
        stipend_monthly: pl.stipendMonthly || '',
        location: pl.location || '',
        description: pl.description || text,
        eligible_department_ids: pl.eligibleDepartmentIds || [],
        eligible_semesters: pl.eligibleSemesters || [],
        min_cgpa: String(pl.minCgpa ?? 0),
        max_backlogs: String(pl.maxBacklogs ?? 0),
        application_deadline: toLocalDateTimeInput(pl.applicationDeadline),
      });
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to parse raw notice');
    } finally {
      setParsing(false);
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setPublishing(true);
    setError('');
    setPublishedResult(null);

    try {
      if (moduleType === 'announcement') {
        const res = await announcementService.create({
          ...annForm,
          channel: isClubLead ? 'club' : annForm.channel,
          priority: isClubLead ? 'normal' : annForm.priority,
          target_department_ids: annForm.is_campus_wide ? [] : annForm.target_department_ids,
          target_semesters: annForm.is_campus_wide ? [] : annForm.target_semesters,
        });
        setPublishedResult({
          label: res?.announcement?.title || annForm.title,
          to: '/announcements',
          moduleLabel: 'Announcements',
        });
      } else if (moduleType === 'event') {
        const res = await eventService.create({
          title: eventForm.title,
          description: eventForm.description,
          category: eventForm.category,
          club_name: eventForm.club_name,
          venue: eventForm.venue,
          start_time: new Date(eventForm.start_time).toISOString(),
          end_time: new Date(eventForm.end_time).toISOString(),
          registration_deadline: eventForm.registration_deadline
            ? new Date(eventForm.registration_deadline).toISOString()
            : null,
          capacity: eventForm.capacity ? Number(eventForm.capacity) : null,
          status: 'published',
        });
        setPublishedResult({
          label: res?.title || eventForm.title,
          to: '/events',
          moduleLabel: 'Events',
        });
      } else if (moduleType === 'placement') {
        const res = await placementService.createDrive({
          company_name: placeForm.company_name,
          role_title: placeForm.role_title,
          job_type: placeForm.job_type,
          package_lpa: placeForm.package_lpa,
          stipend_monthly: placeForm.stipend_monthly,
          location: placeForm.location,
          description: placeForm.description,
          eligible_department_ids: placeForm.eligible_department_ids,
          eligible_semesters: placeForm.eligible_semesters,
          min_cgpa: Number(placeForm.min_cgpa || 0),
          max_backlogs: Number(placeForm.max_backlogs || 0),
          application_deadline: new Date(placeForm.application_deadline).toISOString(),
          status: 'open',
        });
        setPublishedResult({
          label: `${res?.company_name || placeForm.company_name} — ${res?.role_title || placeForm.role_title}`,
          to: '/placements',
          moduleLabel: 'Placements',
        });
      }

      onPublished?.();
    } catch (err) {
      const errData = err?.response?.data?.error;
      const detailMsg =
        errData?.details && typeof errData.details === 'object'
          ? Object.values(errData.details).join(', ')
          : '';
      setError(detailMsg || errData?.message || 'Failed to publish draft');
    } finally {
      setPublishing(false);
    }
  };

  const toggleDept = (setter, field, id) => {
    setter((prev) => {
      const list = prev[field] || [];
      return {
        ...prev,
        [field]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
      };
    });
  };

  const toggleSem = (setter, field, sem) => {
    setter((prev) => {
      const list = prev[field] || [];
      return {
        ...prev,
        [field]: list.includes(sem)
          ? list.filter((x) => x !== sem)
          : [...list, sem].sort((a, b) => a - b),
      };
    });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left — Input & Parser Trigger */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Raw Circular Input</h3>
            <p className="text-xs text-slate-500">
              Drop a PDF/TXT circular or paste WhatsApp/email text to auto-extract fields.
            </p>
          </div>
          <Sparkles className="h-5 w-5 text-blue-600" />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setRawText(SAMPLE_PLACEMENT_CIRCULAR);
              handleParse(SAMPLE_PLACEMENT_CIRCULAR);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            Try Sample Placement
          </button>
          <button
            type="button"
            onClick={() => {
              setRawText(SAMPLE_WORKSHOP_NOTICE);
              handleParse(SAMPLE_WORKSHOP_NOTICE);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            Try Sample Workshop
          </button>
        </div>

        <label
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-center transition hover:border-blue-400 hover:bg-blue-50/30"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileDrop(e.dataTransfer.files?.[0]);
          }}
        >
          <input
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            onChange={(e) => handleFileDrop(e.target.files?.[0])}
            className="hidden"
          />
          <UploadCloud className="mb-1.5 h-6 w-6 text-blue-600" />
          <span className="text-xs font-semibold text-slate-700">
            Drop .pdf / .txt circular or click to load text
          </span>
        </label>

        <textarea
          rows={7}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Paste raw notice text (e.g., Urgent: Infosys hiring CSE & ISE Sem 7 students for Systems Engineer, 9.5 LPA, min 7.5 CGPA, 0 active backlogs, apply before 28 Dec 2026)..."
          className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
        />

        <Button
          onClick={() => handleParse()}
          disabled={parsing || rawText.trim().length < 20}
          className="w-full"
        >
          <Wand2 className="h-4 w-4" />
          {parsing ? 'Parsing Circular...' : 'Parse Notice into Draft'}
        </Button>

        {parsedMeta && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">
                Detected:{' '}
                <strong className="capitalize text-blue-700">{parsedMeta.detectedType}</strong> (
                {Math.round((parsedMeta.confidence || 0.7) * 100)}%)
              </span>
              <Badge variant={parsedMeta.mode === 'gemini' ? 'accent' : 'normal'}>
                {parsedMeta.mode === 'gemini' ? 'Gemini AI' : 'Local Parser'}
              </Badge>
            </div>
            {parsedMeta.warnings?.length > 0 && (
              <ul className="space-y-1 text-amber-800">
                {parsedMeta.warnings.map((w, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Right — Editable Human-Review Form */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Review &amp; Approve Draft</h3>
            <p className="text-xs text-slate-500">
              AI extraction never auto-publishes. Edit any field before publishing live.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setModuleType('announcement')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                moduleType === 'announcement'
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Announcement
            </button>
            {canPublishEvent && (
              <button
                type="button"
                onClick={() => setModuleType('event')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  moduleType === 'event'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Event
              </button>
            )}
            {canPublishPlacement && (
              <button
                type="button"
                onClick={() => setModuleType('placement')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  moduleType === 'placement'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Placement Drive
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {publishedResult && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              Published: {publishedResult.label}
            </span>
            <Link
              to={publishedResult.to}
              className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
            >
              View in {publishedResult.moduleLabel} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        <form onSubmit={handlePublish} className="space-y-4">
          {moduleType === 'announcement' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Title *</label>
                <input
                  type="text"
                  value={annForm.title}
                  onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    Channel {isClubLead && <Lock className="h-3 w-3 text-slate-400" />}
                  </label>
                  <select
                    disabled={isClubLead}
                    value={annForm.channel}
                    onChange={(e) => setAnnForm((f) => ({ ...f, channel: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="mandatory">Mandatory</option>
                    <option value="club">Clubs &amp; General</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                  <select
                    value={annForm.category}
                    onChange={(e) => setAnnForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="academic">Academic</option>
                    <option value="exam">Exam</option>
                    <option value="placement">Placement</option>
                    <option value="event">Event</option>
                    <option value="emergency">Emergency</option>
                    <option value="general">General</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Priority</label>
                  <select
                    disabled={isClubLead}
                    value={annForm.priority}
                    onChange={(e) => setAnnForm((f) => ({ ...f, priority: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Target Audience
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={annForm.is_campus_wide}
                      onChange={(e) =>
                        setAnnForm((f) => ({ ...f, is_campus_wide: e.target.checked }))
                      }
                    />
                    All Campus
                  </label>
                  {!annForm.is_campus_wide &&
                    departments.map((d) => (
                      <label key={d.id} className="inline-flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={annForm.target_department_ids.includes(d.id)}
                          onChange={() =>
                            toggleDept(setAnnForm, 'target_department_ids', d.id)
                          }
                        />
                        {d.code}
                      </label>
                    ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Body *</label>
                <textarea
                  rows={4}
                  value={annForm.body}
                  onChange={(e) => setAnnForm((f) => ({ ...f, body: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>
            </>
          )}

          {moduleType === 'event' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Event Title *
                  </label>
                  <input
                    type="text"
                    value={eventForm.title}
                    onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Venue *</label>
                  <input
                    type="text"
                    value={eventForm.venue}
                    onChange={(e) => setEventForm((f) => ({ ...f, venue: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                  <select
                    value={eventForm.category}
                    onChange={(e) => setEventForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="tech">Tech</option>
                    <option value="workshop">Workshop</option>
                    <option value="cultural">Cultural</option>
                    <option value="sports">Sports</option>
                    <option value="seminar">Seminar</option>
                    <option value="academic">Academic</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Seat Capacity
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={eventForm.capacity}
                    onChange={(e) => setEventForm((f) => ({ ...f, capacity: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Start Time *
                  </label>
                  <input
                    type="datetime-local"
                    value={eventForm.start_time}
                    onChange={(e) => setEventForm((f) => ({ ...f, start_time: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    End Time *
                  </label>
                  <input
                    type="datetime-local"
                    value={eventForm.end_time}
                    onChange={(e) => setEventForm((f) => ({ ...f, end_time: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description *
                </label>
                <textarea
                  rows={3}
                  value={eventForm.description}
                  onChange={(e) => setEventForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>
            </>
          )}

          {moduleType === 'placement' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    value={placeForm.company_name}
                    onChange={(e) =>
                      setPlaceForm((f) => ({ ...f, company_name: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Role Title *
                  </label>
                  <input
                    type="text"
                    value={placeForm.role_title}
                    onChange={(e) =>
                      setPlaceForm((f) => ({ ...f, role_title: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Package (LPA)
                  </label>
                  <input
                    type="text"
                    value={placeForm.package_lpa}
                    onChange={(e) =>
                      setPlaceForm((f) => ({ ...f, package_lpa: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Location
                  </label>
                  <input
                    type="text"
                    value={placeForm.location}
                    onChange={(e) => setPlaceForm((f) => ({ ...f, location: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Min CGPA *
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={placeForm.min_cgpa}
                    onChange={(e) => setPlaceForm((f) => ({ ...f, min_cgpa: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Max Backlogs *
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={placeForm.max_backlogs}
                    onChange={(e) =>
                      setPlaceForm((f) => ({ ...f, max_backlogs: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Application Deadline *
                  </label>
                  <input
                    type="datetime-local"
                    value={placeForm.application_deadline}
                    onChange={(e) =>
                      setPlaceForm((f) => ({ ...f, application_deadline: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Eligible Branches
                </label>
                <div className="flex flex-wrap gap-2">
                  {departments.map((d) => (
                    <label key={d.id} className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={placeForm.eligible_department_ids.includes(d.id)}
                        onChange={() =>
                          toggleDept(setPlaceForm, 'eligible_department_ids', d.id)
                        }
                      />
                      {d.code}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Eligible Semesters
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => toggleSem(setPlaceForm, 'eligible_semesters', sem)}
                      className={`rounded-lg border px-2 py-1 text-xs font-semibold ${
                        placeForm.eligible_semesters.includes(sem)
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      Sem {sem}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={placeForm.description}
                  onChange={(e) =>
                    setPlaceForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={publishing}>
              <CheckCircle2 className="h-4 w-4" />
              {publishing ? 'Publishing...' : 'Approve & Publish'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
