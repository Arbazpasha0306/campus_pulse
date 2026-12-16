import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  Download,
  Edit3,
  Lock,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Ticket,
  Trash2,
} from 'lucide-react';
import { departmentService } from '../services/departmentService';
import { eventService } from '../services/eventService';
import { useAuth } from '../hooks/useAuth';
import { useEvents } from '../hooks/useEvents';
import { useToast } from '../context/ToastContext';
import EventCard from '../components/events/EventCard';
import EventFormModal from '../components/events/EventFormModal';
import QrPassModal from '../components/events/QrPassModal';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Card } from '../components/Card';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/PageHeader';
import { formatDateTime, getErrorMessage } from '../utils/format';

const CATEGORY_CHIPS = [
  { id: '', label: 'All' },
  { id: 'tech', label: 'Tech' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'sports', label: 'Sports' },
  { id: 'seminar', label: 'Seminar' },
];

export default function EventsPage() {
  const { user, isAuthenticated, hasRole } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'passes' ? 'passes' : 'discover';
  const canOrganize = hasRole(['club_lead', 'faculty', 'super_admin']);

  const {
    tab,
    setTab,
    category,
    setCategory,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    events,
    myRegistrations,
    loading,
    registerForEvent,
    cancelRegistration,
    createEvent,
    updateEvent,
    deleteEvent,
  } = useEvents(initialTab);

  const [departments, setDepartments] = useState([]);
  const [busyEventId, setBusyEventId] = useState(null);
  const [passModal, setPassModal] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  useEffect(() => {
    departmentService
      .listDepartments()
      .then(setDepartments)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'passes') setTab('passes');
  }, [searchParams, setTab]);

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Campus Events & QR Passes"
          subtitle="Sign in to RSVP for workshops, join waitlists, and access your signed QR passes."
        />
        <EmptyState
          icon={Lock}
          title="Sign in to register for events"
          description="Your confirmed passes, waitlist positions, and instant check-in QR codes are linked to your CampusPulse account."
          action={
            <Link to="/login">
              <Button variant="primary" size="sm">
                Sign In to CampusPulse
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    if (nextTab === 'passes') {
      setSearchParams({ tab: 'passes' }, { replace: true });
    } else if (searchParams.has('tab')) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleRegister = async (eventId) => {
    setBusyEventId(eventId);
    try {
      await registerForEvent(eventId);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not complete registration'));
    } finally {
      setBusyEventId(null);
    }
  };

  const handleCancel = async (eventId) => {
    setBusyEventId(eventId);
    try {
      await cancelRegistration(eventId);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not cancel registration'));
    } finally {
      setBusyEventId(null);
    }
  };

  const handleSaveEvent = async (payload) => {
    try {
      if (editingItem) {
        await updateEvent(editingItem.id, payload);
      } else {
        await createEvent(payload);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save event'));
      throw err;
    }
  };

  const handleDeleteEvent = async (eventId) => {
    if (!window.confirm('Delete this event permanently?')) return;
    try {
      await deleteEvent(eventId);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete event'));
    }
  };

  const handleExportCsv = async (evt) => {
    try {
      await eventService.exportCsv(evt.id);
      toast.success('Attendees CSV downloaded');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export CSV'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Events & Passes"
        subtitle="Discover workshops, hackathons, and cultural nights with real-time waitlists and QR check-in."
        actions={
          canOrganize && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingItem(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Event
            </Button>
          )
        }
      />

      {/* Primary Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => handleTabChange('discover')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'discover'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Discover Events
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('passes')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'passes'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Ticket className="h-4 w-4" />
          <span>My Passes &amp; Waitlist</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              tab === 'passes' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'
            }`}
          >
            {myRegistrations.length}
          </span>
        </button>

        {canOrganize && (
          <button
            type="button"
            onClick={() => handleTabChange('manage')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'manage'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Manage Events
          </button>
        )}
      </div>

      {/* Discover Tab */}
      {tab === 'discover' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_CHIPS.map((chip) => (
                <button
                  key={chip.id || 'all'}
                  type="button"
                  onClick={() => setCategory(chip.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    category === chip.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search events, clubs, venues..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter event timeframe"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
                <option value="all">All</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading campus events..." />
          ) : events.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No events match your filters"
              description="Try clearing category or search filters to browse all campus events."
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {events.map((evt) => (
                <EventCard
                  key={evt.id}
                  event={evt}
                  busy={busyEventId === evt.id}
                  onRegister={handleRegister}
                  onCancel={handleCancel}
                  onViewPass={(eventObj, regObj) =>
                    setPassModal({ event: eventObj, registration: regObj })
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* My Passes & Waitlist Tab */}
      {tab === 'passes' && (
        <div className="space-y-4">
          {loading ? (
            <LoadingSpinner label="Loading your passes..." />
          ) : myRegistrations.length === 0 ? (
            <EmptyState
              icon={Ticket}
              title="No active event passes yet"
              description="Register for an upcoming workshop or hackathon to generate your signed QR entry pass."
              action={
                <Button variant="primary" size="sm" onClick={() => handleTabChange('discover')}>
                  Browse Events
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {myRegistrations.map((reg) => {
                const isWaitlisted = reg.status === 'waitlisted';
                const isAttended = reg.status === 'attended';
                return (
                  <Card key={reg.id} className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            isAttended ? 'published' : isWaitlisted ? 'high' : 'primary'
                          }
                        >
                          {isWaitlisted
                            ? `Waitlisted (#${reg.waitlistPosition ?? 1})`
                            : isAttended
                            ? 'Checked In'
                            : 'Confirmed Pass'}
                        </Badge>
                        {reg.passCode && (
                          <span className="font-mono text-xs font-bold text-slate-700">
                            {reg.passCode}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 font-display text-base font-bold text-slate-900">
                        {reg.event.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDateTime(reg.event.start_time)} &bull; {reg.event.venue}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      {!isAttended ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyEventId === reg.eventId}
                          onClick={() => handleCancel(reg.eventId)}
                        >
                          {isWaitlisted ? 'Leave Waitlist' : 'Cancel Seat'}
                        </Button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700">
                          Attended
                        </span>
                      )}

                      {!isWaitlisted && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            setPassModal({
                              event: reg.event,
                              registration: reg,
                            })
                          }
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          Open QR Pass
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Manage Events Tab (Staff / Organizers) */}
      {tab === 'manage' && canOrganize && (
        <div className="space-y-4">
          {loading ? (
            <LoadingSpinner label="Loading managed events..." />
          ) : events.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="You haven't created any events yet"
              description="Publish an event with seat capacity and automatic waitlists."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setEditingItem(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Create Event
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Date &amp; Venue</th>
                    <th className="px-4 py-3">Attendance</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((evt) => (
                    <tr key={evt.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{evt.title}</p>
                        <p className="text-xs text-slate-500">{evt.club_name || evt.category}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <p>{formatDateTime(evt.start_time)}</p>
                        <p className="text-slate-400">{evt.venue}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-800">
                          {evt.registeredCount}
                          {evt.capacity ? ` / ${evt.capacity}` : ''} registered
                        </p>
                        <p className="text-slate-500">
                          {evt.attended_count ?? 0} checked in &bull; {evt.waitlistCount ?? 0} waitlisted
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={evt.status === 'cancelled' ? 'cancelled' : 'published'}>
                          {evt.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <Link to={`/events/${evt.id}/checkin`}>
                            <Button variant="primary" size="sm">
                              <ScanLine className="h-3.5 w-3.5" />
                              QR Check-In
                            </Button>
                          </Link>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleExportCsv(evt)}
                            title="Export attendees CSV"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingItem(evt);
                              setFormOpen(true);
                            }}
                            title="Edit event"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleDeleteEvent(evt.id)}
                            title="Delete event"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* QR Pass Modal */}
      <QrPassModal
        isOpen={Boolean(passModal)}
        onClose={() => setPassModal(null)}
        event={passModal?.event}
        registration={passModal?.registration}
        user={user}
      />

      {/* Event Create / Edit Modal */}
      <EventFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveEvent}
        editingItem={editingItem}
        departments={departments}
      />
    </div>
  );
}
