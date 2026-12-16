/**
 * Structured application error for consistent REST API error responses.
 */
export class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message, details = null) {
  return new AppError(400, 'BAD_REQUEST', message, details);
}

export function validationError(details, message = 'Validation failed') {
  return new AppError(400, 'VALIDATION_ERROR', message, details);
}

export function unauthorized(message = 'Authentication required') {
  return new AppError(401, 'UNAUTHORIZED', message);
}

export function forbidden(message = 'You do not have permission to perform this action') {
  return new AppError(403, 'FORBIDDEN', message);
}

export function notFound(message = 'Resource not found') {
  return new AppError(404, 'NOT_FOUND', message);
}

export function conflict(message = 'Resource already exists') {
  return new AppError(409, 'CONFLICT', message);
}

export function tooManyRequests(message = 'Too many requests, please try again later') {
  return new AppError(429, 'RATE_LIMITED', message);
}

export function serviceUnavailable(message = 'Service temporarily unavailable') {
  return new AppError(503, 'SERVICE_UNAVAILABLE', message);
}
