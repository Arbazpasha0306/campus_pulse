import { generateId, hashPassword } from '../utils/crypto.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { created, ok, parsePagination } from '../utils/response.js';
import {
  validateAdminCreateUserInput,
  validateAdminUpdateUserInput,
} from '../validators/schemas.js';
import {
  validateParseNoticePayload,
  validateUserRolePayload,
} from '../validators/adminValidator.js';
import { logAudit, logAuditEvent } from '../services/auditService.js';
import { getAnalyticsDashboard } from '../services/analyticsService.js';
import { parseRawNoticeWithGemini } from '../utils/geminiClient.js';

export async function getDashboard(c) {
  const [
    usersStats,
    announcementStats,
    eventStats,
    deptCount,
    regCount,
    recentLogs,
  ] = await Promise.all([
    c.env.DB.prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS students,
        SUM(CASE WHEN role = 'faculty' THEN 1 ELSE 0 END) AS faculty,
        SUM(CASE WHEN role = 'super_admin' THEN 1 ELSE 0 END) AS admins,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active
       FROM users`
    ).first(),
    c.env.DB.prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN priority = 'urgent' AND status = 'published' THEN 1 ELSE 0 END) AS urgent
       FROM announcements`
    ).first(),
    c.env.DB.prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'upcoming' THEN 1 ELSE 0 END) AS upcoming
       FROM events`
    ).first(),
    c.env.DB.prepare('SELECT COUNT(*) AS count FROM departments').first(),
    c.env.DB.prepare(
      "SELECT COUNT(*) AS count FROM event_registrations WHERE status = 'registered'"
    ).first(),
    c.env.DB.prepare(
      `SELECT a.*, u.full_name AS actor_name, u.email AS actor_email
       FROM audit_logs a
       LEFT JOIN users u ON a.actor_id = u.id
       ORDER BY a.created_at DESC
       LIMIT 10`
    ).all(),
  ]);

  return ok(c, {
    stats: {
      users: usersStats,
      announcements: announcementStats,
      events: eventStats,
      departments: deptCount?.count ?? 0,
      activeRegistrations: regCount?.count ?? 0,
    },
    recentAuditLogs: recentLogs.results || [],
  });
}

export async function listUsers(c) {
  const query = c.req.query();
  const { page, limit, offset } = parsePagination(query);

  const conditions = [];
  const params = [];

  if (query.role) {
    conditions.push('u.role = ?');
    params.push(query.role);
  }
  if (query.department_id) {
    conditions.push('u.department_id = ?');
    params.push(query.department_id);
  }
  if (query.is_active !== undefined && query.is_active !== '') {
    conditions.push('u.is_active = ?');
    params.push(Number(query.is_active) === 1 ? 1 : 0);
  }
  if (query.search) {
    conditions.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.student_id_number LIKE ?)');
    const pattern = `%${query.search.trim()}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalRow = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total FROM users u ${whereClause}`
  )
    .bind(...params)
    .first();

  const { results } = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.role, u.department_id, u.student_id_number,
            u.phone, u.is_active, u.last_login_at, u.created_at,
            d.name AS department_name, d.code AS department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     ${whereClause}
     ORDER BY u.created_at DESC
     LIMIT ? OFFSET ?`
  )
    .bind(...params, limit, offset)
    .all();

  const total = totalRow?.total ?? 0;
  return ok(c, { users: results || [] }, null, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  });
}

export async function createUser(c) {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateAdminCreateUserInput(body);

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?')
    .bind(input.email)
    .first();
  if (existing) {
    throw conflict('Email is already registered');
  }

  if (input.studentIdNumber) {
    const existingSid = await c.env.DB.prepare('SELECT id FROM users WHERE student_id_number = ?')
      .bind(input.studentIdNumber)
      .first();
    if (existingSid) {
      throw conflict('Student/Staff ID number already exists');
    }
  }

  if (input.departmentId) {
    const dept = await c.env.DB.prepare('SELECT id FROM departments WHERE id = ?')
      .bind(input.departmentId)
      .first();
    if (!dept) {
      throw badRequest('Selected department does not exist');
    }
  }

  const userId = generateId();
  const passwordHash = await hashPassword(input.password);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, role, department_id, student_id_number)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      userId,
      input.email,
      passwordHash,
      input.fullName,
      input.role,
      input.departmentId,
      input.studentIdNumber
    ),
    c.env.DB.prepare('INSERT INTO notification_preferences (user_id) VALUES (?)').bind(userId),
  ]);

  const user = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.role, u.department_id, u.student_id_number,
            u.is_active, u.created_at, d.name AS department_name, d.code AS department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.id = ?`
  )
    .bind(userId)
    .first();

  await logAudit(c.env.DB, {
    actorId: actor.id,
    action: 'ADMIN_CREATE_USER',
    targetType: 'user',
    targetId: userId,
    details: `Created ${input.role} account for ${input.email}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { user }, 'User created successfully');
}

