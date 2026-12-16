export const ROLES = Object.freeze({
  STUDENT: 'student',
  CLUB_LEAD: 'club_lead',
  FACULTY: 'faculty',
  PLACEMENT_OFFICER: 'placement_officer',
  SUPER_ADMIN: 'super_admin',
});

export const ALL_ROLES = Object.values(ROLES);

export const STAFF_ROLES = Object.freeze([
  ROLES.CLUB_LEAD,
  ROLES.FACULTY,
  ROLES.PLACEMENT_OFFICER,
  ROLES.SUPER_ADMIN,
]);

export const ADMIN_ROLES = Object.freeze([ROLES.SUPER_ADMIN]);

export const TOKEN_CONFIG = Object.freeze({
  DEFAULT_ACCESS_TTL_SECONDS: 900,
  DEFAULT_REFRESH_TTL_SECONDS: 604800,
  AUTH_COOKIE_NAME: 'campuspulse_token',
});

export function hasRole(user, allowedRoles = []) {
  if (!user || !user.role) return false;
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) return true;
  return allowedRoles.includes(user.role);
}

export function isSuperAdmin(user) {
  return user?.role === ROLES.SUPER_ADMIN;
}

export function isStaffRole(role) {
  return STAFF_ROLES.includes(role);
}

export const ANNOUNCEMENT_CATEGORIES = [
  'academic',
  'exam',
  'event',
  'emergency',
  'general',
  'placement',
];

export const ANNOUNCEMENT_PRIORITIES = ['low', 'normal', 'high', 'urgent'];
export const ANNOUNCEMENT_STATUSES = ['draft', 'published', 'archived'];

export const EVENT_CATEGORIES = [
  'academic',
  'cultural',
  'technical',
  'sports',
  'workshop',
  'seminar',
  'other',
];

export const EVENT_STATUSES = ['upcoming', 'ongoing', 'completed', 'cancelled'];

export const NOTIFICATION_TYPES = [
  'announcement',
  'event',
  'system',
  'reminder',
  'department',
];

export const FILE_CATEGORIES = ['avatar', 'poster', 'attachment', 'document'];

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;
