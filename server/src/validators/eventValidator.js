import {
  assertNoErrors,
  cleanString,
  validateEnum,
  validateIsoDate,
  validateOptionalPositiveInt,
  validateOptionalString,
  validateRequiredString,
} from './common.js';

export const PHASE5_EVENT_CATEGORIES = [
  'tech',
  'technical',
  'cultural',
  'workshop',
  'sports',
  'seminar',
  'academic',
  'other',
];

export const PHASE5_EVENT_STATUSES = [
  'published',
  'upcoming',
  'ongoing',
  'completed',
  'cancelled',
];

export function validateEventPayload(body = {}, { partial = false } = {}) {
  const errors = {};

  const rawVenue = body.venue !== undefined ? body.venue : body.location;
  const rawCapacity = body.capacity !== undefined ? body.capacity : body.max_capacity;

  const title = !partial || body.title !== undefined
    ? validateRequiredString(body.title, 'title', errors, { min: 3, max: 200 })
    : undefined;

  const description = !partial || body.description !== undefined
    ? validateRequiredString(body.description, 'description', errors, { min: 10, max: 10000 })
    : undefined;

  const location = !partial || rawVenue !== undefined
    ? validateRequiredString(rawVenue, 'venue', errors, { min: 2, max: 200 })
    : undefined;

  const category = !partial || body.category !== undefined
    ? validateEnum(body.category, PHASE5_EVENT_CATEGORIES, 'category', errors, 'tech')
    : undefined;

  const status = !partial || body.status !== undefined
    ? validateEnum(body.status, PHASE5_EVENT_STATUSES, 'status', errors, 'published')
    : undefined;

  const clubName = !partial || body.club_name !== undefined
    ? validateOptionalString(body.club_name, 'club_name', errors, { max: 120 })
    : undefined;

  const departmentId = body.department_id !== undefined
    ? (body.department_id ? validateOptionalString(body.department_id, 'department_id', errors, { max: 64 }) : null)
    : (!partial ? null : undefined);

  const posterFileId = body.poster_file_id !== undefined
    ? (body.poster_file_id ? validateOptionalString(body.poster_file_id, 'poster_file_id', errors, { max: 64 }) : null)
    : (!partial ? null : undefined);

  const startTime = !partial || body.start_time !== undefined
    ? validateIsoDate(body.start_time, 'start_time', errors, { required: !partial })
    : undefined;

  const endTime = !partial || body.end_time !== undefined
    ? validateIsoDate(body.end_time, 'end_time', errors, { required: !partial })
    : undefined;

  const registrationDeadline = !partial || body.registration_deadline !== undefined
    ? validateIsoDate(body.registration_deadline, 'registration_deadline', errors)
    : undefined;

  const maxCapacity = !partial || rawCapacity !== undefined
    ? validateOptionalPositiveInt(rawCapacity, 'capacity', errors)
    : undefined;

  if (startTime && endTime && new Date(endTime) <= new Date(startTime)) {
    errors.end_time = 'end_time must be after start_time';
  }
  if (registrationDeadline && startTime && new Date(registrationDeadline) > new Date(startTime)) {
    errors.registration_deadline = 'registration_deadline cannot be after start_time';
  }

  assertNoErrors(errors);
  return {
    title,
    description,
    location,
    category,
    clubName,
    status,
    departmentId,
    posterFileId,
    startTime,
    endTime,
    registrationDeadline,
    maxCapacity,
  };
}

export function validateCheckInPayload(body = {}) {
  const qrToken = cleanString(body.qrToken ?? body.qr_token);
  const passCode = cleanString(body.passCode ?? body.pass_code).toUpperCase();

  if (!qrToken && !passCode) {
    assertNoErrors({
      qrToken: 'Provide either a signed qrToken or a 8-character passCode',
    });
  }

  return { qrToken, passCode };
}
