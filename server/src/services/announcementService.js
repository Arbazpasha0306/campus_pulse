import { isStaffRole, ROLES } from '../config/constants.js';
import { generateId } from '../utils/crypto.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { dispatchNotifications } from './notificationService.js';

function safeParseJsonArray(raw, fallback = []) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function buildDepartmentLabel(row, deptMap) {
  if (row.is_campus_wide === 1) return 'All Campus';
  const ids = safeParseJsonArray(row.target_department_ids);
  if (ids.length === 0 && row.department_code) return row.department_code;
  const codes = ids
    .map((id) => deptMap.get(id)?.code || deptMap.get(id)?.name)
    .filter(Boolean);
  return codes.length > 0 ? codes.join(', ') : (row.department_code || 'Targeted');
}

function formatAnnouncementRow(row, deptMap) {
  if (!row) return null;
  const targetDepartmentIds = safeParseJsonArray(row.target_department_ids);
  const targetSemesters = safeParseJsonArray(row.target_semesters).map(Number);

  return {
    id: row.id,
    title: row.title,
    body: row.content,
    content: row.content,
    summary: row.summary,
    category: row.category,
    channel: row.channel || 'mandatory',
    priority: row.priority,
    department_id: row.department_id,
    department_name: row.department_name || null,
    department_code: row.department_code || null,
    department_label: buildDepartmentLabel(row, deptMap),
    is_campus_wide: row.is_campus_wide === 1,
    target_department_ids: targetDepartmentIds,
    target_semesters: targetSemesters,
    target_departments: targetDepartmentIds
      .map((id) => deptMap.get(id))
      .filter(Boolean),
    author_id: row.author_id,
    author_name: row.author_name,
    author_role: row.author_role,
    attachment_file_id: row.attachment_file_id,
    attachment_name: row.attachment_name || null,
    attachment_mime: row.attachment_mime || null,
    attachment_size: row.attachment_size || null,
    is_pinned: row.is_pinned === 1,
    isRead: Boolean(row.is_read),
    status: row.status,
    published_at: row.published_at,
    expires_at: row.expires_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function getDepartmentMap(db) {
  const { results } = await db.prepare('SELECT id, name, code FROM departments').all();
  const map = new Map();
  for (const d of results || []) {
    map.set(d.id, d);
  }
  return map;
}

function buildForMeTargetingClause(user, params) {
  if (!user?.department_id) {
    return 'a.is_campus_wide = 1';
  }

  const deptMatch = `(
    a.target_department_ids = '[]'
    OR EXISTS (
      SELECT 1 FROM json_each(a.target_department_ids)
      WHERE json_each.value = ?
    )
  )`;
  params.push(user.department_id);

  if (user.semester !== null && user.semester !== undefined) {
    const semMatch = `(
      a.target_semesters = '[]'
      OR EXISTS (
        SELECT 1 FROM json_each(a.target_semesters)
        WHERE CAST(json_each.value AS INTEGER) = ?
      )
    )`;
    params.push(Number(user.semester));
    return `(a.is_campus_wide = 1 OR (${deptMatch} AND ${semMatch}))`;
  }

  return `(a.is_campus_wide = 1 OR ${deptMatch})`;
}

function buildFilterQuery(user, filters, { includeChannelFilter = true } = {}) {
  const conditions = [];
  const params = [];

  const isStaff = user && isStaffRole(user.role);
  if (filters.status && isStaff) {
    conditions.push('a.status = ?');
    params.push(filters.status);
  } else {
    conditions.push("a.status = 'published'");
  }

  const scope = filters.scope || (user?.role === ROLES.STUDENT ? 'for_me' : 'all');
  if (scope === 'for_me') {
    conditions.push(buildForMeTargetingClause(user, params));
  }

  if (includeChannelFilter && filters.channel && filters.channel !== 'all') {
    conditions.push('a.channel = ?');
    params.push(filters.channel);
  }

  if (filters.departmentId) {
    conditions.push(
      `(a.is_campus_wide = 1 OR a.department_id = ? OR EXISTS (SELECT 1 FROM json_each(a.target_department_ids) WHERE json_each.value = ?))`
    );
    params.push(filters.departmentId, filters.departmentId);
  }

  if (filters.category) {
    conditions.push('a.category = ?');
    params.push(filters.category);
  }

  if (filters.priority) {
    conditions.push('a.priority = ?');
    params.push(filters.priority);
  }

  if (filters.pinnedOnly === true || filters.pinnedOnly === 'true' || filters.pinnedOnly === '1') {
    conditions.push('a.is_pinned = 1');
  }

  if (filters.search) {
    const pattern = `%${filters.search.trim()}%`;
    conditions.push('(a.title LIKE ? OR a.content LIKE ? OR a.summary LIKE ?)');
    params.push(pattern, pattern, pattern);
  }

  return {
    whereClause: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function listAnnouncements(db, user, filters = {}) {
  const page = filters.page || 1;
  const limit = filters.limit || 20;
  const offset = (page - 1) * limit;

  const { whereClause, params } = buildFilterQuery(user, filters, { includeChannelFilter: true });
  const { whereClause: countWhere, params: countParams } = buildFilterQuery(
    user,
    { ...filters, channel: 'all', pinnedOnly: false },
    { includeChannelFilter: false }
  );

  const [deptMap, totalRow, unreadRows, rowsResult] = await Promise.all([
    getDepartmentMap(db),
    db.prepare(`SELECT COUNT(*) AS total FROM announcements a ${whereClause}`)
      .bind(...params)
      .first(),
    db.prepare(
      `SELECT a.channel, COUNT(*) AS unread_count
       FROM announcements a
       LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = ?
       ${countWhere ? `${countWhere} AND ar.id IS NULL` : 'WHERE ar.id IS NULL'}
       GROUP BY a.channel`
    )
      .bind(user.id, ...countParams)
      .all(),
    db.prepare(
      `SELECT a.*,
              u.full_name AS author_name, u.role AS author_role,
              d.name AS department_name, d.code AS department_code,
              f.original_name AS attachment_name, f.mime_type AS attachment_mime, f.size_bytes AS attachment_size,
              CASE WHEN ar.id IS NOT NULL THEN 1 ELSE 0 END AS is_read
       FROM announcements a
       JOIN users u ON a.author_id = u.id
       LEFT JOIN departments d ON a.department_id = d.id
       LEFT JOIN files f ON a.attachment_file_id = f.id
       LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = ?
       ${whereClause}
       ORDER BY a.is_pinned DESC, COALESCE(a.published_at, a.created_at) DESC
       LIMIT ? OFFSET ?`
    )
      .bind(user.id, ...params, limit, offset)
      .all(),
  ]);

  const unreadCounts = { mandatory: 0, club: 0 };
  for (const row of unreadRows.results || []) {
    if (row.channel === 'mandatory') unreadCounts.mandatory = row.unread_count;
    if (row.channel === 'club') unreadCounts.club = row.unread_count;
  }

  const total = totalRow?.total ?? 0;
  return {
    announcements: (rowsResult.results || []).map((r) => formatAnnouncementRow(r, deptMap)),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      unreadCounts,
    },
  };
}

export async function getAnnouncementById(db, user, id) {
  const deptMap = await getDepartmentMap(db);
  const row = await db.prepare(
    `SELECT a.*,
            u.full_name AS author_name, u.role AS author_role,
            d.name AS department_name, d.code AS department_code,
            f.original_name AS attachment_name, f.mime_type AS attachment_mime, f.size_bytes AS attachment_size,
            CASE WHEN ar.id IS NOT NULL THEN 1 ELSE 0 END AS is_read
     FROM announcements a
     JOIN users u ON a.author_id = u.id
     LEFT JOIN departments d ON a.department_id = d.id
     LEFT JOIN files f ON a.attachment_file_id = f.id
     LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = ?
     WHERE a.id = ?`
  )
    .bind(user.id, id)
    .first();

  if (!row) {
    throw notFound('Announcement not found');
  }

  const canViewUnpublished =
    user.role === ROLES.SUPER_ADMIN || user.id === row.author_id;
  if (row.status !== 'published' && !canViewUnpublished) {
    throw notFound('Announcement not found');
  }

  return formatAnnouncementRow(row, deptMap);
}

async function validateTargetsExist(db, targetDepartmentIds = [], attachmentFileId = null) {
  if (targetDepartmentIds.length > 0) {
    const placeholders = targetDepartmentIds.map(() => '?').join(', ');
    const { results } = await db
      .prepare(`SELECT id FROM departments WHERE id IN (${placeholders})`)
      .bind(...targetDepartmentIds)
      .all();
    if ((results?.length || 0) !== targetDepartmentIds.length) {
      throw badRequest('One or more selected departments do not exist');
    }
  }

  if (attachmentFileId) {
    const file = await db.prepare('SELECT id FROM files WHERE id = ?')
      .bind(attachmentFileId)
      .first();
    if (!file) {
      throw badRequest('Referenced attachment file does not exist');
    }
  }
}

export async function createAnnouncement(envOrDb, user, input) {
  const db = typeof envOrDb.prepare === 'function' ? envOrDb : envOrDb.DB;
  const env = typeof envOrDb.prepare === 'function' ? { DB: envOrDb } : envOrDb;
  if (user.role === ROLES.CLUB_LEAD) {
    if (input.channel !== 'club') {
      throw forbidden('Club Leads can only publish announcements to the Clubs & General channel');
    }
    if (input.priority === 'urgent') {
      throw forbidden('Club Leads cannot send urgent mandatory alerts');
    }
  }

  await validateTargetsExist(db, input.targetDepartmentIds, input.attachmentFileId);

  const id = generateId();
  const now = new Date().toISOString();
  const publishedAt = input.status === 'published' ? now : null;

  await db.prepare(
    `INSERT INTO announcements
      (id, title, content, summary, category, channel, priority, department_id,
       is_campus_wide, target_department_ids, target_semesters, author_id,
       attachment_file_id, is_pinned, status, published_at, expires_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      input.title,
      input.content,
      input.summary,
      input.category,
      input.channel,
      input.priority,
      input.departmentId,
      input.isCampusWide,
      JSON.stringify(input.targetDepartmentIds),
      JSON.stringify(input.targetSemesters),
      user.id,
      input.attachmentFileId,
      input.isPinned,
      input.status,
      publishedAt,
      input.expiresAt,
      now,
      now
    )
    .run();

  // Mark as read for the author so their own unread badge stays accurate
  await db.prepare(
    'INSERT OR IGNORE INTO announcement_reads (id, user_id, announcement_id) VALUES (?, ?, ?)'
  )
    .bind(generateId(), user.id, id)
    .run();

  if (input.status === 'published') {
    const dispatchPromise = dispatchNotifications(env, {
      type: 'announcement',
      channel: input.channel,
      priority: input.priority,
      title: input.priority === 'urgent' ? `URGENT: ${input.title}` : input.title,
      body: input.summary,
      linkUrl: `/announcements?open=${id}`,
      actorId: user.id,
      referenceType: 'announcement',
      referenceId: id,
      targetFilter: {
        isCampusWide: input.isCampusWide === 1,
        departmentIds: input.targetDepartmentIds || [],
        semesters: input.targetSemesters || [],
      },
    });

    if (input.executionCtx && typeof input.executionCtx.waitUntil === 'function') {
      try {
        input.executionCtx.waitUntil(dispatchPromise);
      } catch {
        await dispatchPromise;
      }
    } else {
      await dispatchPromise;
    }
  }

  const created = await getAnnouncementById(db, user, id);
  return created;
}

export async function updateAnnouncement(db, user, id, input) {
  const existing = await db.prepare('SELECT * FROM announcements WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) {
    throw notFound('Announcement not found');
  }
  if (user.role !== ROLES.SUPER_ADMIN && existing.author_id !== user.id) {
    throw forbidden('Only the original author or a super admin can edit this announcement');
  }

  const nextChannel = input.channel ?? existing.channel;
  const nextPriority = input.priority ?? existing.priority;

  if (user.role === ROLES.CLUB_LEAD && (nextChannel !== 'club' || nextPriority === 'urgent')) {
    throw forbidden('Club Leads can only maintain non-urgent Clubs & General announcements');
  }

  const nextDepartmentIds =
    input.targetDepartmentIds !== undefined
      ? input.targetDepartmentIds
      : safeParseJsonArray(existing.target_department_ids);
  const nextSemesters =
    input.targetSemesters !== undefined
      ? input.targetSemesters
      : safeParseJsonArray(existing.target_semesters);
  const nextAttachmentId =
    input.attachmentFileId !== undefined ? input.attachmentFileId : existing.attachment_file_id;

  await validateTargetsExist(db, nextDepartmentIds, nextAttachmentId);

  const now = new Date().toISOString();
  const nextStatus = input.status ?? existing.status;
  const becamePublished = existing.status !== 'published' && nextStatus === 'published';
  const publishedAt = becamePublished ? now : existing.published_at;

  await db.prepare(
    `UPDATE announcements
     SET title = ?, content = ?, summary = ?, category = ?, channel = ?, priority = ?,
         department_id = ?, is_campus_wide = ?, target_department_ids = ?, target_semesters = ?,
         attachment_file_id = ?, is_pinned = ?, status = ?, published_at = ?, expires_at = ?,
         updated_at = ?
     WHERE id = ?`
  )
    .bind(
      input.title ?? existing.title,
      input.content ?? existing.content,
      input.summary ?? existing.summary,
      input.category ?? existing.category,
      nextChannel,
      nextPriority,
      nextDepartmentIds[0] || null,
      input.isCampusWide ?? existing.is_campus_wide,
      JSON.stringify(nextDepartmentIds),
      JSON.stringify(nextSemesters),
      nextAttachmentId,
      input.isPinned ?? existing.is_pinned,
      nextStatus,
      publishedAt,
      input.expiresAt !== undefined ? input.expiresAt : existing.expires_at,
      now,
      id
    )
    .run();

  return getAnnouncementById(db, user, id);
}

export async function deleteAnnouncement(db, user, id) {
  const existing = await db.prepare('SELECT * FROM announcements WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) {
    throw notFound('Announcement not found');
  }
  if (user.role !== ROLES.SUPER_ADMIN && existing.author_id !== user.id) {
    throw forbidden('Only the original author or a super admin can delete this announcement');
  }

  await db.prepare('DELETE FROM announcements WHERE id = ?').bind(id).run();
  return existing;
}

export async function markAnnouncementRead(db, userId, announcementId) {
  const existing = await db.prepare('SELECT id FROM announcements WHERE id = ?')
    .bind(announcementId)
    .first();
  if (!existing) {
    throw notFound('Announcement not found');
  }

  const now = new Date().toISOString();
  await db.batch([
    db.prepare(
      `INSERT OR IGNORE INTO announcement_reads (id, user_id, announcement_id, read_at)
       VALUES (?, ?, ?, ?)`
    ).bind(generateId(), userId, announcementId, now),
    db.prepare(
      `UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, ?)
       WHERE user_id = ? AND reference_type = 'announcement' AND reference_id = ? AND is_read = 0`
    ).bind(now, userId, announcementId),
  ]);

  return { announcementId, isRead: true, readAt: now };
}
