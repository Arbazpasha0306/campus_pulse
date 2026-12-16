import {
  assertNoErrors,
  cleanString,
  validateEnum,
  validateOptionalString,
  validateRequiredString,
} from './common.js';

export const SLOT_TYPES = ['lecture', 'lab', 'tutorial', 'elective'];
export const SLOT_CHANGE_ACTIONS = ['room_swap', 'rescheduled', 'cancelled'];
export const CALENDAR_EVENT_TYPES = ['exam', 'holiday', 'deadline', 'academic'];

const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

const DAY_NAME_TO_INT = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

function validateHHMM(value, field, errors, required = true) {
  const str = cleanString(value);
  if (!str) {
    if (required) errors[field] = `${field} is required (HH:MM)`;
    return undefined;
  }
  if (!HHMM_RE.test(str)) {
    errors[field] = `${field} must be in 24-hour HH:MM format`;
    return undefined;
  }
  return str;
}

function validateYMD(value, field, errors, required = true) {
  const str = cleanString(value);
  if (!str) {
    if (required) errors[field] = `${field} is required (YYYY-MM-DD)`;
    return undefined;
  }
  if (!YMD_RE.test(str) || Number.isNaN(Date.parse(`${str}T00:00:00Z`))) {
    errors[field] = `${field} must be a valid YYYY-MM-DD date`;
    return undefined;
  }
  return str;
}

function parseDayOfWeek(value, errors, required = true) {
  if (value === undefined || value === null || value === '') {
    if (required) errors.day_of_week = 'day_of_week is required (1=Mon .. 6=Sat)';
    return undefined;
  }
  if (typeof value === 'string' && DAY_NAME_TO_INT[value.trim().toLowerCase()]) {
    return DAY_NAME_TO_INT[value.trim().toLowerCase()];
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 6) {
    errors.day_of_week = 'day_of_week must be between 1 (Monday) and 6 (Saturday)';
    return undefined;
  }
  return num;
}

export function validateSlotPayload(body = {}, { partial = false } = {}) {
  const errors = {};

  const departmentId =
    !partial || body.department_id !== undefined
      ? validateRequiredString(body.department_id, 'department_id', errors, { min: 2, max: 64 })
      : undefined;

  let semester;
  if (!partial || body.semester !== undefined) {
    const semNum = Number(body.semester);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
      errors.semester = 'semester must be an integer between 1 and 12';
    } else {
      semester = semNum;
    }
  }

  const section =
    !partial || body.section !== undefined
      ? (cleanString(body.section) || 'A').toUpperCase().slice(0, 8)
      : undefined;

  const dayOfWeek =
    !partial || body.day_of_week !== undefined
      ? parseDayOfWeek(body.day_of_week, errors, !partial)
      : undefined;

  const startTime =
    !partial || body.start_time !== undefined
      ? validateHHMM(body.start_time, 'start_time', errors, !partial)
      : undefined;

  const endTime =
    !partial || body.end_time !== undefined
      ? validateHHMM(body.end_time, 'end_time', errors, !partial)
      : undefined;

  if (startTime && endTime && startTime >= endTime) {
    errors.end_time = 'end_time must be after start_time';
  }

  const subjectCode =
    !partial || body.subject_code !== undefined
      ? validateRequiredString(body.subject_code, 'subject_code', errors, { min: 2, max: 24 })
      : undefined;

  const subjectName =
    !partial || body.subject_name !== undefined
      ? validateRequiredString(body.subject_name, 'subject_name', errors, { min: 2, max: 160 })
      : undefined;

  const facultyId =
    body.faculty_id !== undefined
      ? body.faculty_id
        ? validateOptionalString(body.faculty_id, 'faculty_id', errors, { max: 64 })
        : null
      : !partial
        ? null
        : undefined;

  const facultyName =
    !partial || body.faculty_name !== undefined
      ? validateOptionalString(body.faculty_name, 'faculty_name', errors, { max: 120 })
      : undefined;

  const room =
    !partial || body.room !== undefined
      ? validateRequiredString(body.room, 'room', errors, { min: 1, max: 80 })
      : undefined;

  const slotType =
    !partial || body.slot_type !== undefined
      ? validateEnum(body.slot_type, SLOT_TYPES, 'slot_type', errors, 'lecture')
      : undefined;

  const electiveGroup =
    body.elective_group !== undefined
      ? body.elective_group
        ? validateOptionalString(body.elective_group, 'elective_group', errors, { max: 40 })
        : null
      : !partial
        ? null
        : undefined;

  assertNoErrors(errors);

  return {
    departmentId,
    semester,
    section,
    dayOfWeek,
    startTime,
    endTime,
    subjectCode: subjectCode ? subjectCode.toUpperCase() : undefined,
    subjectName,
    facultyId,
    facultyName,
    room,
    slotType,
    electiveGroup,
  };
}

