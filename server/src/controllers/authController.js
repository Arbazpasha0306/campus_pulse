import { ROLES, TOKEN_CONFIG } from '../config/constants.js';
import {
  generateId,
  generateTokenHex,
  hashPassword,
  sha256Hex,
  signJwt,
  verifyJwt,
  verifyPassword,
} from '../utils/crypto.js';
import {
  badRequest,
  conflict,
  forbidden,
  unauthorized,
} from '../utils/errors.js';
import { created, ok } from '../utils/response.js';
import { validateLoginInput, validateRegisterInput } from '../validators/schemas.js';
import { logAudit } from '../services/auditService.js';

function getTokenTtls(env) {
  const accessTtl = Number.parseInt(
    env.ACCESS_TOKEN_TTL_SECONDS || String(TOKEN_CONFIG.DEFAULT_ACCESS_TTL_SECONDS),
    10
  );
  const refreshTtl = Number.parseInt(
    env.REFRESH_TOKEN_TTL_SECONDS || String(TOKEN_CONFIG.DEFAULT_REFRESH_TTL_SECONDS),
    10
  );
  return { accessTtl, refreshTtl };
}

function getRefreshSecret(env) {
  return env.JWT_REFRESH_SECRET || env.JWT_SECRET;
}

function setAuthCookie(c, accessToken, maxAgeSeconds) {
  const isProd = c.env.ENVIRONMENT === 'production';
  const parts = [
    `${TOKEN_CONFIG.AUTH_COOKIE_NAME}=${encodeURIComponent(accessToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
    'SameSite=Lax',
  ];
  if (isProd) parts.push('Secure');
  c.header('Set-Cookie', parts.join('; '));
}

function clearAuthCookie(c) {
  c.header(
    'Set-Cookie',
    `${TOKEN_CONFIG.AUTH_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax`
  );
}

async function issueSessionTokens(c, user) {
  const { accessTtl, refreshTtl } = getTokenTtls(c.env);
  const sessionId = generateId();
  const rawToken = generateTokenHex(32);

  const refreshJwt = await signJwt(
    {
      sub: user.id,
      sid: sessionId,
      jti: rawToken,
      type: 'refresh',
    },
    getRefreshSecret(c.env),
    refreshTtl
  );

  const accessJwt = await signJwt(
    {
      sub: user.id,
      sid: sessionId,
      role: user.role,
      type: 'access',
    },
    c.env.JWT_SECRET,
    accessTtl
  );

  const refreshHash = await sha256Hex(refreshJwt);
  const expiresAt = new Date(Date.now() + refreshTtl * 1000).toISOString();
  const userAgent = (c.req.header('User-Agent') || '').slice(0, 250);
  const ipAddress = c.req.header('CF-Connecting-IP') || '';

  await c.env.DB.prepare(
    `INSERT INTO sessions (id, user_id, refresh_token_hash, user_agent, ip_address, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(sessionId, user.id, refreshHash, userAgent, ipAddress, expiresAt)
    .run();

  setAuthCookie(c, accessJwt, accessTtl);

  return { accessToken: accessJwt, refreshToken: refreshJwt, expiresIn: accessTtl };
}

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role: row.role,
    department_id: row.department_id || null,
    department_name: row.department_name || null,
    department_code: row.department_code || null,
    student_id_number: row.student_id_number || null,
    avatar_file_id: row.avatar_file_id || null,
    phone: row.phone || '',
    bio: row.bio || '',
    semester: row.semester ?? null,
    section: row.section || '',
    cgpa: row.cgpa ?? null,
    active_backlogs: row.active_backlogs ?? 0,
    resume_url: row.resume_url || '',
    is_active: row.is_active,
    created_at: row.created_at,
  };
}

export async function register(c) {
  const body = await c.req.json().catch(() => ({}));
  const input = validateRegisterInput(body);

  const existingEmail = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?')
    .bind(input.email)
    .first();
  if (existingEmail) {
    throw conflict('An account with this email already exists');
  }

  if (input.studentIdNumber) {
    const existingSid = await c.env.DB.prepare('SELECT id FROM users WHERE student_id_number = ?')
      .bind(input.studentIdNumber)
      .first();
    if (existingSid) {
      throw conflict('This Student ID number is already registered');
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
      `INSERT INTO users (
        id, email, password_hash, full_name, role, department_id, student_id_number,
        phone, semester, section, cgpa, active_backlogs
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      userId,
      input.email,
      passwordHash,
      input.fullName,
      ROLES.STUDENT,
      input.departmentId,
      input.studentIdNumber,
      input.phone,
      input.semester,
      input.section,
      input.cgpa,
      input.activeBacklogs
    ),
    c.env.DB.prepare('INSERT INTO notification_preferences (user_id) VALUES (?)').bind(userId),
  ]);

  const user = await c.env.DB.prepare(
    `SELECT u.*, d.name AS department_name, d.code AS department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.id = ?`
  )
    .bind(userId)
    .first();

  const tokens = await issueSessionTokens(c, user);
  await logAudit(c.env.DB, {
    actorId: userId,
    action: 'USER_REGISTER',
    targetType: 'user',
    targetId: userId,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { user: sanitizeUser(user), ...tokens }, 'Account registered successfully');
}

export async function login(c) {
  const body = await c.req.json().catch(() => ({}));
  const { email, password } = validateLoginInput(body);

  const user = await c.env.DB.prepare(
    `SELECT u.*, d.name AS department_name, d.code AS department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.email = ?`
  )
    .bind(email)
    .first();

  if (!user) {
    throw unauthorized('Invalid email or password');
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    throw unauthorized('Invalid email or password');
  }

  if (user.is_active !== 1) {
    throw forbidden('Your account has been deactivated. Contact campus administration.');
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?')
    .bind(now, now, user.id)
    .run();

  const tokens = await issueSessionTokens(c, user);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'USER_LOGIN',
    targetType: 'user',
    targetId: user.id,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { user: sanitizeUser(user), ...tokens }, 'Signed in successfully');
}

export async function refresh(c) {
  const body = await c.req.json().catch(() => ({}));
  const refreshToken = body.refreshToken || body.refresh_token;
  if (!refreshToken || typeof refreshToken !== 'string') {
    throw badRequest('refreshToken is required');
  }

  const payload = await verifyJwt(refreshToken, getRefreshSecret(c.env));
  if (!payload || payload.type !== 'refresh' || !payload.sid || !payload.sub) {
    throw unauthorized('Invalid or expired refresh token');
  }

  const session = await c.env.DB.prepare(
    'SELECT * FROM sessions WHERE id = ? AND user_id = ?'
  )
    .bind(payload.sid, payload.sub)
    .first();

  if (!session || session.revoked_at !== null || new Date(session.expires_at) <= new Date()) {
    throw unauthorized('Session has expired or been revoked');
  }

  const tokenHash = await sha256Hex(refreshToken);
  if (tokenHash !== session.refresh_token_hash) {
    await c.env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?')
      .bind(new Date().toISOString(), session.id)
      .run();
    throw unauthorized('Refresh token mismatch; session revoked');
  }

  const user = await c.env.DB.prepare('SELECT id, role, is_active FROM users WHERE id = ?')
    .bind(payload.sub)
    .first();
  if (!user || user.is_active !== 1) {
    throw forbidden('Account is inactive');
  }

  const { accessTtl, refreshTtl } = getTokenTtls(c.env);
  const newRawJti = generateTokenHex(32);
  const newRefreshToken = await signJwt(
    {
      sub: user.id,
      sid: session.id,
      jti: newRawJti,
      type: 'refresh',
    },
    getRefreshSecret(c.env),
    refreshTtl
  );
  const newAccessToken = await signJwt(
    {
      sub: user.id,
      sid: session.id,
      role: user.role,
      type: 'access',
    },
    c.env.JWT_SECRET,
    accessTtl
  );

  const newHash = await sha256Hex(newRefreshToken);
  const newExpiresAt = new Date(Date.now() + refreshTtl * 1000).toISOString();

  await c.env.DB.prepare(
    'UPDATE sessions SET refresh_token_hash = ?, expires_at = ? WHERE id = ?'
  )
    .bind(newHash, newExpiresAt, session.id)
    .run();

  setAuthCookie(c, newAccessToken, accessTtl);

  return ok(c, {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    expiresIn: accessTtl,
  });
}

export async function logout(c) {
  const user = c.get('user');
  if (user?.sessionId) {
    await c.env.DB.prepare(
      'UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ?'
    )
      .bind(new Date().toISOString(), user.sessionId, user.id)
      .run();
  }
  clearAuthCookie(c);
  return ok(c, { loggedOut: true }, 'Signed out successfully');
}

export async function me(c) {
  const authUser = c.get('user');
  const unreadRow = await c.env.DB.prepare(
    'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0'
  )
    .bind(authUser.id)
    .first();

  return ok(c, {
    user: sanitizeUser(authUser),
    unreadNotifications: unreadRow?.count ?? 0,
  });
}

/**
 * Dev-only endpoint listing seeded demo account emails and roles (disabled in production).
 */
export async function getDemoAccounts(c) {
  if (c.env.ENVIRONMENT === 'production') {
    throw forbidden('Demo accounts are disabled in production');
  }

  const { results } = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.role, d.code AS department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.email IN (
       'aarav.sharma@campuspulse.edu',
       'priya.patel@campuspulse.edu',
       'meera.nair@campuspulse.edu',
       'placement@campuspulse.edu',
       'admin@campuspulse.edu'
     )
     AND u.is_active = 1
     ORDER BY CASE u.role
       WHEN 'student' THEN 1
       WHEN 'club_lead' THEN 2
       WHEN 'faculty' THEN 3
       WHEN 'placement_officer' THEN 4
       WHEN 'super_admin' THEN 5
       ELSE 6
     END`
  ).all();

  return ok(c, {
    accounts: results || [],
  });
}
