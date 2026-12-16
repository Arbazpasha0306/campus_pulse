import { ROLES } from '../config/constants.js';
import { generateId } from '../utils/crypto.js';
import { badRequest, notFound } from '../utils/errors.js';
import { computeSlotDiff } from '../utils/timetableDiff.js';
import { generateTimetableIcs } from '../utils/icsGenerator.js';
import { dispatchNotifications } from './notificationService.js';

function getDb(envOrDb) {
  if (envOrDb && typeof envOrDb.prepare === 'function') {
    return { db: envOrDb, env: {} };
  }
  return { db: envOrDb.DB, env: envOrDb };
}

function safeParseJsonObj(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  if (typeof value !== 'string' || !value.trim()) {
    return {};
  }
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function loadFreshUserCohort(db, userId) {
  return db
    .prepare(
      `SELECT u.id, u.full_name, u.role, u.department_id, u.semester, u.section,
              d.code AS department_code, d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ?`
    )
    .bind(userId)
    .first();
}

export async function getWeeklyTimetable(env, user, filters = {}) {
  const { db } = getDb(env);
  const freshUser = await loadFreshUserCohort(db, user.id);
  const isStudent = user.role === ROLES.STUDENT;

  let departmentId = filters.departmentId || '';
  let semester = filters.semester ? Number(filters.semester) : null;
  let section = filters.section ? String(filters.section).trim().toUpperCase() : '';
  const myClassesOnly =
    filters.myClassesOnly === true ||
    filters.myClassesOnly === 'true' ||
    filters.myClassesOnly === '1';
  const electiveGroup = filters.electiveGroup ? String(filters.electiveGroup).trim() : '';

  if (isStudent) {
    departmentId = freshUser?.department_id || '';
    semester = freshUser?.semester ? Number(freshUser.semester) : null;
    section = freshUser?.section ? String(freshUser.section).trim().toUpperCase() : '';
  }

  const conditions = [];
  const params = [];

  if (isStudent) {
    if (!departmentId || !semester) {
      return {
        slots: [],
        electiveGroups: [],
        cohort: {
          departmentId: departmentId || null,
          departmentCode: freshUser?.department_code || '',
          departmentName: freshUser?.department_name || '',
          semester: semester || null,
          section: section || 'A',
        },
      };
    }
    conditions.push('ts.department_id = ?');
    params.push(departmentId);
    conditions.push('ts.semester = ?');
    params.push(semester);
    if (section) {
      conditions.push("UPPER(TRIM(ts.section)) = ?");
      params.push(section);
    }
  } else if (myClassesOnly) {
    conditions.push('(ts.faculty_id = ? OR LOWER(TRIM(ts.faculty_name)) = LOWER(TRIM(?)))');
    params.push(user.id, freshUser?.full_name || user.full_name || '');
  } else {
    if (departmentId) {
      conditions.push('ts.department_id = ?');
      params.push(departmentId);
    }
    if (semester) {
      conditions.push('ts.semester = ?');
      params.push(semester);
    }
    if (section) {
      conditions.push('UPPER(TRIM(ts.section)) = ?');
      params.push(section);
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const { results: rawSlots } = await db
    .prepare(
      `SELECT ts.*, d.code AS department_code, d.name AS department_name
       FROM timetable_slots ts
       LEFT JOIN departments d ON ts.department_id = d.id
       ${whereClause}
       ORDER BY ts.day_of_week ASC, COALESCE(ts.override_start_time, ts.start_time) ASC`
    )
    .bind(...params)
    .all();

  const allSlots = rawSlots || [];
  const electiveGroups = [
    ...new Set(allSlots.map((s) => s.elective_group).filter(Boolean)),
  ].sort();

  const filteredSlots = electiveGroup
    ? allSlots.filter(
        (s) => !s.elective_group || s.elective_group === electiveGroup
      )
    : allSlots;

  let deptInfo = null;
  if (departmentId) {
    deptInfo = await db
      .prepare('SELECT id, code, name FROM departments WHERE id = ?')
      .bind(departmentId)
      .first();
  }

  return {
    slots: filteredSlots,
    electiveGroups,
    cohort: {
      departmentId: departmentId || null,
      departmentCode: deptInfo?.code || freshUser?.department_code || '',
      departmentName: deptInfo?.name || freshUser?.department_name || '',
      semester: semester || null,
      section: section || '',
    },
  };
}

export async function createSlot(env, staffUser, data) {
  const { db } = getDb(env);
  const dept = await db
    .prepare('SELECT id FROM departments WHERE id = ?')
    .bind(data.departmentId)
    .first();
  if (!dept) {
    throw badRequest('Selected department does not exist');
  }

  const id = generateId();
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO timetable_slots (
        id, department_id, semester, section, day_of_week, start_time, end_time,
        subject_code, subject_name, faculty_id, faculty_name, room, slot_type,
        elective_group, status, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)`
    )
    .bind(
      id,
      data.departmentId,
      data.semester,
      data.section || 'A',
      data.dayOfWeek,
      data.startTime,
      data.endTime,
      data.subjectCode,
      data.subjectName,
      data.facultyId || null,
      data.facultyName || staffUser.full_name || '',
      data.room,
      data.slotType || 'lecture',
      data.electiveGroup || null,
      staffUser.id,
      now,
      now
    )
    .run();

  return db
    .prepare(
      `SELECT ts.*, d.code AS department_code, d.name AS department_name
       FROM timetable_slots ts
       LEFT JOIN departments d ON ts.department_id = d.id
       WHERE ts.id = ?`
    )
    .bind(id)
    .first();
}

export async function updateSlot(env, staffUser, slotId, data) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT * FROM timetable_slots WHERE id = ?')
    .bind(slotId)
    .first();

  if (!existing) {
    throw notFound('Timetable slot not found');
  }

  const nextStart = data.startTime ?? existing.start_time;
  const nextEnd = data.endTime ?? existing.end_time;
  if (nextStart >= nextEnd) {
    throw badRequest('end_time must be after start_time');
  }

  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE timetable_slots
       SET department_id = ?, semester = ?, section = ?, day_of_week = ?,
           start_time = ?, end_time = ?, subject_code = ?, subject_name = ?,
           faculty_id = ?, faculty_name = ?, room = ?, slot_type = ?,
           elective_group = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      data.departmentId ?? existing.department_id,
      data.semester ?? existing.semester,
      data.section ?? existing.section,
      data.dayOfWeek ?? existing.day_of_week,
      nextStart,
      nextEnd,
      data.subjectCode ?? existing.subject_code,
      data.subjectName ?? existing.subject_name,
      data.facultyId !== undefined ? data.facultyId : existing.faculty_id,
      data.facultyName !== undefined ? data.facultyName : existing.faculty_name,
      data.room ?? existing.room,
      data.slotType ?? existing.slot_type,
      data.electiveGroup !== undefined ? data.electiveGroup : existing.elective_group,
      now,
      slotId
    )
    .run();

  return db
    .prepare(
      `SELECT ts.*, d.code AS department_code, d.name AS department_name
       FROM timetable_slots ts
       LEFT JOIN departments d ON ts.department_id = d.id
       WHERE ts.id = ?`
    )
    .bind(slotId)
    .first();
}

export async function deleteSlot(env, slotId) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT id, subject_code, subject_name FROM timetable_slots WHERE id = ?')
    .bind(slotId)
    .first();
  if (!existing) {
    throw notFound('Timetable slot not found');
  }
  await db.prepare('DELETE FROM timetable_slots WHERE id = ?').bind(slotId).run();
  return existing;
}

export async function applySlotChange(env, staffUser, slotId, payload) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT * FROM timetable_slots WHERE id = ?')
    .bind(slotId)
    .first();

  if (!existing) {
    throw notFound('Timetable slot not found');
  }

  const diff = computeSlotDiff(existing, payload);
  if (!diff.hasChanges) {
    throw badRequest('No changes detected for this class slot');
  }

  const now = new Date().toISOString();
  let nextStatus = existing.status;
  let nextOverrideRoom = existing.override_room;
  let nextOverrideStart = existing.override_start_time;
  let nextOverrideEnd = existing.override_end_time;

  if (payload.action === 'cancelled') {
    nextStatus = 'cancelled';
  } else if (payload.action === 'room_swap') {
    nextStatus = 'rescheduled';
    nextOverrideRoom = payload.override_room;
  } else if (payload.action === 'rescheduled') {
    nextStatus = 'rescheduled';
    if (payload.override_start_time && payload.override_end_time) {
      nextOverrideStart = payload.override_start_time;
      nextOverrideEnd = payload.override_end_time;
    }
    if (payload.override_room) {
      nextOverrideRoom = payload.override_room;
    }
  }

  const logId = generateId();
  await db.batch([
    db
      .prepare(
        `UPDATE timetable_slots
         SET status = ?, override_room = ?, override_start_time = ?,
             override_end_time = ?, override_date = ?, override_reason = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        nextStatus,
        nextOverrideRoom,
        nextOverrideStart,
        nextOverrideEnd,
        payload.effective_date || null,
        payload.reason,
        now,
        slotId
      ),
    db
      .prepare(
        `INSERT INTO timetable_change_logs (
          id, slot_id, changed_by, change_type, previous_values, new_values,
          summary, reason, effective_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        logId,
        slotId,
        staffUser.id,
        diff.changeType,
        JSON.stringify(diff.previousValues),
        JSON.stringify(diff.newValues),
        diff.summary,
        payload.reason,
        payload.effective_date || null,
        now
      ),
  ]);

  if (existing.department_id && existing.semester) {
    await dispatchNotifications(env, {
      type: 'timetable',
      channel: 'mandatory',
      priority: 'urgent',
      title: 'Timetable Update',
      body: payload.reason && !diff.summary.includes(payload.reason)
        ? `${diff.summary} (${payload.reason})`
        : diff.summary,
      linkUrl: '/timetable',
      actorId: staffUser.id,
      targetFilter: {
        roles: [ROLES.STUDENT],
        departmentIds: [existing.department_id],
        semesters: [Number(existing.semester)],
        section: existing.section || null,
        isCampusWide: false,
        strictCohort: true,
      },
      referenceType: 'timetable_slot',
      referenceId: slotId,
    });
  }

  const updatedSlot = await db
    .prepare(
      `SELECT ts.*, d.code AS department_code, d.name AS department_name
       FROM timetable_slots ts
       LEFT JOIN departments d ON ts.department_id = d.id
       WHERE ts.id = ?`
    )
    .bind(slotId)
    .first();

  return { slot: updatedSlot, diff, logId };
}

export async function restoreSlot(env, staffUser, slotId) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT * FROM timetable_slots WHERE id = ?')
    .bind(slotId)
    .first();

  if (!existing) {
    throw notFound('Timetable slot not found');
  }

  if (
    existing.status === 'scheduled' &&
    !existing.override_room &&
    !existing.override_start_time &&
    !existing.override_end_time
  ) {
    throw badRequest('This slot is already on its regular schedule');
  }

  const now = new Date().toISOString();
  const previousValues = {
    status: existing.status,
    room: existing.override_room || existing.room,
    start_time: existing.override_start_time || existing.start_time,
    end_time: existing.override_end_time || existing.end_time,
  };
  const newValues = {
    status: 'scheduled',
    room: existing.room,
    start_time: existing.start_time,
    end_time: existing.end_time,
  };
  const summary = `${existing.subject_code} ${existing.subject_name} restored to regular schedule (${existing.room}, ${existing.start_time}–${existing.end_time})`;
  const logId = generateId();

  await db.batch([
    db
      .prepare(
        `UPDATE timetable_slots
         SET status = 'scheduled', override_room = NULL, override_start_time = NULL,
             override_end_time = NULL, override_date = NULL, override_reason = NULL, updated_at = ?
         WHERE id = ?`
      )
      .bind(now, slotId),
    db
      .prepare(
        `INSERT INTO timetable_change_logs (
          id, slot_id, changed_by, change_type, previous_values, new_values,
          summary, reason, effective_date, created_at
        ) VALUES (?, ?, ?, 'restored', ?, ?, ?, 'Restored regular schedule', NULL, ?)`
      )
      .bind(
        logId,
        slotId,
        staffUser.id,
        JSON.stringify(previousValues),
        JSON.stringify(newValues),
        summary,
        now
      ),
  ]);

  if (existing.department_id && existing.semester) {
    await dispatchNotifications(env, {
      type: 'timetable',
      channel: 'mandatory',
      priority: 'urgent',
      title: 'Timetable Update',
      body: summary,
      linkUrl: '/timetable',
      actorId: staffUser.id,
      targetFilter: {
        roles: [ROLES.STUDENT],
        departmentIds: [existing.department_id],
        semesters: [Number(existing.semester)],
        section: existing.section || null,
        isCampusWide: false,
        strictCohort: true,
      },
      referenceType: 'timetable_slot',
      referenceId: slotId,
    });
  }

  const updatedSlot = await db
    .prepare(
      `SELECT ts.*, d.code AS department_code, d.name AS department_name
       FROM timetable_slots ts
       LEFT JOIN departments d ON ts.department_id = d.id
       WHERE ts.id = ?`
    )
    .bind(slotId)
    .first();

  return { slot: updatedSlot, summary };
}

export async function listRecentChanges(env, user, filters = {}) {
  const { db } = getDb(env);
  const isStudent = user.role === ROLES.STUDENT;
  const freshUser = isStudent ? await loadFreshUserCohort(db, user.id) : null;

  const conditions = [];
  const params = [];

  if (isStudent) {
    if (freshUser?.department_id && freshUser?.semester) {
      conditions.push('ts.department_id = ?');
      params.push(freshUser.department_id);
      conditions.push('ts.semester = ?');
      params.push(Number(freshUser.semester));
      if (freshUser.section) {
        conditions.push('UPPER(TRIM(ts.section)) = ?');
        params.push(freshUser.section.trim().toUpperCase());
      }
    }
  } else {
    if (filters.departmentId) {
      conditions.push('ts.department_id = ?');
      params.push(filters.departmentId);
    }
    if (filters.semester) {
      conditions.push('ts.semester = ?');
      params.push(Number(filters.semester));
    }
    if (filters.section) {
      conditions.push('UPPER(TRIM(ts.section)) = ?');
      params.push(String(filters.section).trim().toUpperCase());
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(50, Math.max(1, Number(filters.limit || 25)));

  const { results } = await db
    .prepare(
      `SELECT tcl.*, ts.subject_code, ts.subject_name, ts.day_of_week, ts.section,
              ts.semester, d.code AS department_code, u.full_name AS changed_by_name
       FROM timetable_change_logs tcl
       LEFT JOIN timetable_slots ts ON tcl.slot_id = ts.id
       LEFT JOIN departments d ON ts.department_id = d.id
       LEFT JOIN users u ON tcl.changed_by = u.id
       ${whereClause}
       ORDER BY tcl.created_at DESC
       LIMIT ?`
    )
    .bind(...params, limit)
    .all();

  return (results || []).map((row) => ({
    ...row,
    previous_values: safeParseJsonObj(row.previous_values),
    new_values: safeParseJsonObj(row.new_values),
  }));
}

export async function listCalendarEvents(env, user, filters = {}) {
  const { db } = getDb(env);
  const isStudent = user.role === ROLES.STUDENT;
  const freshUser = isStudent ? await loadFreshUserCohort(db, user.id) : null;

  const conditions = [];
  const params = [];

  if (filters.eventType && filters.eventType !== 'all') {
    conditions.push('ace.event_type = ?');
    params.push(filters.eventType);
  }

  if (isStudent) {
    if (freshUser?.department_id) {
      conditions.push('(ace.department_id IS NULL OR ace.department_id = ?)');
      params.push(freshUser.department_id);
    }
    if (freshUser?.semester) {
      conditions.push('(ace.semester IS NULL OR ace.semester = ?)');
      params.push(Number(freshUser.semester));
    }
  } else {
    if (filters.departmentId) {
      conditions.push('(ace.department_id IS NULL OR ace.department_id = ?)');
      params.push(filters.departmentId);
    }
    if (filters.semester) {
      conditions.push('(ace.semester IS NULL OR ace.semester = ?)');
      params.push(Number(filters.semester));
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const { results } = await db
    .prepare(
      `SELECT ace.*, d.code AS department_code, d.name AS department_name, u.full_name AS creator_name
       FROM academic_calendar_events ace
       LEFT JOIN departments d ON ace.department_id = d.id
       LEFT JOIN users u ON ace.created_by = u.id
       ${whereClause}
       ORDER BY ace.start_date ASC, ace.created_at DESC`
    )
    .bind(...params)
    .all();

  return results || [];
}

export async function createCalendarEvent(env, staffUser, data) {
  const { db } = getDb(env);
  if (data.departmentId) {
    const dept = await db
      .prepare('SELECT id FROM departments WHERE id = ?')
      .bind(data.departmentId)
      .first();
    if (!dept) {
      throw badRequest('Selected department does not exist');
    }
  }

  const id = generateId();
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO academic_calendar_events (
        id, title, event_type, department_id, semester, start_date, end_date,
        description, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      data.title,
      data.eventType || 'academic',
      data.departmentId || null,
      data.semester || null,
      data.startDate,
      data.endDate,
      data.description || '',
      staffUser.id,
      now
    )
    .run();

  return db
    .prepare(
      `SELECT ace.*, d.code AS department_code, d.name AS department_name, u.full_name AS creator_name
       FROM academic_calendar_events ace
       LEFT JOIN departments d ON ace.department_id = d.id
       LEFT JOIN users u ON ace.created_by = u.id
       WHERE ace.id = ?`
    )
    .bind(id)
    .first();
}

export async function deleteCalendarEvent(env, eventId) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT id, title FROM academic_calendar_events WHERE id = ?')
    .bind(eventId)
    .first();
  if (!existing) {
    throw notFound('Academic calendar event not found');
  }
  await db.prepare('DELETE FROM academic_calendar_events WHERE id = ?').bind(eventId).run();
  return existing;
}

export async function exportUserIcs(env, user, filters = {}) {
  const timetable = await getWeeklyTimetable(env, user, filters);
  const calendarEvents = await listCalendarEvents(env, user, filters);

  const cohortParts = [
    timetable.cohort.departmentCode,
    timetable.cohort.semester ? `Sem ${timetable.cohort.semester}` : '',
    timetable.cohort.section ? `Sec ${timetable.cohort.section}` : '',
  ].filter(Boolean);

  const calendarName =
    cohortParts.length > 0
      ? `CampusPulse (${cohortParts.join(' • ')})`
      : 'CampusPulse Academic Schedule';

  const ics = generateTimetableIcs({
    slots: timetable.slots,
    calendarEvents,
    calendarName,
  });

  return {
    filename: 'campuspulse-timetable.ics',
    ics,
  };
}