export function validateSlotChangePayload(body = {}) {
  const errors = {};
  const action = validateEnum(body.action, SLOT_CHANGE_ACTIONS, 'action', errors);
  if (!action && !errors.action) {
    errors.action = 'action must be room_swap, rescheduled, or cancelled';
  }

  const reason = validateRequiredString(body.reason, 'reason', errors, { min: 3, max: 300 });

  const overrideRoom =
    body.override_room !== undefined
      ? validateOptionalString(body.override_room, 'override_room', errors, { max: 80 })
      : undefined;

  if (action === 'room_swap' && !overrideRoom) {
    errors.override_room = 'Updated room is required for a room swap';
  }

  const overrideStartTime = validateHHMM(
    body.override_start_time,
    'override_start_time',
    errors,
    false
  );
  const overrideEndTime = validateHHMM(
    body.override_end_time,
    'override_end_time',
    errors,
    false
  );

  if (
    (overrideStartTime && !overrideEndTime) ||
    (!overrideStartTime && overrideEndTime)
  ) {
    errors.override_end_time = 'Provide both override_start_time and override_end_time';
  } else if (overrideStartTime && overrideEndTime && overrideStartTime >= overrideEndTime) {
    errors.override_end_time = 'override_end_time must be after override_start_time';
  }

  if (action === 'rescheduled' && !overrideStartTime && !overrideRoom) {
    errors.override_start_time = 'Provide updated time or room to reschedule';
  }

  const effectiveDate = body.effective_date
    ? validateYMD(body.effective_date, 'effective_date', errors, false)
    : null;

  assertNoErrors(errors);
  return {
    action,
    reason,
    override_room: overrideRoom,
    override_start_time: overrideStartTime,
    override_end_time: overrideEndTime,
    effective_date: effectiveDate,
  };
}

export function validateCalendarEventPayload(body = {}) {
  const errors = {};

  const title = validateRequiredString(body.title, 'title', errors, { min: 3, max: 180 });
  const eventType = validateEnum(
    body.event_type,
    CALENDAR_EVENT_TYPES,
    'event_type',
    errors,
    'academic'
  );

  const startDate = validateYMD(body.start_date, 'start_date', errors, true);
  const endDate = validateYMD(
    body.end_date || body.start_date,
    'end_date',
    errors,
    true
  );

  if (startDate && endDate && endDate < startDate) {
    errors.end_date = 'end_date cannot be earlier than start_date';
  }

  const departmentId = body.department_id
    ? validateOptionalString(body.department_id, 'department_id', errors, { max: 64 })
    : null;

  let semester = null;
  if (body.semester !== undefined && body.semester !== null && body.semester !== '') {
    const semNum = Number(body.semester);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
      errors.semester = 'semester must be between 1 and 12';
    } else {
      semester = semNum;
    }
  }

  const description =
    body.description !== undefined
      ? validateOptionalString(body.description, 'description', errors, { max: 1500 })
      : '';

  assertNoErrors(errors);
  return {
    title,
    eventType,
    departmentId,
    semester,
    startDate,
    endDate,
    description,
  };
}
