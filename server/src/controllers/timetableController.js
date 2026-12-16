import { created, ok } from '../utils/response.js';
import {
  validateCalendarEventPayload,
  validateSlotChangePayload,
  validateSlotPayload,
} from '../validators/timetableValidator.js';
import * as timetableService from '../services/timetableService.js';
import { logAudit } from '../services/auditService.js';

export async function getWeeklyTimetable(c) {
  const user = c.get('user');
  const query = c.req.query();

  const data = await timetableService.getWeeklyTimetable(c.env, user, {
    departmentId: query.departmentId || query.department_id || '',
    semester: query.semester || '',
    section: query.section || '',
    electiveGroup: query.electiveGroup || query.elective_group || '',
    myClassesOnly: query.myClassesOnly || query.my_classes_only || false,
  });

  return ok(c, data);
}

export async function listRecentChanges(c) {
  const user = c.get('user');
  const query = c.req.query();
  const changes = await timetableService.listRecentChanges(c.env, user, {
    departmentId: query.departmentId || query.department_id || '',
    semester: query.semester || '',
    section: query.section || '',
    limit: query.limit || 25,
  });

  return ok(c, { changes });
}

export async function exportIcs(c) {
  const user = c.get('user');
  const query = c.req.query();
  const { filename, ics } = await timetableService.exportUserIcs(c.env, user, {
    departmentId: query.departmentId || query.department_id || '',
    semester: query.semester || '',
    section: query.section || '',
    electiveGroup: query.electiveGroup || query.elective_group || '',
    myClassesOnly: query.myClassesOnly || query.my_classes_only || false,
  });

  return new Response(ics, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function createSlot(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateSlotPayload(body, { partial: false });

  const slot = await timetableService.createSlot(c.env, user, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'TIMETABLE_SLOT_CREATE',
    targetType: 'timetable_slot',
    targetId: slot.id,
    details: `${slot.subject_code} ${slot.subject_name}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { slot }, 'Timetable slot added successfully');
}

export async function updateSlot(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const input = validateSlotPayload(body, { partial: true });

  const slot = await timetableService.updateSlot(c.env, user, id, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'TIMETABLE_SLOT_UPDATE',
    targetType: 'timetable_slot',
    targetId: id,
    details: `${slot.subject_code} ${slot.subject_name}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { slot }, 'Timetable slot updated successfully');
}

export async function applySlotChange(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const input = validateSlotChangePayload(body);

  const result = await timetableService.applySlotChange(c.env, user, id, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'TIMETABLE_SLOT_CHANGE',
    targetType: 'timetable_slot',
    targetId: id,
    details: result.diff.summary,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, result, 'Timetable update published and students notified');
}

export async function restoreSlot(c) {
  const user = c.get('user');
  const id = c.req.param('id');

  const result = await timetableService.restoreSlot(c.env, user, id);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'TIMETABLE_SLOT_RESTORE',
    targetType: 'timetable_slot',
    targetId: id,
    details: result.summary,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, result, 'Class slot restored to regular schedule');
}

export async function deleteSlot(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const deleted = await timetableService.deleteSlot(c.env, id);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'TIMETABLE_SLOT_DELETE',
    targetType: 'timetable_slot',
    targetId: id,
    details: `${deleted.subject_code} ${deleted.subject_name}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { deleted: true }, 'Timetable slot deleted');
}

export async function listCalendarEvents(c) {
  const user = c.get('user');
  const query = c.req.query();
  const events = await timetableService.listCalendarEvents(c.env, user, {
    eventType: query.eventType || query.event_type || 'all',
    departmentId: query.departmentId || query.department_id || '',
    semester: query.semester || '',
  });

  return ok(c, { events });
}

export async function createCalendarEvent(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateCalendarEventPayload(body);

  const event = await timetableService.createCalendarEvent(c.env, user, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'CALENDAR_EVENT_CREATE',
    targetType: 'academic_calendar_event',
    targetId: event.id,
    details: event.title,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { event }, 'Academic calendar event added');
}

export async function deleteCalendarEvent(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const deleted = await timetableService.deleteCalendarEvent(c.env, id);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'CALENDAR_EVENT_DELETE',
    targetType: 'academic_calendar_event',
    targetId: id,
    details: deleted.title,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { deleted: true }, 'Calendar event deleted');
}
