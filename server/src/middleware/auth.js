import { TOKEN_CONFIG } from '../config/constants.js';
import { verifyJwt } from '../utils/crypto.js';
import { forbidden, unauthorized } from '../utils/errors.js';

async function resolveUserFromToken(c, token) {
  const secret = c.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  const payload = await verifyJwt(token, secret);
  if (!payload || !payload.sub || payload.type !== 'access') {
    return null;
  }

  const user = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.role, u.department_id, u.student_id_number,
            u.avatar_file_id, u.phone, u.bio, u.semester, u.section, u.cgpa,
            u.active_backlogs, u.resume_url, u.is_active, u.created_at,
            d.name AS department_name, d.code AS department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.id = ?`
  )
    .bind(payload.sub)
    .first();

  if (!user || user.is_active !== 1) {
    return null;
  }

  if (payload.sid) {
    const session = await c.env.DB.prepare(
      'SELECT id, revoked_at, expires_at FROM sessions WHERE id = ? AND user_id = ?'
    )
      .bind(payload.sid, user.id)
      .first();

    if (!session || session.revoked_at !== null || new Date(session.expires_at) <= new Date()) {
      return null;
    }
  }

  return { ...user, sessionId: payload.sid || null };
}

function extractToken(c, { allowQueryToken = false } = {}) {
  const authHeader = c.req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  const cookieHeader = c.req.header('Cookie');
  if (cookieHeader) {
    const prefix = `${TOKEN_CONFIG.AUTH_COOKIE_NAME}=`;
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
  }

  if (allowQueryToken) {
    return c.req.query('token') || null;
  }

  return null;
}

/**
 * Verifies Bearer JWT (or HTTP-only cookie), loads user context onto request, rejects invalid/expired with 401.
 */
export function authenticate() {
  return async (c, next) => {
    const token = extractToken(c);
    if (!token) {
      throw unauthorized('Missing or invalid Authorization token');
    }

    const user = await resolveUserFromToken(c, token);
    if (!user) {
      throw unauthorized('Invalid or expired access token');
    }

    c.set('user', user);
    await next();
  };
}

/**
 * Attaches user if a valid Bearer token, cookie, or ?token= is present.
 */
export function optionalAuth({ allowQueryToken = false } = {}) {
  return async (c, next) => {
    const token = extractToken(c, { allowQueryToken });
    if (token) {
      const user = await resolveUserFromToken(c, token);
      if (user) {
        c.set('user', user);
      }
    }
    await next();
  };
}

/**
 * Enforces strict RBAC on authenticated routes and returns 403 JSON on unauthorized access.
 */
export function requireRole(...allowedRoles) {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      throw unauthorized('Authentication required');
    }
    if (!allowedRoles.includes(user.role)) {
      throw forbidden(`Access restricted. Required role: ${allowedRoles.join(' or ')}`);
    }
    await next();
  };
}

export const requireRoles = requireRole;
