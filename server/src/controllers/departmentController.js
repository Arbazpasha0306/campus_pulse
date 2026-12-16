import { generateId } from '../utils/crypto.js';
import { conflict, notFound } from '../utils/errors.js';
import { created, ok } from '../utils/response.js';
import { validateDepartmentInput } from '../validators/schemas.js';
import { logAudit } from '../services/auditService.js';

export async function listDepartments(c) {
  const { results } = await c.env.DB.prepare(
    `SELECT d.*,
      (SELECT COUNT(*) FROM users u WHERE u.department_id = d.id AND u.is_active = 1) AS member_count,
      (SELECT COUNT(*) FROM announcements a WHERE a.department_id = d.id AND a.status = 'published') AS announcement_count,
      (SELECT COUNT(*) FROM events e WHERE e.department_id = d.id AND e.status != 'cancelled') AS event_count
     FROM departments d
     ORDER BY d.name ASC`
  ).all();

  return ok(c, { departments: results || [] });
}

export async function getDepartment(c) {
  const id = c.req.param('id');
  const department = await c.env.DB.prepare(
    `SELECT d.*,
      (SELECT COUNT(*) FROM users u WHERE u.department_id = d.id AND u.is_active = 1) AS member_count,
      (SELECT COUNT(*) FROM announcements a WHERE a.department_id = d.id AND a.status = 'published') AS announcement_count,
      (SELECT COUNT(*) FROM events e WHERE e.department_id = d.id AND e.status != 'cancelled') AS event_count
     FROM departments d
     WHERE d.id = ?`
  )
    .bind(id)
    .first();

  if (!department) {
    throw notFound('Department not found');
  }
  return ok(c, { department });
}

export async function createDepartment(c) {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateDepartmentInput(body);

  const duplicate = await c.env.DB.prepare(
    'SELECT id FROM departments WHERE name = ? OR code = ?'
  )
    .bind(input.name, input.code)
    .first();

  if (duplicate) {
    throw conflict('A department with this name or code already exists');
  }

  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO departments (id, name, code, description, head_name, contact_email)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(id, input.name, input.code, input.description, input.headName, input.contactEmail)
    .run();

  const department = await c.env.DB.prepare('SELECT * FROM departments WHERE id = ?')
    .bind(id)
    .first();

  await logAudit(c.env.DB, {
    actorId: actor.id,
    action: 'DEPARTMENT_CREATE',
    targetType: 'department',
    targetId: id,
    details: `${input.code} - ${input.name}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { department }, 'Department created successfully');
}

export async function updateDepartment(c) {
  const actor = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT id FROM departments WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) {
    throw notFound('Department not found');
  }

  const body = await c.req.json().catch(() => ({}));
  const input = validateDepartmentInput(body);

  const duplicate = await c.env.DB.prepare(
    'SELECT id FROM departments WHERE (name = ? OR code = ?) AND id != ?'
  )
    .bind(input.name, input.code, id)
    .first();
  if (duplicate) {
    throw conflict('Another department already uses this name or code');
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE departments
     SET name = ?, code = ?, description = ?, head_name = ?, contact_email = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(input.name, input.code, input.description, input.headName, input.contactEmail, now, id)
    .run();

  const department = await c.env.DB.prepare('SELECT * FROM departments WHERE id = ?')
    .bind(id)
    .first();

  await logAudit(c.env.DB, {
    actorId: actor.id,
    action: 'DEPARTMENT_UPDATE',
    targetType: 'department',
    targetId: id,
    details: `${input.code} - ${input.name}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { department }, 'Department updated successfully');
}

export async function deleteDepartment(c) {
  const actor = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT * FROM departments WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) {
    throw notFound('Department not found');
  }

  await c.env.DB.prepare('DELETE FROM departments WHERE id = ?').bind(id).run();

  await logAudit(c.env.DB, {
    actorId: actor.id,
    action: 'DEPARTMENT_DELETE',
    targetType: 'department',
    targetId: id,
    details: `${existing.code} - ${existing.name}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { deleted: true }, 'Department deleted successfully');
}
