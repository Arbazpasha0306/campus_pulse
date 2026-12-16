import { generateId } from '../utils/crypto.js';
import { notFound } from '../utils/errors.js';
import { isWithinQuietHours } from '../utils/quietHours.js';
import { sendWebPushBatch } from '../utils/webPush.js';

const BATCH_SIZE = 50;

/**
 * Pure delivery decision helper (exported for unit testing).
 * Evaluates mandatory overrides, category opt-outs, and quiet hours.
 */
export function evaluateDeliveryPolicy({
  type = 'system',
  channel = 'general',
  priority = 'normal',
  prefs = null,
  nowDate = new Date(),
}) {
  const isMandatoryOverride = channel === 'mandatory' || priority === 'urgent';

  if (isMandatoryOverride) {
    // Mandatory/Urgent notices ALWAYS deliver in-app and allow Web Push even during quiet hours
    return { inApp: true, push: true, suppressedByQuietHours: false };
  }

  // Respect user category opt-outs for non-mandatory notifications
  if (channel === 'club' && prefs?.club_alerts_enabled === 0) {
    return { inApp: false, push: false, suppressedByQuietHours: false };
  }
  if (type === 'event' && prefs?.event_alerts_enabled === 0) {
    return { inApp: false, push: false, suppressedByQuietHours: false };
  }
  if (type === 'placement' && prefs?.placement_alerts_enabled === 0) {
    return { inApp: false, push: false, suppressedByQuietHours: false };
  }
  if (type === 'timetable' && prefs?.timetable_alerts_enabled === 0) {
    return { inApp: false, push: false, suppressedByQuietHours: false };
  }

  const pushEnabled = prefs?.push_enabled !== 0;
  const inQuietHours =
    prefs?.quiet_hours_enabled === 1 &&
    isWithinQuietHours(
      nowDate,
      prefs.quiet_hours_start || '22:00',
      prefs.quiet_hours_end || '07:00',
      prefs.timezone || 'Asia/Kolkata'
    );

  if (inQuietHours) {
    return { inApp: true, push: false, suppressedByQuietHours: true };
  }

  return { inApp: true, push: pushEnabled, suppressedByQuietHours: false };
}

function getDatabase(envOrDb) {
  if (envOrDb && typeof envOrDb.prepare === 'function') {
    return { db: envOrDb, env: {} };
  }
  return { db: envOrDb.DB, env: envOrDb };
}

async function resolveCandidateUsers(db, { actorId = null, targetUserIds = null, targetFilter = {} }) {
  const conditions = ['u.is_active = 1'];
  const params = [];

  if (actorId) {
    conditions.push('u.id != ?');
    params.push(actorId);
  }

  if (Array.isArray(targetUserIds) && targetUserIds.length > 0) {
    const placeholders = targetUserIds.map(() => '?').join(', ');
    conditions.push(`u.id IN (${placeholders})`);
    params.push(...targetUserIds);
  } else {
    const {
      departmentIds = [],
      semesters = [],
      section = null,
      roles = [],
      isCampusWide = true,
      strictCohort = false,
    } = targetFilter || {};

    if (Array.isArray(roles) && roles.length > 0) {
      const placeholders = roles.map(() => '?').join(', ');
      conditions.push(`u.role IN (${placeholders})`);
      params.push(...roles);
    }

    if (!isCampusWide && Array.isArray(departmentIds) && departmentIds.length > 0) {
      const placeholders = departmentIds.map(() => '?').join(', ');
      conditions.push(`(u.department_id IN (${placeholders}) OR u.role != 'student')`);
      params.push(...departmentIds);
    }

    if (!isCampusWide && Array.isArray(semesters) && semesters.length > 0) {
      const placeholders = semesters.map(() => '?').join(', ');
      if (strictCohort || section) {
        conditions.push(`(u.semester IN (${placeholders}) OR u.role != 'student')`);
      } else {
        conditions.push(`(u.semester IN (${placeholders}) OR u.semester IS NULL OR u.role != 'student')`);
      }
      params.push(...semesters);
    }

    if (section) {
      conditions.push(`(UPPER(TRIM(COALESCE(u.section, ''))) = UPPER(TRIM(?)) OR u.role != 'student')`);
      params.push(section);
    }
  }

  const sql = `
    SELECT u.id,
           np.club_alerts_enabled,
           np.event_alerts_enabled,
           np.placement_alerts_enabled,
           np.timetable_alerts_enabled,
           np.push_enabled,
           np.email_enabled,
           np.quiet_hours_enabled,
           np.quiet_hours_start,
           np.quiet_hours_end,
           np.timezone
    FROM users u
    LEFT JOIN notification_preferences np ON u.id = np.user_id
    WHERE ${conditions.join(' AND ')}
  `;

  const { results } = await db.prepare(sql).bind(...params).all();
  return results || [];
}

