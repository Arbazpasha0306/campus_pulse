import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  History,
  Plus,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTimetable } from '../hooks/useTimetable';
import timetableService from '../services/timetableService';
import PageHeader from '../components/PageHeader';
import Button from '../components/Button';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import TimetableGrid from '../components/timetable/TimetableGrid';
import AcademicCalendarView from '../components/timetable/AcademicCalendarView';
import TimetableChangeLog from '../components/timetable/TimetableChangeLog';
import SlotChangeModal from '../components/timetable/SlotChangeModal';
import SlotFormModal from '../components/timetable/SlotFormModal';
import CalendarEventModal from '../components/timetable/CalendarEventModal';

export default function TimetablePage() {
  const { user, isAuthenticated, hasRole } = useAuth();
  const isStaff = hasRole('faculty', 'super_admin');
  const isStudent = user?.role === 'student';

  const {
    slots,
    electiveGroups,
    cohort,
    calendarEvents,
    changes,
    departments,
    departmentId,
    setDepartmentId,
    semester,
    setSemester,
    section,
    setSection,
    electiveGroup,
    setElectiveGroup,
    myClassesOnly,
    setMyClassesOnly,
    calendarType,
    setCalendarType,
    loading,
    error,
    refresh,
  } = useTimetable();

  const [activeTab, setActiveTab] = useState('schedule');
  const [exporting, setExporting] = useState(false);
  const [banner, setBanner] = useState('');

  const [changeTarget, setChangeTarget] = useState(null);
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);

  const handleExportIcs = async () => {
    setExporting(true);
    try {
      const params = isStaff
        ? {
            departmentId: departmentId || undefined,
            semester: semester || undefined,
            section: section || undefined,
            electiveGroup: electiveGroup || undefined,
            myClassesOnly: myClassesOnly ? 'true' : undefined,
          }
        : {
            electiveGroup: electiveGroup || undefined,
          };
      const filename = await timetableService.exportIcs(params);
      setBanner(`Downloaded ${filename} for Google / Apple / Outlook Calendar.`);
    } catch (err) {
      setBanner(err?.response?.data?.error?.message || 'Failed to export .ics calendar');
    } finally {
      setExporting(false);
    }
  };

  const handleApplyChange = async (slotId, payload) => {
    const res = await timetableService.applySlotChange(slotId, payload);
    setBanner(`Published: ${res.diff.summary}`);
    await refresh();
  };

  const handleRestoreSlot = async (slot) => {
    try {
      const res = await timetableService.restoreSlot(slot.id);
      setBanner(res.summary);
      await refresh();
    } catch (err) {
      setBanner(err?.response?.data?.error?.message || 'Failed to restore slot');
    }
  };

  const handleSaveSlot = async (payload) => {
    if (editingSlot) {
      await timetableService.updateSlot(editingSlot.id, payload);
      setBanner(`Updated ${payload.subject_code} ${payload.subject_name}.`);
    } else {
      await timetableService.createSlot(payload);
      setBanner(`Added ${payload.subject_code} ${payload.subject_name} to weekly schedule.`);
    }
    setEditingSlot(null);
    await refresh();
  };

  const handleDeleteSlot = async (slot) => {
    if (!window.confirm(`Delete "${slot.subject_code} ${slot.subject_name}"?`)) return;
    try {
      await timetableService.deleteSlot(slot.id);
      setBanner(`Deleted ${slot.subject_code}.`);
      await refresh();
    } catch (err) {
      setBanner(err?.response?.data?.error?.message || 'Failed to delete slot');
    }
  };

  const handleCreateCalendarEvent = async (payload) => {
    const ev = await timetableService.createCalendarEvent(payload);
    setBanner(`Added "${ev.title}" to Academic Calendar.`);
    await refresh();
  };

  const handleDeleteCalendarEvent = async (ev) => {
    if (!window.confirm(`Delete calendar event "${ev.title}"?`)) return;
    try {
      await timetableService.deleteCalendarEvent(ev.id);
      setBanner(`Removed "${ev.title}" from Academic Calendar.`);
      await refresh();
    } catch (err) {
      setBanner(err?.response?.data?.error?.message || 'Failed to delete event');
    }
  };

  const cohortBadgeLabel =
    isStudent && cohort?.departmentCode
      ? `${cohort.departmentCode} • Sem ${cohort.semester || '—'} • Sec ${cohort.section || 'A'}`
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable & Academic Calendar"
        subtitle="Weekly Monday–Saturday class schedule, live room/time changes, exam dates, and .ics calendar sync."
        badge={cohortBadgeLabel ? <Badge variant="primary">{cohortBadgeLabel}</Badge> : null}
        actions={
          isAuthenticated && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportIcs}
                disabled={exporting}
              >
                <Download className="h-4 w-4" />
                {exporting ? 'Exporting...' : 'Export .ics'}
              </Button>
              {isStaff && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setCalendarModalOpen(true)}
                  >
                    <CalendarPlus className="h-4 w-4" />
                    Add Calendar Event
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingSlot(null);
                      setSlotModalOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add Class
                  </Button>
                </>
              )}
            </>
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

      {!isAuthenticated ? (
        <EmptyState
          icon={Calendar}
          title="Sign in to view your timetable"
          description="Log in with your CampusPulse account to access your cohort schedule, live updates, and .ics export."
          action={
            <Link to="/login">
              <Button>Sign In</Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Staff Cohort Filter Bar & Elective Chips */}
          {(isStaff || electiveGroups.length > 0) && (
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
              {isStaff ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    disabled={myClassesOnly}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">All Branches</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    disabled={myClassesOnly}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">All Semesters</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Sem {s}
                      </option>
                    ))}
                  </select>

                  <select
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    disabled={myClassesOnly}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">All Sections</option>
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                    <option value="C">Section C</option>
                  </select>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={myClassesOnly}
                      onChange={(e) => setMyClassesOnly(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    My Classes Only
                  </label>
                </div>
              ) : (
                <div className="text-xs font-medium text-slate-500">
                  Filter optional elective tracks:
                </div>
              )}

              {electiveGroups.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setElectiveGroup('')}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      electiveGroup === ''
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    All Electives
                  </button>
                  {electiveGroups.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setElectiveGroup(grp)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        electiveGroup === grp
                          ? 'border-purple-600 bg-purple-50 text-purple-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Primary Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === 'schedule'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Clock className="h-4 w-4" />
              Weekly Schedule
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === 'calendar'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Calendar className="h-4 w-4" />
              Academic Calendar
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === 'calendar'
                    ? 'bg-blue-500 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {calendarEvents.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('changes')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === 'changes'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <History className="h-4 w-4" />
              Recent Changes
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === 'changes'
                    ? 'bg-blue-500 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {changes.length}
              </span>
            </button>
          </div>

          {error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
              {error}
            </div>
          ) : loading ? (
            <LoadingSkeleton cards={6} columns={3} />
          ) : activeTab === 'schedule' ? (
            <TimetableGrid
              slots={slots}
              isStaff={isStaff}
              onOpenChange={(slot) => setChangeTarget(slot)}
              onRestore={handleRestoreSlot}
              onEdit={(slot) => {
                setEditingSlot(slot);
                setSlotModalOpen(true);
              }}
              onDelete={handleDeleteSlot}
            />
          ) : activeTab === 'calendar' ? (
            <AcademicCalendarView
              events={calendarEvents}
              calendarType={calendarType}
              onFilterChange={setCalendarType}
              isStaff={isStaff}
              onDeleteEvent={handleDeleteCalendarEvent}
            />
          ) : (
            <TimetableChangeLog changes={changes} />
          )}
        </>
      )}

      {/* Staff Modals */}
      <SlotChangeModal
        isOpen={Boolean(changeTarget)}
        onClose={() => setChangeTarget(null)}
        slot={changeTarget}
        onSubmit={handleApplyChange}
      />

      <SlotFormModal
        isOpen={slotModalOpen}
        onClose={() => {
          setSlotModalOpen(false);
          setEditingSlot(null);
        }}
        departments={departments}
        defaultCohort={{
          departmentId: departmentId || cohort?.departmentId || '',
          semester: semester || cohort?.semester || 6,
          section: section || cohort?.section || 'B',
        }}
        initialSlot={editingSlot}
        onSubmit={handleSaveSlot}
      />

      <CalendarEventModal
        isOpen={calendarModalOpen}
        onClose={() => setCalendarModalOpen(false)}
        departments={departments}
        onSubmit={handleCreateCalendarEvent}
      />
    </div>
  );
}
