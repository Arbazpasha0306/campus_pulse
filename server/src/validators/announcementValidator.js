import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_PRIORITIES,
  ANNOUNCEMENT_STATUSES,
} from '../config/constants.js';
import {
  assertNoErrors,
  validateBooleanFlag,
  validateEnum,
  validateIsoDate,
  validateOptionalString,
  validateRequiredString,
} from './common.js';

export const ANNOUNCEMENT_CHANNELS = ['mandatory', 'club'];

export function validateAnnouncementPayload(body = {}, { partial = false } = {}) {
  const errors = {};

  const rawBody = body.body !== undefined ? body.body : body.content;

  const title = !partial || body.title !== undefined
    ? validateRequiredString(body.title, 'title', errors, { min: 3, max: 200 })
    : undefined;

  const content = !partial || rawBody !== undefined
    ? validateRequiredString(rawBody, 'body', errors, { min: 10, max: 10000 })
    : undefined;

  const rawSummary = body.summary !== undefined
    ? validateOptionalString(body.summary, 'summary', errors, { max: 300 })
    : undefined;

  const summary =
    rawSummary !== undefined
      ? (rawSummary || (content ? content.slice(0, 160).replace(/\s+/g, ' ').trim() : ''))
      : (!partial && content ? content.slice(0, 160).replace(/\s+/g, ' ').trim() : undefined);

  const channel = !partial || body.channel !== undefined
    ? validateEnum(body.channel, ANNOUNCEMENT_CHANNELS, 'channel', errors, 'mandatory')
    : undefined;

  const priority = !partial || body.priority !== undefined
    ? validateEnum(body.priority, ANNOUNCEMENT_PRIORITIES, 'priority', errors, 'normal')
    : undefined;

  const category = !partial || body.category !== undefined
    ? validateEnum(
        body.category,
        ANNOUNCEMENT_CATEGORIES,
        'category',
        errors,
        channel === 'club' ? 'event' : 'academic'
      )
    : undefined;

  const status = !partial || body.status !== undefined
    ? validateEnum(body.status, ANNOUNCEMENT_STATUSES, 'status', errors, 'published')
    : undefined;

  let targetDepartmentIds;
  if (
    !partial ||
    body.target_department_ids !== undefined ||
    body.target_department_id !== undefined ||
    body.department_id !== undefined
  ) {
    if (Array.isArray(body.target_department_ids)) {
      targetDepartmentIds = body.target_department_ids
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter(Boolean);
    } else if (typeof body.target_department_id === 'string' && body.target_department_id.trim()) {
      targetDepartmentIds = [body.target_department_id.trim()];
    } else if (typeof body.department_id === 'string' && body.department_id.trim()) {
      targetDepartmentIds = [body.department_id.trim()];
    } else {
      targetDepartmentIds = [];
    }
  }

  let targetSemesters;
  if (!partial || body.target_semesters !== undefined) {
    if (Array.isArray(body.target_semesters)) {
      targetSemesters = [];
      for (const sem of body.target_semesters) {
        const parsed = Number(sem);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
          errors.target_semesters = 'Each target semester must be an integer between 1 and 12';
          break;
        }
        if (!targetSemesters.includes(parsed)) targetSemesters.push(parsed);
      }
      targetSemesters.sort((a, b) => a - b);
    } else if (body.target_semesters === undefined || body.target_semesters === null) {
      targetSemesters = [];
    } else {
      errors.target_semesters = 'target_semesters must be an array of integers';
    }
  }

  let isCampusWide;
  if (!partial || body.is_campus_wide !== undefined || targetDepartmentIds !== undefined) {
    if (body.is_campus_wide !== undefined) {
      isCampusWide = validateBooleanFlag(body.is_campus_wide, 1);
    } else if (targetDepartmentIds !== undefined) {
      isCampusWide = targetDepartmentIds.length === 0 ? 1 : 0;
    }
    if (isCampusWide === 1 && targetDepartmentIds !== undefined) {
      targetDepartmentIds = [];
      if (targetSemesters !== undefined) targetSemesters = [];
    }
    if (isCampusWide === 0 && targetDepartmentIds !== undefined && targetDepartmentIds.length === 0) {
      errors.target_department_ids = 'Select at least one target department or mark as All Campus';
    }
  }

  const attachmentFileId = body.attachment_file_id !== undefined
    ? (body.attachment_file_id
        ? validateOptionalString(body.attachment_file_id, 'attachment_file_id', errors, { max: 64 })
        : null)
    : (!partial ? null : undefined);

  const isPinned = !partial || body.is_pinned !== undefined
    ? validateBooleanFlag(body.is_pinned, 0)
    : undefined;

  const expiresAt = !partial || body.expires_at !== undefined
    ? validateIsoDate(body.expires_at, 'expires_at', errors)
    : undefined;

  assertNoErrors(errors);

  return {
    title,
    content,
    summary,
    channel,
    priority,
    category,
    status,
    isCampusWide,
    targetDepartmentIds,
    departmentId: targetDepartmentIds ? (targetDepartmentIds[0] || null) : undefined,
    targetSemesters,
    attachmentFileId,
    isPinned,
    expiresAt,
  };
}
