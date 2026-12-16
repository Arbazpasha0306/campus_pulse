import { ROLES } from '../config/constants.js';
import { generateId } from '../utils/crypto.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { generatePassCode, signQrPayload, verifyQrPayload } from '../utils/qrToken.js';
import { dispatchNotifications } from './notificationService.js';

function getQrSecret(env) {
  return env?.QR_SIGNING_SECRET || env?.JWT_SECRET || 'campuspulse-dev-qr-fallback-secret-12345';
}

function getDb(envOrDb) {
  if (envOrDb && typeof envOrDb.prepare === 'function') {
    return { db: envOrDb, env: {} };
  }
  return { db: envOrDb.DB, env: envOrDb };
}

async function computeWaitlistPosition(db, eventId, regRow) {
  if (!regRow || regRow.status !== 'waitlisted') return null;
  const row = await db.prepare(
    `SELECT COUNT(*) AS ahead
     FROM event_registrations
     WHERE event_id = ? AND status = 'waitlisted'
       AND (registered_at < ? OR (registered_at = ? AND id <= ?))`
  )
    .bind(eventId, regRow.registered_at, regRow.registered_at, regRow.id)
    .first();
  return row?.ahead ?? 1;
}

async function formatEventRow(env, row, myRegRow = null) {
  if (!row) return null;
  const { db } = getDb(env);
  const capacity = row.max_capacity ?? null;
  const registeredCount = row.registered_count ?? 0;
  const waitlistCount = row.waitlist_count ?? 0;
  const remainingSeats = capacity !== null ? Math.max(0, capacity - registeredCount) : null;

  let myRegistration = null;
  if (myRegRow && myRegRow.status !== 'cancelled') {
    let qrToken = myRegRow.qr_token || null;
    if (myRegRow.status === 'registered' && !qrToken && myRegRow.pass_code) {
      qrToken = await signQrPayload(
        {
          regId: myRegRow.id,
          eventId: row.id,
          userId: myRegRow.user_id,
          passCode: myRegRow.pass_code,
        },
        getQrSecret(env)
      );
    }

    const waitlistPosition =
      myRegRow.status === 'waitlisted'
        ? await computeWaitlistPosition(db, row.id, myRegRow)
        : null;

    myRegistration = {
      id: myRegRow.id,
      status: myRegRow.status,
      waitlistPosition,
      qrToken,
      passCode: myRegRow.pass_code || null,
      checkedInAt: myRegRow.checked_in_at || null,
      registeredAt: myRegRow.registered_at,
    };
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    venue: row.location,
    location: row.location,
    category: row.category,
    club_name: row.club_name || '',
    department_id: row.department_id,
    department_name: row.department_name || null,
    department_code: row.department_code || null,
    organizer_id: row.organizer_id,
    organizer_name: row.organizer_name,
    organizer_role: row.organizer_role,
    poster_file_id: row.poster_file_id,
    start_time: row.start_time,
    end_time: row.end_time,
    registration_deadline: row.registration_deadline,
    capacity,
    max_capacity: capacity,
    registered_count: registeredCount,
    registeredCount,
    waitlist_count: waitlistCount,
    waitlistCount,
    attended_count: row.attended_count ?? 0,
    remainingSeats,
    status: row.status,
    my_registration_status: myRegistration?.status || null,
    myRegistration,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const EVENT_BASE_SELECT = `
  SELECT e.*,
         u.full_name AS organizer_name, u.role AS organizer_role,
         d.name AS department_name, d.code AS department_code,
         (SELECT COUNT(*) FROM event_registrations er
          WHERE er.event_id = e.id AND er.status = 'waitlisted') AS waitlist_count,
         (SELECT COUNT(*) FROM event_registrations er
          WHERE er.event_id = e.id AND er.status = 'attended') AS attended_count
  FROM events e
  JOIN users u ON e.organizer_id = u.id
  LEFT JOIN departments d ON e.department_id = d.id
`;

export async function listEvents(envOrDb, user, filters = {}) {
  const { db } = getDb(envOrDb);
  const page = filters.page || 1;
  const limit = filters.limit || 20;
  const offset = (page - 1) * limit;

  const conditions = [];
  const params = [];

  if (filters.category) {
    conditions.push('e.category = ?');
    params.push(filters.category);
  }
  if (filters.departmentId) {
    conditions.push('(e.department_id = ? OR e.department_id IS NULL)');
    params.push(filters.departmentId);
  }
  if (filters.organizerOnly === true || filters.organizerOnly === 'true' || filters.organizerOnly === '1') {
    if (user?.role !== ROLES.SUPER_ADMIN) {
      conditions.push('e.organizer_id = ?');
      params.push(user.id);
    }
  }

  const nowIso = new Date().toISOString();
  if (filters.status === 'upcoming') {
    conditions.push("e.status IN ('published', 'upcoming', 'ongoing') AND e.end_time >= ?");
    params.push(nowIso);
  } else if (filters.status === 'past') {
    conditions.push("(e.status = 'completed' OR e.end_time < ?)");
    params.push(nowIso);
  } else if (filters.status && filters.status !== 'all') {
    conditions.push('e.status = ?');
    params.push(filters.status);
  }

  if (filters.search) {
    const pattern = `%${filters.search.trim()}%`;
    conditions.push('(e.title LIKE ? OR e.description LIKE ? OR e.location LIKE ? OR e.club_name LIKE ?)');
    params.push(pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [totalRow, rowsResult] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total FROM events e ${whereClause}`)
      .bind(...params)
      .first(),
    db.prepare(
      `${EVENT_BASE_SELECT}
       ${whereClause}
       ORDER BY CASE WHEN e.status = 'cancelled' THEN 1 ELSE 0 END ASC, e.start_time ASC
       LIMIT ? OFFSET ?`
    )
      .bind(...params, limit, offset)
      .all(),
  ]);

  const rows = rowsResult.results || [];
  let regByEvent = new Map();
  if (user && rows.length > 0) {
    const placeholders = rows.map(() => '?').join(', ');
    const { results: myRegs } = await db
      .prepare(
        `SELECT * FROM event_registrations
         WHERE user_id = ? AND event_id IN (${placeholders})`
      )
      .bind(user.id, ...rows.map((r) => r.id))
      .all();
    for (const r of myRegs || []) {
      regByEvent.set(r.event_id, r);
    }
  }

  const events = await Promise.all(
    rows.map((r) => formatEventRow(envOrDb, r, regByEvent.get(r.id) || null))
  );

  const total = totalRow?.total ?? 0;
  return {
    events,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getEventById(envOrDb, user, eventId) {
  const { db } = getDb(envOrDb);
  const row = await db.prepare(`${EVENT_BASE_SELECT} WHERE e.id = ?`)
    .bind(eventId)
    .first();

  if (!row) {
    throw notFound('Event not found');
  }

  const myReg = user
    ? await db.prepare('SELECT * FROM event_registrations WHERE event_id = ? AND user_id = ?')
        .bind(eventId, user.id)
        .first()
    : null;

  return formatEventRow(envOrDb, row, myReg);
}

export async function listMyRegistrations(envOrDb, userId) {
  const { db } = getDb(envOrDb);
  const { results } = await db
    .prepare(
      `SELECT er.*, e.title, e.description, e.location, e.category, e.club_name,
              e.start_time, e.end_time, e.status AS event_status, e.max_capacity,
              e.registered_count, u.full_name AS organizer_name
       FROM event_registrations er
       JOIN events e ON er.event_id = e.id
       JOIN users u ON e.organizer_id = u.id
       WHERE er.user_id = ? AND er.status != 'cancelled'
       ORDER BY e.start_time ASC`
    )
      .bind(userId)
      .all();

  const items = [];
  for (const row of results || []) {
    let qrToken = row.qr_token || null;
    if ((row.status === 'registered' || row.status === 'attended') && !qrToken && row.pass_code) {
      qrToken = await signQrPayload(
        {
          regId: row.id,
          eventId: row.event_id,
          userId: row.user_id,
          passCode: row.pass_code,
        },
        getQrSecret(envOrDb)
      );
    }
    const waitlistPosition =
      row.status === 'waitlisted'
        ? await computeWaitlistPosition(db, row.event_id, row)
        : null;

    items.push({
      id: row.id,
      eventId: row.event_id,
      status: row.status,
      waitlistPosition,
      qrToken,
      passCode: row.pass_code || null,
      checkedInAt: row.checked_in_at || null,
      registeredAt: row.registered_at,
      event: {
        id: row.event_id,
        title: row.title,
        venue: row.location,
        category: row.category,
        club_name: row.club_name || '',
        start_time: row.start_time,
        end_time: row.end_time,
        status: row.event_status,
        organizer_name: row.organizer_name,
        capacity: row.max_capacity,
        registeredCount: row.registered_count,
      },
    });
  }

  return items;
}

export async function createEvent(env, user, input) {
  const { db } = getDb(env);

  if (input.departmentId) {
    const dept = await db.prepare('SELECT id FROM departments WHERE id = ?')
      .bind(input.departmentId)
      .first();
    if (!dept) throw badRequest('Selected department does not exist');
  }

  if (input.posterFileId) {
    const file = await db.prepare('SELECT id FROM files WHERE id = ?')
      .bind(input.posterFileId)
      .first();
    if (!file) throw badRequest('Referenced poster file does not exist');
  }

  const id = generateId();
  const now = new Date().toISOString();

  await db.prepare(
    `INSERT INTO events
      (id, title, description, location, category, club_name, department_id, organizer_id,
       poster_file_id, start_time, end_time, registration_deadline, max_capacity,
       registered_count, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
  )
    .bind(
      id,
      input.title,
      input.description,
      input.location,
      input.category,
      input.clubName || '',
      input.departmentId,
      user.id,
      input.posterFileId,
      input.startTime,
      input.endTime,
      input.registrationDeadline,
      input.maxCapacity,
      input.status,
      now,
      now
    )
    .run();

  if (input.status === 'published' || input.status === 'upcoming') {
    await dispatchNotifications(env, {
      type: 'event',
      channel: 'club',
      priority: 'normal',
      title: `New Campus Event: ${input.title}`,
      body: `${input.location} • ${new Date(input.startTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
      linkUrl: '/events',
      actorId: user.id,
      referenceType: 'event',
      referenceId: id,
      targetFilter: {
        isCampusWide: !input.departmentId,
        departmentIds: input.departmentId ? [input.departmentId] : [],
      },
    });
  }

  return getEventById(env, user, id);
}

export async function updateEvent(env, user, eventId, input) {
  const { db } = getDb(env);
  const existing = await db.prepare('SELECT * FROM events WHERE id = ?')
    .bind(eventId)
    .first();
  if (!existing) {
    throw notFound('Event not found');
  }
  if (user.role !== ROLES.SUPER_ADMIN && existing.organizer_id !== user.id) {
    throw forbidden('Only the event organizer or a super admin can edit this event');
  }

  if (input.departmentId) {
    const dept = await db.prepare('SELECT id FROM departments WHERE id = ?')
      .bind(input.departmentId)
      .first();
    if (!dept) throw badRequest('Selected department does not exist');
  }

  const nextStatus = input.status ?? existing.status;
  const now = new Date().toISOString();

  await db.prepare(
    `UPDATE events
     SET title = ?, description = ?, location = ?, category = ?, club_name = ?,
         department_id = ?, poster_file_id = ?, start_time = ?, end_time = ?,
         registration_deadline = ?, max_capacity = ?, status = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(
      input.title ?? existing.title,
      input.description ?? existing.description,
      input.location ?? existing.location,
      input.category ?? existing.category,
      input.clubName !== undefined ? input.clubName : existing.club_name,
      input.departmentId !== undefined ? input.departmentId : existing.department_id,
      input.posterFileId !== undefined ? input.posterFileId : existing.poster_file_id,
      input.startTime ?? existing.start_time,
      input.endTime ?? existing.end_time,
      input.registrationDeadline !== undefined ? input.registrationDeadline : existing.registration_deadline,
      input.maxCapacity !== undefined ? input.maxCapacity : existing.max_capacity,
      nextStatus,
      now,
      eventId
    )
    .run();

  if (existing.status !== 'cancelled' && nextStatus === 'cancelled') {
    const { results: affected } = await db
      .prepare(
        "SELECT user_id FROM event_registrations WHERE event_id = ? AND status IN ('registered', 'waitlisted')"
      )
      .bind(eventId)
      .all();
    const targetUserIds = (affected || []).map((r) => r.user_id);
    if (targetUserIds.length > 0) {
      await dispatchNotifications(env, {
        type: 'event',
        channel: 'mandatory',
        priority: 'urgent',
        title: `Event Cancelled: ${input.title ?? existing.title}`,
        body: `The event scheduled at ${input.location ?? existing.location} has been cancelled by the organizer.`,
        linkUrl: '/events',
        actorId: user.id,
        targetUserIds,
        referenceType: 'event',
        referenceId: eventId,
      });
    }
  }

  return getEventById(env, user, eventId);
}

export async function deleteEvent(env, user, eventId) {
  const { db } = getDb(env);
  const existing = await db.prepare('SELECT * FROM events WHERE id = ?')
    .bind(eventId)
    .first();
  if (!existing) {
    throw notFound('Event not found');
  }
  if (user.role !== ROLES.SUPER_ADMIN && existing.organizer_id !== user.id) {
    throw forbidden('Only the event organizer or a super admin can delete this event');
  }

  await db.prepare('DELETE FROM events WHERE id = ?').bind(eventId).run();
  return existing;
}

/**
 * Registers user for event using atomic D1 conditional seat reservation.
 * Automatically places user on waitlist if event is at full capacity.
 */
export async function registerForEvent(env, user, eventId, notes = '') {
  const { db } = getDb(env);
  const event = await db.prepare('SELECT * FROM events WHERE id = ?')
    .bind(eventId)
    .first();
  if (!event) {
    throw notFound('Event not found');
  }

  if (event.status === 'cancelled' || event.status === 'completed') {
    throw badRequest(`Cannot register for an event that is ${event.status}`);
  }

  if (event.registration_deadline && new Date(event.registration_deadline) < new Date()) {
    throw badRequest('Registration deadline for this event has passed');
  }

  const existing = await db.prepare(
    'SELECT * FROM event_registrations WHERE event_id = ? AND user_id = ?'
  )
    .bind(eventId, user.id)
    .first();

  if (existing && ['registered', 'waitlisted', 'attended'].includes(existing.status)) {
    throw conflict(
      existing.status === 'waitlisted'
        ? 'You are already on the waitlist for this event'
        : 'You are already registered for this event'
    );
  }

  const now = new Date().toISOString();

  // Atomic conditional seat reservation to prevent overselling
  const reserveRes = await db.prepare(
    `UPDATE events
     SET registered_count = registered_count + 1, updated_at = ?
     WHERE id = ?
       AND status IN ('published', 'upcoming', 'ongoing')
       AND (max_capacity IS NULL OR registered_count < max_capacity)`
  )
    .bind(now, eventId)
    .run();

  const regId = existing?.id || generateId();

  if ((reserveRes.meta?.changes ?? 0) === 1) {
    const passCode = generatePassCode(8);
    const qrToken = await signQrPayload(
      { regId, eventId, userId: user.id, passCode },
      getQrSecret(env)
    );

    if (existing) {
      await db.prepare(
        `UPDATE event_registrations
         SET status = 'registered', notes = ?, qr_token = ?, pass_code = ?,
             checked_in_at = NULL, checked_in_by = NULL, registered_at = ?, updated_at = ?
         WHERE id = ?`
      )
        .bind(notes, qrToken, passCode, now, now, existing.id)
        .run();
    } else {
      await db.prepare(
        `INSERT INTO event_registrations
          (id, event_id, user_id, status, notes, qr_token, pass_code, registered_at, created_at, updated_at)
         VALUES (?, ?, ?, 'registered', ?, ?, ?, ?, ?, ?)`
      )
        .bind(regId, eventId, user.id, notes, qrToken, passCode, now, now, now)
        .run();
    }

    await dispatchNotifications(env, {
      type: 'event',
      channel: 'general',
      priority: 'normal',
      title: `Pass Confirmed: ${event.title}`,
      body: `Your seat is confirmed (${passCode}) at ${event.location}.`,
      linkUrl: '/events?tab=passes',
      targetUserIds: [user.id],
      referenceType: 'event',
      referenceId: eventId,
    });

    return {
      status: 'registered',
      registration: {
        id: regId,
        eventId,
        status: 'registered',
        passCode,
        qrToken,
        waitlistPosition: null,
      },
    };
  }

  // Event is full -> enqueue on waitlist without incrementing registered_count
  if (existing) {
    await db.prepare(
      `UPDATE event_registrations
       SET status = 'waitlisted', notes = ?, qr_token = NULL, pass_code = NULL,
           checked_in_at = NULL, checked_in_by = NULL, registered_at = ?, updated_at = ?
       WHERE id = ?`
    )
      .bind(notes, now, now, existing.id)
      .run();
  } else {
    await db.prepare(
      `INSERT INTO event_registrations
        (id, event_id, user_id, status, notes, qr_token, pass_code, registered_at, created_at, updated_at)
       VALUES (?, ?, ?, 'waitlisted', ?, NULL, NULL, ?, ?, ?)`
    )
      .bind(regId, eventId, user.id, notes, now, now, now)
      .run();
  }

  const regRow = await db.prepare('SELECT * FROM event_registrations WHERE id = ?')
    .bind(regId)
    .first();
  const waitlistPosition = await computeWaitlistPosition(db, eventId, regRow);

  return {
    status: 'waitlisted',
    registration: {
      id: regId,
      eventId,
      status: 'waitlisted',
      passCode: null,
      qrToken: null,
      waitlistPosition,
    },
  };
}

/**
 * Cancels a user's registration and automatically promotes the earliest waitlisted student if one exists.
 */
export async function cancelRegistration(env, user, eventId) {
  const { db } = getDb(env);
  const event = await db.prepare('SELECT * FROM events WHERE id = ?')
    .bind(eventId)
    .first();
  if (!event) {
    throw notFound('Event not found');
  }

  const existing = await db.prepare(
    "SELECT * FROM event_registrations WHERE event_id = ? AND user_id = ? AND status IN ('registered', 'waitlisted', 'attended')"
  )
    .bind(eventId, user.id)
    .first();

  if (!existing) {
    throw notFound('Active registration not found for this event');
  }
  if (existing.status === 'attended') {
    throw badRequest('Cannot cancel a registration that has already been checked in');
  }

  const prevStatus = existing.status;
  const now = new Date().toISOString();

  await db.prepare(
    `UPDATE event_registrations
     SET status = 'cancelled', qr_token = NULL, pass_code = NULL, updated_at = ?
     WHERE id = ?`
  )
    .bind(now, existing.id)
    .run();

  let promotedUserId = null;

  if (prevStatus === 'registered') {
    const nextWaitlisted = await db.prepare(
      `SELECT * FROM event_registrations
       WHERE event_id = ? AND status = 'waitlisted'
       ORDER BY registered_at ASC, id ASC
       LIMIT 1`
    )
      .bind(eventId)
      .first();

    if (nextWaitlisted) {
      const passCode = generatePassCode(8);
      const qrToken = await signQrPayload(
        {
          regId: nextWaitlisted.id,
          eventId,
          userId: nextWaitlisted.user_id,
          passCode,
        },
        getQrSecret(env)
      );

      await db.prepare(
        `UPDATE event_registrations
         SET status = 'registered', qr_token = ?, pass_code = ?, updated_at = ?
         WHERE id = ?`
      )
        .bind(qrToken, passCode, now, nextWaitlisted.id)
        .run();

      promotedUserId = nextWaitlisted.user_id;

      await dispatchNotifications(env, {
        type: 'event',
        channel: 'general',
        priority: 'urgent',
        title: 'Seat Confirmed — Off the Waitlist!',
        body: `A seat opened up for ${event.title}. Your pass code is ${passCode}.`,
        linkUrl: '/events?tab=passes',
        targetUserIds: [promotedUserId],
        referenceType: 'event',
        referenceId: eventId,
      });
    } else {
      await db.prepare(
        `UPDATE events
         SET registered_count = MAX(0, registered_count - 1), updated_at = ?
         WHERE id = ?`
      )
        .bind(now, eventId)
        .run();
    }
  }

  return { cancelled: true, eventId, promotedUserId };
}

/**
 * Verifies a signed QR token or 8-char pass code and marks the attendee checked in.
 */
export async function checkInAttendee(env, staffUser, eventId, { qrToken, passCode }) {
  const { db } = getDb(env);

  const event = await db.prepare('SELECT id, title FROM events WHERE id = ?')
    .bind(eventId)
    .first();
  if (!event) {
    throw notFound('Event not found');
  }

  let regRow = null;

  if (qrToken) {
    const verified = await verifyQrPayload(qrToken, getQrSecret(env));
    if (!verified.valid) {
      throw badRequest(verified.reason || 'Invalid QR token signature');
    }
    if (verified.payload.eventId !== eventId) {
      throw badRequest('This QR pass belongs to a different event');
    }
    regRow = await db.prepare(
      `SELECT er.*, u.full_name, u.email, u.semester, u.section, d.code AS department_code
       FROM event_registrations er
       JOIN users u ON er.user_id = u.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE er.id = ? AND er.event_id = ?`
    )
      .bind(verified.payload.regId, eventId)
      .first();
  } else if (passCode) {
    regRow = await db.prepare(
      `SELECT er.*, u.full_name, u.email, u.semester, u.section, d.code AS department_code
       FROM event_registrations er
       JOIN users u ON er.user_id = u.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE er.event_id = ? AND er.pass_code = ?`
    )
      .bind(eventId, passCode.toUpperCase())
      .first();
  }

  if (!regRow) {
    throw notFound('No matching pass found for this event');
  }

  if (regRow.status === 'waitlisted') {
    throw conflict('Attendee is still on the waitlist and does not have a confirmed seat');
  }

  if (regRow.status === 'cancelled') {
    throw conflict('This registration has been cancelled');
  }

  if (regRow.status === 'attended') {
    const err = conflict(`Already checked in at ${regRow.checked_in_at}`);
    err.details = {
      alreadyCheckedIn: true,
      checkedInAt: regRow.checked_in_at,
      attendee: {
        full_name: regRow.full_name,
        email: regRow.email,
        department_code: regRow.department_code,
        semester: regRow.semester,
        pass_code: regRow.pass_code,
      },
    };
    throw err;
  }

  const now = new Date().toISOString();
  await db.prepare(
    `UPDATE event_registrations
     SET status = 'attended', checked_in_at = ?, checked_in_by = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(now, staffUser.id, now, regRow.id)
    .run();

  return {
    checkedIn: true,
    checkedInAt: now,
    attendee: {
      id: regRow.id,
      user_id: regRow.user_id,
      full_name: regRow.full_name,
      email: regRow.email,
      department_code: regRow.department_code || null,
      semester: regRow.semester ?? null,
      pass_code: regRow.pass_code,
      status: 'attended',
      checked_in_at: now,
    },
  };
}

export async function listEventAttendees(db, eventId) {
  const event = await db.prepare(
    'SELECT id, title, location, start_time, max_capacity, registered_count, status FROM events WHERE id = ?'
  )
    .bind(eventId)
    .first();
  if (!event) {
    throw notFound('Event not found');
  }

  const { results } = await db.prepare(
    `SELECT er.id, er.user_id, er.status, er.pass_code, er.notes, er.registered_at, er.checked_in_at,
            u.full_name, u.email, u.student_id_number, u.semester, u.section,
            d.name AS department_name, d.code AS department_code
     FROM event_registrations er
     JOIN users u ON er.user_id = u.id
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE er.event_id = ? AND er.status != 'cancelled'
     ORDER BY CASE er.status
       WHEN 'attended' THEN 1
       WHEN 'registered' THEN 2
       WHEN 'waitlisted' THEN 3
       ELSE 4
     END, er.registered_at ASC`
  )
    .bind(eventId)
    .all();

  const attendees = results || [];
  const summary = {
    capacity: event.max_capacity,
    registered: attendees.filter((a) => a.status === 'registered' || a.status === 'attended').length,
    attended: attendees.filter((a) => a.status === 'attended').length,
    waitlisted: attendees.filter((a) => a.status === 'waitlisted').length,
  };
  summary.turnoutPercent =
    summary.registered > 0 ? Math.round((summary.attended / summary.registered) * 100) : 0;

  return {
    event: {
      id: event.id,
      title: event.title,
      venue: event.location,
      start_time: event.start_time,
      status: event.status,
      capacity: event.max_capacity,
    },
    summary,
    attendees,
  };
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportAttendeesCsv(db, eventId) {
  const { event, attendees } = await listEventAttendees(db, eventId);
  const headers = [
    'Name',
    'Email',
    'Department',
    'Semester',
    'Status',
    'Pass Code',
    'Registered At',
    'Checked In At',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of attendees) {
    lines.push(
      [
        row.full_name,
        row.email,
        row.department_code || '',
        row.semester ?? '',
        row.status,
        row.pass_code || '',
        row.registered_at || '',
        row.checked_in_at || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return {
    filename: `${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-attendees.csv`,
    csv: lines.join('\r\n'),
  };
}