/**
 * Central Phase 4 notification dispatcher used across Announcements, Events, Placements, and Timetable.
 * Accepts Worker `env` (or D1 binding) and normalized payload.
 */
export async function dispatchNotifications(envOrDb, payload) {
  const { db, env } = getDatabase(envOrDb);

  const type = payload.type || 'system';
  const channel = payload.channel || (payload.priority === 'urgent' ? 'mandatory' : 'general');
  const priority = payload.priority || 'normal';
  const title = payload.title;
  const body = payload.body ?? payload.message ?? '';
  const linkUrl = payload.linkUrl || '/';
  const actorId = payload.actorId ?? payload.excludeUserId ?? null;
  const referenceType = payload.referenceType || null;
  const referenceId = payload.referenceId || null;

  const targetFilter = payload.targetFilter || {
    isCampusWide: !payload.departmentId,
    departmentIds: payload.departmentId ? [payload.departmentId] : [],
    roles: payload.targetRole ? [payload.targetRole] : [],
  };

  const candidates = await resolveCandidateUsers(db, {
    actorId,
    targetUserIds: payload.targetUserIds || null,
    targetFilter,
  });

  if (candidates.length === 0) {
    return { inAppCount: 0, pushResult: { delivered: 0, failed: 0, expiredEndpoints: [] } };
  }

  const nowDate = payload.nowDate || new Date();
  const inAppUserIds = [];
  const pushUserIds = [];

  for (const row of candidates) {
    const decision = evaluateDeliveryPolicy({
      type,
      channel,
      priority,
      prefs: row,
      nowDate,
    });
    if (decision.inApp) inAppUserIds.push(row.id);
    if (decision.push) pushUserIds.push(row.id);
  }

  // 1. Batch-insert in-app notifications into D1
  if (inAppUserIds.length > 0) {
    const stmt = db.prepare(
      `INSERT INTO notifications
        (id, user_id, title, message, body, type, channel, priority, reference_type, reference_id, link_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (let i = 0; i < inAppUserIds.length; i += BATCH_SIZE) {
      const chunk = inAppUserIds.slice(i, i + BATCH_SIZE);
      const statements = chunk.map((userId) =>
        stmt.bind(
          generateId(),
          userId,
          title,
          body,
          body,
          type,
          channel,
          priority,
          referenceType,
          referenceId,
          linkUrl
        )
      );
      await db.batch(statements);
    }
  }

  // 2. Dispatch Web Push to eligible subscriptions & prune expired (404/410) endpoints
  let pushResult = { skipped: true, delivered: 0, failed: 0, expiredEndpoints: [] };
  if (pushUserIds.length > 0) {
    const subs = [];
    for (let i = 0; i < pushUserIds.length; i += BATCH_SIZE) {
      const chunk = pushUserIds.slice(i, i + BATCH_SIZE);
      const placeholders = chunk.map(() => '?').join(', ');
      const { results } = await db
        .prepare(
          `SELECT id, user_id, endpoint, p256dh, auth
           FROM push_subscriptions
           WHERE is_active = 1 AND user_id IN (${placeholders})`
        )
        .bind(...chunk)
        .all();
      if (results?.length) subs.push(...results);
    }

    if (subs.length > 0) {
      pushResult = await sendWebPushBatch(env, subs, {
        title,
        body,
        tag: referenceId ? `${type}-${referenceId}` : type,
        linkUrl,
        channel,
        priority,
      });

      if (pushResult.expiredEndpoints?.length > 0) {
        const delStmt = db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?');
        await db.batch(pushResult.expiredEndpoints.map((ep) => delStmt.bind(ep)));
      }
    }
  }

  return { inAppCount: inAppUserIds.length, pushResult };
}

export async function listUserNotifications(db, userId, { unreadOnly = false, type = '', page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;
  const conditions = ['user_id = ?'];
  const params = [userId];

  if (unreadOnly) {
    conditions.push('is_read = 0');
  }
  if (type) {
    conditions.push('type = ?');
    params.push(type);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [totalRow, unreadRow, rowsResult] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total FROM notifications ${whereClause}`)
      .bind(...params)
      .first(),
    db.prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
      .bind(userId)
      .first(),
    db.prepare(
      `SELECT * FROM notifications
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    )
      .bind(...params, limit, offset)
      .all(),
  ]);

  const total = totalRow?.total ?? 0;
  const items = (rowsResult.results || []).map((row) => ({
    ...row,
    body: row.body || row.message || '',
    is_read: row.is_read === 1,
  }));

  return {
    items,
    unreadCount: unreadRow?.count ?? 0,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function markNotificationRead(db, userId, id) {
  const existing = await db.prepare('SELECT id FROM notifications WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first();
  if (!existing) {
    throw notFound('Notification not found');
  }

  const now = new Date().toISOString();
  await db.prepare(
    'UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?'
  )
    .bind(now, id, userId)
    .run();

  return { id, is_read: true, read_at: now };
}

export async function markAllNotificationsRead(db, userId) {
  const now = new Date().toISOString();
  await db.prepare(
    'UPDATE notifications SET is_read = 1, read_at = ? WHERE user_id = ? AND is_read = 0'
  )
    .bind(now, userId)
    .run();
  return { markedAllRead: true };
}

export async function deleteUserNotification(db, userId, id) {
  const result = await db.prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .run();
  if (!result.meta?.changes) {
    throw notFound('Notification not found');
  }
  return { deleted: true };
}

const DEFAULT_PREFS = {
  club_alerts_enabled: true,
  event_alerts_enabled: true,
  placement_alerts_enabled: true,
  timetable_alerts_enabled: true,
  push_enabled: true,
  email_enabled: true,
  quiet_hours_enabled: false,
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:00',
  timezone: 'Asia/Kolkata',
};

export async function getPreferences(db, userId) {
  const row = await db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?')
    .bind(userId)
    .first();

  if (!row) {
    return { user_id: userId, ...DEFAULT_PREFS };
  }

  return {
    user_id: userId,
    club_alerts_enabled: (row.club_alerts_enabled ?? 1) === 1,
    event_alerts_enabled: (row.event_alerts_enabled ?? row.event_reminders ?? 1) === 1,
    placement_alerts_enabled: (row.placement_alerts_enabled ?? 1) === 1,
    timetable_alerts_enabled: (row.timetable_alerts_enabled ?? 1) === 1,
    push_enabled: (row.push_enabled ?? 1) === 1,
    email_enabled: (row.email_enabled ?? 1) === 1,
    quiet_hours_enabled: (row.quiet_hours_enabled ?? 0) === 1,
    quiet_hours_start: row.quiet_hours_start || '22:00',
    quiet_hours_end: row.quiet_hours_end || '07:00',
    timezone: row.timezone || 'Asia/Kolkata',
    updated_at: row.updated_at,
  };
}

export async function updatePreferences(db, userId, input) {
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO notification_preferences (
      user_id, email_enabled, push_enabled, event_reminders,
      club_alerts_enabled, event_alerts_enabled, placement_alerts_enabled, timetable_alerts_enabled,
      quiet_hours_enabled, quiet_hours_start, quiet_hours_end, timezone, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      email_enabled = excluded.email_enabled,
      push_enabled = excluded.push_enabled,
      event_reminders = excluded.event_reminders,
      club_alerts_enabled = excluded.club_alerts_enabled,
      event_alerts_enabled = excluded.event_alerts_enabled,
      placement_alerts_enabled = excluded.placement_alerts_enabled,
      timetable_alerts_enabled = excluded.timetable_alerts_enabled,
      quiet_hours_enabled = excluded.quiet_hours_enabled,
      quiet_hours_start = excluded.quiet_hours_start,
      quiet_hours_end = excluded.quiet_hours_end,
      timezone = excluded.timezone,
      updated_at = excluded.updated_at`
  )
    .bind(
      userId,
      input.email_enabled,
      input.push_enabled,
      input.event_alerts_enabled,
      input.club_alerts_enabled,
      input.event_alerts_enabled,
      input.placement_alerts_enabled,
      input.timetable_alerts_enabled,
      input.quiet_hours_enabled,
      input.quiet_hours_start,
      input.quiet_hours_end,
      input.timezone,
      now
    )
    .run();

  return getPreferences(db, userId);
}

export async function savePushSubscription(db, userId, { endpoint, p256dh, auth }, userAgent = '') {
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET
       user_id = excluded.user_id,
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       user_agent = excluded.user_agent,
       is_active = 1,
       updated_at = excluded.updated_at`
  )
    .bind(generateId(), userId, endpoint, p256dh, auth, userAgent.slice(0, 250), now, now)
    .run();

  return { subscribed: true, endpoint };
}

export async function removePushSubscription(db, userId, endpoint = null) {
  if (endpoint) {
    await db.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?')
      .bind(userId, endpoint)
      .run();
  } else {
    await db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?')
      .bind(userId)
      .run();
  }
  return { unsubscribed: true };
}
