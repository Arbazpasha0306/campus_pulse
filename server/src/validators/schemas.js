import {
  ALL_ROLES,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_PRIORITIES,
  ANNOUNCEMENT_STATUSES,
  EVENT_CATEGORIES,
  EVENT_STATUSES,
  NOTIFICATION_TYPES,
  ROLES,
} from '../config/constants.js';
import {
  assertNoErrors,
  cleanString,
  validateBooleanFlag,
  validateEmail,
  validateEnum,
  validateIsoDate,
  validateOptionalPositiveInt,
  validateOptionalString,
  validatePassword,
  validateRequiredString,
} from './common.js';

function validateOptionalIntRange(value, field, errors, { min, max }) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    errors[field] = `${field} must be an integer between ${min} and ${max}`;
    return null;
  }
  return num;
}

function validateOptionalFloatRange(value, field, errors, { min, max }) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    errors[field] = `${field} must be a number between ${min} and ${max}`;
    return null;
  }
  return Math.round(num * 100) / 100;
}

export function validateRegisterInput(body = {}) {
  const errors = {};
  const email = validateEmail(body.email, 'email', errors);
  const password = validatePassword(body.password, 'password', errors);
  const fullName = validateRequiredString(body.full_name, 'full_name', errors, { min: 2, max: 100 });
  const departmentId = validateOptionalString(body.department_id, 'department_id', errors, { max: 64 }) || null;
  const studentIdNumber = validateOptionalString(body.student_id_number, 'student_id_number', errors, { max: 40 }) || null;
  const phone = validateOptionalString(body.phone, 'phone', errors, { max: 30 });
  const semester = validateOptionalIntRange(body.semester, 'semester', errors, { min: 1, max: 12 });
  const section = validateOptionalString(body.section, 'section', errors, { max: 12 }).toUpperCase();
  const cgpa = validateOptionalFloatRange(body.cgpa, 'cgpa', errors, { min: 0, max: 10 });
  const activeBacklogs = validateOptionalIntRange(body.active_backlogs, 'active_backlogs', errors, { min: 0, max: 50 }) ?? 0;

  assertNoErrors(errors);
  return {
    email,
    password,
    fullName,
    departmentId,
    studentIdNumber,
    phone,
    semester,
    section,
    cgpa,
    activeBacklogs,
  };
}

export function validateLoginInput(body = {}) {
  const errors = {};
  const email = validateEmail(body.email, 'email', errors);
  const password = typeof body.password === 'string' && body.password.length > 0
    ? body.password
    : (errors.password = 'Password is required', '');

  assertNoErrors(errors);
  return { email, password };
}

export function validateProfileUpdateInput(body = {}) {
  const errors = {};
  const fullName = body.full_name !== undefined
    ? validateRequiredString(body.full_name, 'full_name', errors, { min: 2, max: 100 })
    : undefined;
  const departmentId = body.department_id === undefined
    ? undefined
    : (body.department_id === null || body.department_id === ''
      ? null
      : validateOptionalString(body.department_id, 'department_id', errors, { max: 64 }));
  const phone = body.phone !== undefined
    ? validateOptionalString(body.phone, 'phone', errors, { max: 30 })
    : undefined;
  const bio = body.bio !== undefined
    ? validateOptionalString(body.bio, 'bio', errors, { max: 500 })
    : undefined;
  const avatarFileId = body.avatar_file_id === undefined
    ? undefined
    : (body.avatar_file_id === null || body.avatar_file_id === ''
      ? null
      : validateOptionalString(body.avatar_file_id, 'avatar_file_id', errors, { max: 64 }));
  const semester = body.semester !== undefined
    ? validateOptionalIntRange(body.semester, 'semester', errors, { min: 1, max: 12 })
    : undefined;
  const section = body.section !== undefined
    ? validateOptionalString(body.section, 'section', errors, { max: 12 }).toUpperCase()
    : undefined;
  const cgpa = body.cgpa !== undefined
    ? validateOptionalFloatRange(body.cgpa, 'cgpa', errors, { min: 0, max: 10 })
    : undefined;
  const activeBacklogs = body.active_backlogs !== undefined
    ? (validateOptionalIntRange(body.active_backlogs, 'active_backlogs', errors, { min: 0, max: 50 }) ?? 0)
    : undefined;
  const resumeUrl = body.resume_url !== undefined
    ? validateOptionalString(body.resume_url, 'resume_url', errors, { max: 500 })
    : undefined;

  if (resumeUrl && !/^https?:\/\//i.test(resumeUrl)) {
    errors.resume_url = 'resume_url must start with http:// or https://';
  }

  assertNoErrors(errors);
  return {
    fullName,
    departmentId,
    phone,
    bio,
    avatarFileId,
    semester,
    section,
    cgpa,
    activeBacklogs,
    resumeUrl,
  };
}

export function validatePasswordChangeInput(body = {}) {
  const errors = {};
  if (typeof body.current_password !== 'string' || !body.current_password) {
    errors.current_password = 'Current password is required';
  }
  const newPassword = validatePassword(body.new_password, 'new_password', errors);
  assertNoErrors(errors);
  return { currentPassword: body.current_password, newPassword };
}

export function validatePreferencesInput(body = {}) {
  return {
    email_enabled: validateBooleanFlag(body.email_enabled, 1),
    push_enabled: validateBooleanFlag(body.push_enabled, 1),
    academic_alerts: validateBooleanFlag(body.academic_alerts, 1),
    event_reminders: validateBooleanFlag(body.event_reminders, 1),
    emergency_alerts: validateBooleanFlag(body.emergency_alerts, 1),
    department_only: validateBooleanFlag(body.department_only, 0),
  };
}

