import {
  assertNoErrors,
  cleanString,
  validateEnum,
  validateOptionalString,
  validateRequiredString,
} from './common.js';

export const DOCUMENT_CATEGORIES = [
  'exam_policy',
  'syllabus',
  'fees',
  'hostel',
  'academic_rules',
  'placement_policy',
  'other',
];

export const DOCUMENT_STATUSES = ['active', 'archived'];

export function validateIngestDocumentPayload(body = {}) {
  const errors = {};

  const title = validateRequiredString(body.title, 'title', errors, { min: 3, max: 180 });
  const category = validateEnum(
    body.category,
    DOCUMENT_CATEGORIES,
    'category',
    errors,
    'other'
  );

  const academicYear =
    validateOptionalString(body.academic_year || body.academicYear, 'academic_year', errors, {
      max: 24,
    }) || '2026-27';

  const status = validateEnum(body.status, DOCUMENT_STATUSES, 'status', errors, 'active');

  const departmentId = body.department_id
    ? validateOptionalString(body.department_id, 'department_id', errors, { max: 64 })
    : null;

  const fileName = validateOptionalString(
    body.file_name || body.fileName,
    'file_name',
    errors,
    { max: 180 }
  );

  const summary = validateOptionalString(body.summary, 'summary', errors, { max: 600 });

  let pages = [];
  if (Array.isArray(body.pages) && body.pages.length > 0) {
    pages = body.pages
      .map((p, idx) => ({
        pageNumber: Math.max(1, Number.parseInt(p?.pageNumber ?? idx + 1, 10) || idx + 1),
        text: typeof p?.text === 'string' ? p.text.trim() : '',
      }))
      .filter((p) => p.text.length > 0);
  } else if (typeof body.rawText === 'string' && body.rawText.trim()) {
    pages = [{ pageNumber: 1, text: body.rawText.trim() }];
  }

  if (pages.length === 0) {
    errors.pages = 'Document text content (pages or rawText) cannot be empty';
  } else if (pages.length > 150) {
    errors.pages = 'Document cannot exceed 150 pages per upload';
  }

  assertNoErrors(errors);
  return {
    title,
    category,
    academicYear,
    status,
    departmentId,
    fileName,
    summary,
    pages,
  };
}

export function validateDocumentStatusPayload(body = {}) {
  const errors = {};
  const status = validateEnum(body.status, DOCUMENT_STATUSES, 'status', errors);
  if (!status && !errors.status) {
    errors.status = 'status must be active or archived';
  }
  assertNoErrors(errors);
  return { status };
}

export function validateAskPayload(body = {}) {
  const errors = {};
  const question = validateRequiredString(body.question, 'question', errors, {
    min: 3,
    max: 1000,
  });

  let category = '';
  if (body.category && body.category !== 'all') {
    category = validateEnum(body.category, DOCUMENT_CATEGORIES, 'category', errors);
  }

  let history = [];
  if (Array.isArray(body.history)) {
    history = body.history
      .slice(-4)
      .filter((h) => h && typeof h.content === 'string' && h.content.trim())
      .map((h) => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: cleanString(h.content).slice(0, 1500),
      }));
  }

  assertNoErrors(errors);
  return { question, category, history };
}