export async function updateUser(c) {
  const actor = c.get('user');
  const userId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const updates = validateAdminUpdateUserInput(body);

  if (Object.keys(updates).length === 0) {
    throw badRequest('No valid fields provided for update');
  }

  const target = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
    .bind(userId)
    .first();
  if (!target) {
    throw notFound('User not found');
  }

  if (userId === actor.id) {
    if (updates.is_active === 0) {
      throw badRequest('You cannot deactivate your own admin account');
    }
    if (updates.role && updates.role !== 'super_admin') {
      throw badRequest('You cannot remove your own admin role');
    }
  }

  if (updates.department_id) {
    const dept = await c.env.DB.prepare('SELECT id FROM departments WHERE id = ?')
      .bind(updates.department_id)
      .first();
    if (!dept) {
      throw badRequest('Selected department does not exist');
    }
  }

  const fields = [];
  const params = [];
  for (const [key, val] of Object.entries(updates)) {
    fields.push(`${key} = ?`);
    params.push(val);
  }
  const now = new Date().toISOString();
  fields.push('updated_at = ?');
  params.push(now, userId);

  await c.env.DB.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`)
    .bind(...params)
    .run();

  if (updates.is_active === 0) {
    await c.env.DB.prepare(
      'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL'
    )
      .bind(now, userId)
      .run();
  }

  const updated = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.role, u.department_id, u.student_id_number,
            u.is_active, u.created_at, d.name AS department_name, d.code AS department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.id = ?`
  )
    .bind(userId)
    .first();

  await logAudit(c.env.DB, {
    actorId: actor.id,
    action: 'ADMIN_UPDATE_USER',
    targetType: 'user',
    targetId: userId,
    details: JSON.stringify(updates),
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { user: updated }, 'User updated successfully');
}

export async function deleteUser(c) {
  const actor = c.get('user');
  const userId = c.req.param('id');

  if (userId === actor.id) {
    throw badRequest('You cannot delete your own account');
  }

  const target = await c.env.DB.prepare('SELECT id, email FROM users WHERE id = ?')
    .bind(userId)
    .first();
  if (!target) {
    throw notFound('User not found');
  }

  await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();

  await logAudit(c.env.DB, {
    actorId: actor.id,
    action: 'ADMIN_DELETE_USER',
    targetType: 'user',
    targetId: userId,
    details: `Deleted account ${target.email}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { deleted: true }, 'User deleted successfully');
}

export async function listAuditLogs(c) {
  const query = c.req.query();
  const { page, limit, offset } = parsePagination(query, 25, 100);

  const conditions = [];
  const params = [];
  if (query.action) {
    conditions.push('a.action LIKE ?');
    params.push(`%${query.action.trim()}%`);
  }
  if (query.target_type || query.targetType) {
    conditions.push('a.target_type = ?');
    params.push((query.target_type || query.targetType).trim());
  }
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalRow = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total FROM audit_logs a ${whereClause}`
  )
    .bind(...params)
    .first();

  const { results } = await c.env.DB.prepare(
    `SELECT a.*, u.full_name AS actor_name, u.email AS actor_email, u.role AS actor_role
     FROM audit_logs a
     LEFT JOIN users u ON a.actor_id = u.id
     ${whereClause}
     ORDER BY a.created_at DESC
     LIMIT ? OFFSET ?`
  )
    .bind(...params, limit, offset)
    .all();

  const total = totalRow?.total ?? 0;
  return ok(c, { auditLogs: results || [] }, null, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  });
}

export async function parseNotice(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const { rawText, preferredModuleType } = validateParseNoticePayload(body);

  const { results: deptRows } = await c.env.DB.prepare(
    'SELECT id, code, name FROM departments ORDER BY code ASC'
  ).all();
  const departments = deptRows || [];

  const parsed = await parseRawNoticeWithGemini(c.env, {
    rawText,
    departments,
    preferredModuleType,
  });

  const codeToId = new Map(
    departments.map((d) => [String(d.code).toUpperCase(), d.id])
  );
  const mapCodes = (codes = []) =>
    (Array.isArray(codes) ? codes : [])
      .map((code) => codeToId.get(String(code).toUpperCase()))
      .filter(Boolean);

  parsed.announcement.targetDepartmentIds = mapCodes(
    parsed.announcement?.targetDepartmentCodes
  );
  parsed.placement.eligibleDepartmentIds = mapCodes(
    parsed.placement?.eligibleDepartmentCodes
  );
  parsed.departments = departments;

  await logAuditEvent(c.env, {
    userId: user.id,
    action: 'NOTICE_PARSE_DRAFT',
    entityType: 'notice_parser',
    entityId: parsed.moduleType,
    details: `Parsed draft (${parsed.moduleType}, mode=${parsed.mode})`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, parsed);
}

export async function getAnalytics(c) {
  const query = c.req.query();
  const days = query.days ? Number.parseInt(query.days, 10) : 30;
  const analytics = await getAnalyticsDashboard(c.env.DB, { days });
  return ok(c, analytics);
}

export async function updateUserRole(c) {
  const actor = c.get('user');
  const userId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const { role } = validateUserRolePayload(body);

  if (userId === actor.id && role !== 'super_admin') {
    throw badRequest('You cannot demote your own super_admin account');
  }

  const target = await c.env.DB.prepare('SELECT id, email, role FROM users WHERE id = ?')
    .bind(userId)
    .first();
  if (!target) {
    throw notFound('User not found');
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
    .bind(role, now, userId)
    .run();

  const updated = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.role, u.department_id, u.student_id_number,
            u.is_active, u.created_at, d.name AS department_name, d.code AS department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.id = ?`
  )
    .bind(userId)
    .first();

  await logAuditEvent(c.env, {
    userId: actor.id,
    action: 'ADMIN_ROLE_CHANGE',
    entityType: 'user',
    entityId: userId,
    details: `${target.email}: ${target.role} -> ${role}`,
    metadata: { previousRole: target.role, newRole: role },
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { user: updated }, 'User role updated successfully');
}
