import { CalendarDays, CheckCircle2, Clock, MapPin, QrCode, Users } from 'lucide-react';
import Badge from '../Badge';
import Button from '../Button';
import { formatDateTime } from '../../utils/format';

export default function EventCard({
  event,
  onRegister,
  onCancel,
  onViewPass,
  busy = false,
}) {
  const reg = event.myRegistration;
  const regStatus = reg?.status;
  const isRegistered = regStatus === 'registered';
  const isAttended = regStatus === 'attended';
  const isWaitlisted = regStatus === 'waitlisted';

  const registeredCount = event.registeredCount ?? event.registered_count ?? 0;
  const capacity = event.capacity ?? event.max_capacity;
  const isFull = Boolean(capacity && registeredCount >= capacity);
  const progressPct = capacity
    ? Math.min(100, Math.round((registeredCount / capacity) * 100))
    : 0;

  const isClosed =
    event.status === 'cancelled' ||
    event.status === 'completed' ||
    (event.registration_deadline && new Date(event.registration_deadline) < new Date());

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={event.status === 'cancelled' ? 'cancelled' : 'primary'}>
            {event.category}
          </Badge>
          {event.club_name && <Badge variant="accent">{event.club_name}</Badge>}
          {event.department_code && <Badge>{event.department_code}</Badge>}
          {isFull && event.status !== 'cancelled' && (
            <Badge variant="high">Waitlist Open</Badge>
          )}
          {event.status === 'cancelled' && <Badge variant="cancelled">Cancelled</Badge>}
        </div>

        <h3 className="mt-3 font-display text-lg font-bold text-slate-900">{event.title}</h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{event.description}</p>

        <div className="mt-4 space-y-1.5 text-xs text-slate-600">
          <p className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
            {formatDateTime(event.start_time)}
          </p>
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-emerald-600" />
            {event.venue || event.location}
          </p>
          <p className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-blue-600" />
            <span>
              <strong>{registeredCount}</strong>
              {capacity ? ` / ${capacity} seats filled` : ' registered (unlimited)'}
              {(event.waitlistCount ?? 0) > 0 && (
                <span className="ml-1.5 text-amber-700">
                  &bull; {event.waitlistCount} waitlisted
                </span>
              )}
            </span>
          </p>
        </div>

        {capacity && (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${
                  isFull ? 'bg-amber-500' : 'bg-blue-600'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
        {isAttended ? (
          <div className="flex w-full items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Checked In
            </span>
            <Button variant="secondary" size="sm" onClick={() => onViewPass(event, reg)}>
              <QrCode className="h-3.5 w-3.5" />
              View Pass
            </Button>
          </div>
        ) : isRegistered ? (
          <>
            <Button variant="secondary" size="sm" onClick={() => onCancel(event.id)} disabled={busy}>
              Cancel Seat
            </Button>
            <Button variant="primary" size="sm" onClick={() => onViewPass(event, reg)}>
              <QrCode className="h-3.5 w-3.5" />
              View QR Pass
            </Button>
          </>
        ) : isWaitlisted ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
              <Clock className="h-4 w-4" />
              Waitlisted (#{reg.waitlistPosition ?? 1})
            </span>
            <Button variant="secondary" size="sm" onClick={() => onCancel(event.id)} disabled={busy}>
              Leave Waitlist
            </Button>
          </>
        ) : (
          <Button
            variant={isFull ? 'secondary' : 'primary'}
            size="sm"
            className="ml-auto"
            disabled={busy || isClosed}
            onClick={() => onRegister(event.id)}
          >
            {event.status === 'cancelled'
              ? 'Cancelled'
              : isClosed
              ? 'Registration Closed'
              : isFull
              ? 'Join Waitlist'
              : 'Register Now'}
          </Button>
        )}
      </div>
    </article>
  );
}
