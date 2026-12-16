import { created, ok, parsePagination } from '../utils/response.js';
import { validateCheckInPayload, validateEventPayload } from '../validators/eventValidator.js';
import * as eventService from '../services/eventService.js';
import { logAudit } from '../services/auditService.js';

export async function listEvents(c) {
  const user = c.get('user');
  const query = c.req.query();
  const { page, limit } = parsePagination(query);

  const result = await eventService.listEvents(c.env, user, {
    category: query.category || '',
    status: query.status || 'all',
    search: query.search || '',
    organizerOnly: query.organizerOnly || query.organizer_only || false,
    departmentId: query.departmentId || query.department_id || '',
    page,
    limit,
  });

  return ok(c, { events: result.events }, null, result.meta);
}

export async function listMyRegistrations(c) {
  const user = c.get('user');
  const registrations = await eventService.listMyRegistrations(c.env, user.id);
  return ok(c, { registrations });
}

export async function getEvent(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const event = await eventService.getEventById(c.env, user, id);
  return ok(c, { event });
}

export async function createEvent(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateEventPayload(body, { partial: false });

  const event = await eventService.createEvent(c.env, user, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'EVENT_CREATE',
    targetType: 'event',
    targetId: event.id,
    details: event.title,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { event }, 'Event created successfully');
}

export async function updateEvent(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const input = validateEventPayload(body, { partial: true });

  const event = await eventService.updateEvent(c.env, user, id, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'EVENT_UPDATE',
    targetType: 'event',
    targetId: id,
    details: event.title,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { event }, 'Event updated successfully');
}

export async function deleteEvent(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const deletedItem = await eventService.deleteEvent(c.env, user, id);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'EVENT_DELETE',
    targetType: 'event',
    targetId: id,
    details: deletedItem.title,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { deleted: true }, 'Event deleted successfully');
}

export async function registerForEvent(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 300) : '';

  const result = await eventService.registerForEvent(c.env, user, id, notes);
  const message =
    result.status === 'registered'
      ? 'Registration confirmed! Your QR pass is ready.'
      : `Event is full. Added to waitlist (#${result.registration.waitlistPosition}).`;

  return created(c, result, message);
}

export async function cancelEventRegistration(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const result = await eventService.cancelRegistration(c.env, user, id);
  return ok(c, result, 'Event registration cancelled');
}

export async function listAttendees(c) {
  const id = c.req.param('id');
  const data = await eventService.listEventAttendees(c.env.DB, id);
  return ok(c, {
    ...data,
    eventTitle: data.event.title,
    registrations: data.attendees,
  });
}

export async function exportAttendeesCsv(c) {
  const id = c.req.param('id');
  const { filename, csv } = await eventService.exportAttendeesCsv(c.env.DB, id);
  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function checkInAttendee(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const input = validateCheckInPayload(body);

  const result = await eventService.checkInAttendee(c.env, user, id, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'EVENT_CHECKIN',
    targetType: 'event_registration',
    targetId: result.attendee.id,
    details: `Checked in ${result.attendee.email} (${result.attendee.pass_code})`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, result, `${result.attendee.full_name} checked in!`);
}
