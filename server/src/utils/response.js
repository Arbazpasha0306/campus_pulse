/**
 * Standardized JSON success contract: { success: true, data, error: null, meta }
 */
export function successResponse(c, data = null, meta = null, status = 200, message = null) {
  const payload = {
    success: true,
    data,
    error: null,
    meta: meta ?? null,
  };
  if (message) {
    payload.message = message;
  }
  return c.json(payload, status);
}

/**
 * Standardized JSON error contract: { success: false, data: null, error: { code, message, details }, meta: null }
 */
export function errorResponse(c, code, message, details = null, status = 500) {
  return c.json(
    {
      success: false,
      data: null,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
      meta: null,
    },
    status
  );
}

export function ok(c, data, message = null, meta = null) {
  return successResponse(c, data, meta, 200, message);
}

export function created(c, data, message = null) {
  return successResponse(c, data, null, 201, message);
}

export function parsePagination(query, defaultLimit = 20, maxLimit = 100) {
  const rawPage = Number.parseInt(query.page ?? '1', 10);
  const rawLimit = Number.parseInt(query.limit ?? String(defaultLimit), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0
    ? Math.min(rawLimit, maxLimit)
    : defaultLimit;
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}
