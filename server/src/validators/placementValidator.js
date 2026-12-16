import {
  assertNoErrors,
  cleanString,
  validateEnum,
  validateIsoDate,
  validateOptionalString,
  validateRequiredString,
} from './common.js';

export const PLACEMENT_JOB_TYPES = ['full_time', 'internship', 'intern_to_fte'];
export const PLACEMENT_DRIVE_STATUSES = ['open', 'closed', 'completed', 'cancelled', 'draft'];
export const PLACEMENT_APPLICATION_STAGES = [
  'applied',
  'shortlisted',
  'interview',
  'selected',
  'rejected',
];

function validateOptionalHttpUrl(value, field, errors) {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  const str = cleanString(value);
  if (!str) return '';
  if (str.length > 500) {
    errors[field] = `${field} must be at most 500 characters`;
    return '';
  }
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      errors[field] = `${field} must use http:// or https://`;
      return '';
    }
    return str;
  } catch {
    errors[field] = `${field} must be a valid http:// or https:// URL`;
    return '';
  }
}

function validateStringArray(value, field, errors, { maxItems = 50, maxLen = 64 } = {}) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    errors[field] = `${field} must be an array`;
    return [];
  }
  if (value.length > maxItems) {
    errors[field] = `${field} cannot exceed ${maxItems} items`;
    return [];
  }
  const cleaned = [];
  for (const item of value) {
    const s = cleanString(item);
    if (s) {
      if (s.length > maxLen) {
        errors[field] = `Each item in ${field} must be at most ${maxLen} characters`;
        return [];
      }
      if (!cleaned.includes(s)) cleaned.push(s);
    }
  }
  return cleaned;
}

function validateSemesterArray(value, field, errors) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    errors[field] = `${field} must be an array of semesters`;
    return [];
  }
  const cleaned = [];
  for (const item of value) {
    const num = Number(item);
    if (!Number.isInteger(num) || num < 1 || num > 12) {
      errors[field] = `${field} must contain semester numbers between 1 and 12`;
      return [];
    }
    if (!cleaned.includes(num)) cleaned.push(num);
  }
  return cleaned.sort((a, b) => a - b);
}

export function validateDrivePayload(body = {}, { partial = false } = {}) {
  const errors = {};

  const companyName =
    !partial || body.company_name !== undefined
      ? validateRequiredString(body.company_name, 'company_name', errors, { min: 2, max: 160 })
      : undefined;

  const roleTitle =
    !partial || body.role_title !== undefined
      ? validateRequiredString(body.role_title, 'role_title', errors, { min: 2, max: 160 })
      : undefined;

  const jobType =
    !partial || body.job_type !== undefined
      ? validateEnum(body.job_type, PLACEMENT_JOB_TYPES, 'job_type', errors, 'full_time')
      : undefined;

  const packageLpa =
    !partial || body.package_lpa !== undefined
      ? validateOptionalString(body.package_lpa, 'package_lpa', errors, { max: 60 })
      : undefined;

  const stipendMonthly =
    !partial || body.stipend_monthly !== undefined
      ? validateOptionalString(body.stipend_monthly, 'stipend_monthly', errors, { max: 60 })
      : undefined;

  const location =
    !partial || body.location !== undefined
      ? validateOptionalString(body.location, 'location', errors, { max: 160 })
      : undefined;

  const description =
    !partial || body.description !== undefined
      ? validateOptionalString(body.description, 'description', errors, { max: 10000 })
      : undefined;

  const eligibleDepartmentIds =
    !partial || body.eligible_department_ids !== undefined
      ? validateStringArray(body.eligible_department_ids, 'eligible_department_ids', errors)
      : undefined;

  const eligibleSemesters =
    !partial || body.eligible_semesters !== undefined
      ? validateSemesterArray(body.eligible_semesters, 'eligible_semesters', errors)
      : undefined;

  const rawMinCgpa = body.min_cgpa !== undefined ? body.min_cgpa : body.eligibility_cgpa;
  let minCgpa;
  if (!partial || rawMinCgpa !== undefined) {
    if (rawMinCgpa === undefined || rawMinCgpa === null || rawMinCgpa === '') {
      minCgpa = 0;
    } else {
      const parsed = Number(rawMinCgpa);
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 10) {
        errors.min_cgpa = 'min_cgpa must be between 0 and 10';
      } else {
        minCgpa = Number(parsed.toFixed(2));
      }
    }
  }

  let maxBacklogs;
  if (!partial || body.max_backlogs !== undefined) {
    if (body.max_backlogs === undefined || body.max_backlogs === null || body.max_backlogs === '') {
      maxBacklogs = 0;
    } else {
      const parsed = Number(body.max_backlogs);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 50) {
        errors.max_backlogs = 'max_backlogs must be a whole number >= 0';
      } else {
        maxBacklogs = parsed;
      }
    }
  }

  const applicationDeadline =
    !partial || body.application_deadline !== undefined
      ? validateIsoDate(body.application_deadline, 'application_deadline', errors, {
          required: !partial,
        })
      : undefined;

  const driveDate =
    !partial || body.drive_date !== undefined
      ? body.drive_date
        ? validateIsoDate(body.drive_date, 'drive_date', errors)
        : null
      : undefined;

  const externalApplyUrl =
    !partial || body.external_apply_url !== undefined
      ? validateOptionalHttpUrl(body.external_apply_url, 'external_apply_url', errors)
      : undefined;

  const status =
    !partial || body.status !== undefined
      ? validateEnum(body.status, PLACEMENT_DRIVE_STATUSES, 'status', errors, 'open')
      : undefined;

  assertNoErrors(errors);

  return {
    companyName,
    roleTitle,
    jobType,
    packageLpa,
    stipendMonthly,
    location,
    description,
    eligibleDepartmentIds,
    eligibleSemesters,
    minCgpa,
    maxBacklogs,
    applicationDeadline,
    driveDate,
    externalApplyUrl,
    status,
  };
}

export function validateApplyPayload(body = {}) {
  const errors = {};
  const rawResumeUrl = body.resume_url !== undefined ? body.resume_url : body.resumeUrl;
  const resumeUrl =
    rawResumeUrl !== undefined
      ? validateOptionalHttpUrl(rawResumeUrl, 'resume_url', errors)
      : undefined;

  assertNoErrors(errors);
  return { resumeUrl };
}

export function validateBulkStagePayload(body = {}) {
  const errors = {};
  const rawIds = body.applicationIds !== undefined ? body.applicationIds : body.application_ids;
  const applicationIds = validateStringArray(rawIds, 'applicationIds', errors, {
    maxItems: 200,
    maxLen: 64,
  });

  if (!errors.applicationIds && applicationIds.length === 0) {
    errors.applicationIds = 'Select at least one application to update';
  }

  const stage = validateEnum(body.stage, PLACEMENT_APPLICATION_STAGES, 'stage', errors);
  if (!stage && !errors.stage) {
    errors.stage = 'stage is required';
  }

  const remarks =
    body.remarks !== undefined
      ? validateOptionalString(body.remarks, 'remarks', errors, { max: 500 })
      : '';

  assertNoErrors(errors);
  return { applicationIds, stage, remarks };
}
