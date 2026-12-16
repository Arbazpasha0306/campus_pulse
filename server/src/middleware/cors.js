import { cors } from 'hono/cors';

/**
 * Dynamic CORS middleware driven by ALLOWED_ORIGINS environment variable.
 * Rejects wildcard origins in production mode.
 */
export function corsMiddleware() {
  return async (c, next) => {
    const isProd = c.env.ENVIRONMENT === 'production';
    const rawOrigins =
      c.env.ALLOWED_ORIGINS ||
      (isProd ? '' : 'http://localhost:5173,http://127.0.0.1:5173');

    const allowedList = rawOrigins
      .split(',')
      .map((item) => item.trim())
      .filter((item) => Boolean(item) && (!isProd || item !== '*'));

    const handler = cors({
      origin: (origin) => {
        if (!origin) return isProd ? null : allowedList[0] || '*';
        if (!isProd && allowedList.includes('*')) return origin;
        if (allowedList.includes(origin)) return origin;
        return null;
      },
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
      exposeHeaders: ['Content-Disposition', 'X-RateLimit-Remaining', 'Retry-After'],
      maxAge: 86400,
      credentials: false,
    });

    return handler(c, next);
  };
}
