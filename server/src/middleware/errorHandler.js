import { AppError } from '../utils/errors.js';
import { errorResponse } from '../utils/response.js';

/**
 * Global error-handling middleware and Hono onError / notFound handlers.
 */
export function handleAppError(err, c) {
  if (err instanceof AppError) {
    return errorResponse(c, err.code, err.message, err.details, err.statusCode);
  }

  console.error('[CampusPulse] Unhandled Worker Error:', err?.message || err);
  return errorResponse(
    c,
    'INTERNAL_SERVER_ERROR',
    'An unexpected error occurred',
    null,
    500
  );
}

export function handleNotFound(c) {
  return errorResponse(
    c,
    'NOT_FOUND',
    `Route ${c.req.method} ${c.req.path} not found`,
    null,
    404
  );
}
