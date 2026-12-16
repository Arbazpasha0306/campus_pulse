import { tooManyRequests } from '../utils/errors.js';

/**
 * Pure fixed-window rate limit evaluator (exported for unit testing).
 */
export function evaluateFixedWindow({
  existing = null,
  nowSeconds = Math.floor(Date.now() / 1000),
  maxRequests = 20,
  windowSeconds = 900,
}) {
  if (!existing || Number(existing.window_expires_at) <= nowSeconds) {
    return {
      allowed: true,
      isReset: true,
      nextCount: 1,
      windowExpiresAt: nowSeconds + windowSeconds,
      remaining: Math.max(0, maxRequests - 1),
      retryAfter: 0,
    };
  }

  const currentCount = Number(existing.request_count || 0);
  if (currentCount >= maxRequests) {
    const retryAfter = Math.max(1, Number(existing.window_expires_at) - nowSeconds);
    return {
      allowed: false,
      isReset: false,
      nextCount: currentCount,
      windowExpiresAt: Number(existing.window_expires_at),
      remaining: 0,
      retryAfter,
    };
  }

  const nextCount = currentCount + 1;
  return {
    allowed: true,
    isReset: false,
    nextCount,
    windowExpiresAt: Number(existing.window_expires_at),
    remaining: Math.max(0, maxRequests - nextCount),
    retryAfter: 0,
  };
}

/**
 * Attaches defensive HTTP security headers on all API responses.
 */
export function securityHeaders() {
  return async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  };
}

/**
 * D1-backed fixed-window rate limiter for auth and AI endpoints.
 */
export function rateLimit({
  keyPrefix,
  maxRequests = 20,
  windowSeconds = 900,
  keyBy = 'ip',
}) {
  return async (c, next) => {
    if (
      c.env?.ENVIRONMENT !== 'production' &&
      (c.env?.DISABLE_RATE_LIMIT === '1' || c.env?.DISABLE_RATE_LIMIT === 'true')
    ) {
      await next();
      return;
    }

    const user = c.get('user');
    let subjectKey;
    if (keyBy === 'user' && user?.id) {
      subjectKey = `usr:${user.id}`;
    } else {
      const ip =
        c.req.header('CF-Connecting-IP') ||
        c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ||
        'unknown';
      subjectKey = `ip:${ip}`;
    }

    const rateKey = `${keyPrefix}:${subjectKey}`;
    const nowSeconds = Math.floor(Date.now() / 1000);

    try {
      const existing = await c.env.DB.prepare(
        'SELECT request_count, window_expires_at FROM rate_limits WHERE rate_key = ?'
      )
        .bind(rateKey)
        .first();

      const decision = evaluateFixedWindow({
        existing,
        nowSeconds,
        maxRequests,
        windowSeconds,
      });

      if (!decision.allowed) {
        c.header('Retry-After', String(decision.retryAfter));
        c.header('X-RateLimit-Remaining', '0');
        throw tooManyRequests(
          `Rate limit exceeded. Try again in ${decision.retryAfter}s.`
        );
      }

      if (decision.isReset) {
        await c.env.DB.prepare(
          `INSERT INTO rate_limits (rate_key, request_count, window_expires_at)
           VALUES (?, 1, ?)
           ON CONFLICT(rate_key) DO UPDATE SET
             request_count = 1,
             window_expires_at = excluded.window_expires_at`
        )
          .bind(rateKey, decision.windowExpiresAt)
          .run();
      } else {
        await c.env.DB.prepare(
          'UPDATE rate_limits SET request_count = ? WHERE rate_key = ?'
        )
          .bind(decision.nextCount, rateKey)
          .run();
      }

      c.header('X-RateLimit-Remaining', String(decision.remaining));
    } catch (err) {
      if (err?.code === 'RATE_LIMITED') throw err;
      // Fail open on transient D1 contention
    }

    await next();
  };
}