export function validateAdminCreateUserInput(body = {}) {
  const errors = {};
  const email = validateEmail(body.email, 'email', errors);
  const password = validatePassword(body.password, 'password', errors);
  const fullName = validateRequiredString(body.full_name, 'full_name', errors, { min: 2, max: 100 });
  const role = validateEnum(body.role, ALL_ROLES, 'role', errors, ROLES.STUDENT);
  const departmentId = validateOptionalString(body.department_id, 'department_id', errors, { max: 64 }) || null;
  const studentIdNumber = validateOptionalString(body.student_id_number, 'student_id_number', errors, { max: 40 }) || null;

  assertNoErrors(errors);
  return { email, password, fullName, role, departmentId, studentIdNumber };
}

export function validateAdminUpdateUserInput(body = {}) {
  const errors = {};
  const updates = {};

  if (body.role !== undefined) {
    updates.role = validateEnum(body.role, ALL_ROLES, 'role', errors);
  }
  if (body.department_id !== undefined) {
    updates.department_id = body.department_id
      ? validateOptionalString(body.department_id, 'department_id', errors, { max: 64 })
      : null;
  }
  if (body.is_active !== undefined) {
    updates.is_active = validateBooleanFlag(body.is_active, 1);
  }
  if (body.full_name !== undefined) {
    updates.full_name = validateRequiredString(body.full_name, 'full_name', errors, { min: 2, max: 100 });
  }

  assertNoErrors(errors);
  return updates;
}

export function validateDepartmentInput(body = {}) {
  const errors = {};
  const name = validateRequiredString(body.name, 'name', errors, { min: 2, max: 120 });
  const code = validateRequiredString(body.code, 'code', errors, { min: 2, max: 16 }).toUpperCase();
  const description = validateOptionalString(body.description, 'description', errors, { max: 500 });
  const headName = validateOptionalString(body.head_name, 'head_name', errors, { max: 100 });
  const contactEmail = body.contact_email
    ? validateEmail(body.contact_email, 'contact_email', errors)
    : '';

  assertNoErrors(errors);
  return { name, code, description, headName, contactEmail };
}

export function validateAnnouncementInput(body = {}) {
  const errors = {};
  const title = validateRequiredString(body.title, 'title', errors, { min: 3, max: 200 });
  const content = validateRequiredString(body.content, 'content', errors, { min: 10, max: 10000 });
  const rawSummary = validateOptionalString(body.summary, 'summary', errors, { max: 300 });
  const summary = rawSummary || content.slice(0, 160).replace(/\s+/g, ' ').trim();
  const category = validateEnum(body.category, ANNOUNCEMENT_CATEGORIES, 'category', errors, 'general');
  const priority = validateEnum(body.priority, ANNOUNCEMENT_PRIORITIES, 'priority', errors, 'normal');
  const status = validateEnum(body.status, ANNOUNCEMENT_STATUSES, 'status', errors, 'published');
  const departmentId = body.department_id
    ? validateOptionalString(body.department_id, 'department_id', errors, { max: 64 })
    : null;
  const attachmentFileId = body.attachment_file_id
    ? validateOptionalString(body.attachment_file_id, 'attachment_file_id', errors, { max: 64 })
    : null;
  const isPinned = validateBooleanFlag(body.is_pinned, 0);
  const expiresAt = validateIsoDate(body.expires_at, 'expires_at', errors);

  assertNoErrors(errors);
  return {
    title,
    content,
    summary,
    category,
    priority,
    status,
    departmentId,
    attachmentFileId,
    isPinned,
    expiresAt,
  };
}

export function validateEventInput(body = {}) {
  const errors = {};
  const title = validateRequiredString(body.title, 'title', errors, { min: 3, max: 200 });
  const description = validateRequiredString(body.description, 'description', errors, { min: 10, max: 10000 });
  const location = validateRequiredString(body.location, 'location', errors, { min: 2, max: 200 });
  const category = validateEnum(body.category, EVENT_CATEGORIES, 'category', errors, 'academic');
  const status = validateEnum(body.status, EVENT_STATUSES, 'status', errors, 'upcoming');
  const departmentId = body.department_id
    ? validateOptionalString(body.department_id, 'department_id', errors, { max: 64 })
    : null;
  const posterFileId = body.poster_file_id
    ? validateOptionalString(body.poster_file_id, 'poster_file_id', errors, { max: 64 })
    : null;
  const startTime = validateIsoDate(body.start_time, 'start_time', errors, { required: true });
  const endTime = validateIsoDate(body.end_time, 'end_time', errors, { required: true });
  const registrationDeadline = validateIsoDate(body.registration_deadline, 'registration_deadline', errors);
  const maxCapacity = validateOptionalPositiveInt(body.max_capacity, 'max_capacity', errors);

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
    status,
    departmentId,
    posterFileId,
    startTime,
    endTime,
    registrationDeadline,
    maxCapacity,
  };
}

export function validateBroadcastNotificationInput(body = {}) {
  const errors = {};
  const title = validateRequiredString(body.title, 'title', errors, { min: 3, max: 160 });
  const message = validateRequiredString(body.message, 'message', errors, { min: 3, max: 1000 });
  const type = validateEnum(body.type, NOTIFICATION_TYPES, 'type', errors, 'system');
  const priority = validateEnum(body.priority, ANNOUNCEMENT_PRIORITIES, 'priority', errors, 'normal');
  const targetRole = body.target_role
    ? validateEnum(body.target_role, ALL_ROLES, 'target_role', errors)
    : null;
  const departmentId = cleanString(body.department_id) || null;

  assertNoErrors(errors);
  return { title, message, type, priority, targetRole, departmentId };
}
