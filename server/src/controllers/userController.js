import { hashPassword, verifyPassword } from '../utils/crypto.js';
import { badRequest, unauthorized } from '../utils/errors.js';
import { ok } from '../utils/response.js';
import {
  validatePasswordChangeInput,
  validatePreferencesInput,
  validateProfileUpdateInput,
} from '../validators/schemas.js';
import { sanitizeUser } from './authController.js';
import { logAudit } from '../services/auditService.js';

const PROFILE_SELECT = `
  SELECT u.id, u.email, u.full_name, u.role, u.department_id, u.student_id_number,
         u.avatar_file_id, u.phone, u.bio, u.semester, u.section, u.cgpa,
         u.active_backlogs, u.resume_url, u.is_active, u.last_login_at, u.created_at,
         d.name AS department_name, d.code AS department_code
  FROM users u
  LEFT JOIN departments d ON u.department_id = d.id
`;

export async function getProfile(c) {
  const authUser = c.get('user');
  const user = await c.env.DB.prepare(`${PROFILE_SELECT} WHERE u.id = ?`)
    .bind(authUser.id)
    .first();

  const preferences = await c.env.DB.prepare(
    'SELECT * FROM notification_preferences WHERE user_id = ?'
  )
    .bind(authUser.id)
    .first();

  return ok(c, {
    profile: sanitizeUser(user),
    preferences: preferences || {
      user_id: authUser.id,
      email_enabled: 1,
      push_enabled: 1,
      academic_alerts: 1,
      event_reminders: 1,
      emergency_alerts: 1,
      department_only: 0,
    },
  });
}

export async function updateProfile(c) {
  const authUser = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateProfileUpdateInput(body);

  if (input.departmentId) {
    const dept = await c.env.DB.prepare('SELECT id FROM departments WHERE id = ?')
      .bind(input.departmentId)
      .first();
    if (!dept) {
      throw badRequest('Selected department does not exist');
    }
  }

  if (input.avatarFileId) {
    const file = await c.env.DB.prepare('SELECT id FROM files WHERE id = ?')
      .bind(input.avatarFileId)
      .first();
    if (!file) {
      throw badRequest('Referenced avatar file does not exist');
    }
  }

  const updates = [];
  const params = [];

  if (input.fullName !== undefined) {
    updates.push('full_name = ?');
    params.push(input.fullName);
  }
  if (input.departmentId !== undefined) {
    updates.push('department_id = ?');
    params.push(input.departmentId);
  }
  if (input.phone !== undefined) {
    updates.push('phone = ?');
    params.push(input.phone);
  }
  if (input.bio !== undefined) {
    updates.push('bio = ?');
    params.push(input.bio);
  }
  if (input.avatarFileId !== undefined) {
    updates.push('avatar_file_id = ?');
    params.push(input.avatarFileId);
  }
  if (input.semester !== undefined) {
    updates.push('semester = ?');
    params.push(input.semester);
  }
  if (input.section !== undefined) {
    updates.push('section = ?');
    params.push(input.section);
  }
  if (input.cgpa !== undefined) {
    updates.push('cgpa = ?');
    params.push(input.cgpa);
  }
  if (input.activeBacklogs !== undefined) {
    updates.push('active_backlogs = ?');
    params.push(input.activeBacklogs);
  }
  if (input.resumeUrl !== undefined) {
    updates.push('resume_url = ?');
    params.push(input.resumeUrl);
  }

  if (updates.length === 0) {
    throw badRequest('No profile fields provided for update');
  }

  const now = new Date().toISOString();
  updates.push('updated_at = ?');
  params.push(now, authUser.id);

  await c.env.DB.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`)
    .bind(...params)
    .run();

  const updated = await c.env.DB.prepare(`${PROFILE_SELECT} WHERE u.id = ?`)
    .bind(authUser.id)
    .first();

  const sanitized = sanitizeUser(updated);
  return ok(c, { profile: sanitized, user: sanitized }, 'Profile updated successfully');
}

export async function changePassword(c) {
  const authUser = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const { currentPassword, newPassword } = validatePasswordChangeInput(body);

  const userRow = await c.env.DB.prepare('SELECT password_hash FROM users WHERE id = ?')
    .bind(authUser.id)
    .first();

  const valid = await verifyPassword(currentPassword, userRow.password_hash);
  if (!valid) {
    throw unauthorized('Current password is incorrect');
  }

  const newHash = await hashPassword(newPassword);
  const now = new Date().toISOString();

  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(
      newHash,
      now,
      authUser.id
    ),
    c.env.DB.prepare(
      'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL'
    ).bind(now, authUser.id, authUser.sessionId || ''),
  ]);

  await logAudit(c.env.DB, {
    actorId: authUser.id,
    action: 'PASSWORD_CHANGE',
    targetType: 'user',
    targetId: authUser.id,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { changed: true }, 'Password updated successfully');
}

export async function getPreferences(c) {
  const authUser = c.get('user');
  const prefs = await c.env.DB.prepare(
    'SELECT * FROM notification_preferences WHERE user_id = ?'
  )
    .bind(authUser.id)
    .first();

  return ok(c, {
    preferences: prefs || {
      user_id: authUser.id,
      email_enabled: 1,
      push_enabled: 1,
      academic_alerts: 1,
      event_reminders: 1,
      emergency_alerts: 1,
      department_only: 0,
    },
  });
}

export async function updatePreferences(c) {
  const authUser = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const prefs = validatePreferencesInput(body);
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    `INSERT INTO notification_preferences
      (user_id, email_enabled, push_enabled, academic_alerts, event_reminders, emergency_alerts, department_only, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       email_enabled = excluded.email_enabled,
       push_enabled = excluded.push_enabled,
       academic_alerts = excluded.academic_alerts,
       event_reminders = excluded.event_reminders,
       emergency_alerts = excluded.emergency_alerts,
       department_only = excluded.department_only,
       updated_at = excluded.updated_at`
  )
    .bind(
      authUser.id,
      prefs.email_enabled,
      prefs.push_enabled,
      prefs.academic_alerts,
      prefs.event_reminders,
      prefs.emergency_alerts,
      prefs.department_only,
      now
    )
    .run();

  return ok(c, { preferences: { user_id: authUser.id, ...prefs, updated_at: now } }, 'Preferences saved');
}
