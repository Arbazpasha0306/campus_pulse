/**
 * Lightweight request logging middleware compatible with Cloudflare Workers.
 */
export function requestLogger() {
  return async (c, next) => {
    const start = Date.now();
    await next();
    const durationMs = Date.now() - start;
    const method = c.req.method;
    const path = c.req.path;
    const status = c.res?.status ?? 200;
    console.log(`[CampusPulse] ${method} ${path} -> ${status} (${durationMs}ms)`);
  };
}
