import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateEligibility } from '../src/utils/eligibility.js';
import { escapeCsvCell } from '../src/utils/csv.js';

const NOW = new Date('2026-12-15T12:00:00Z');

const BASE_STUDENT = {
  id: 'usr-stu-001',
  department_id: 'dept-cse-001',
  semester: 6,
  cgpa: 8.5,
  active_backlogs: 0,
};

const BASE_DRIVE = {
  id: 'drv-001',
  eligible_department_ids: JSON.stringify(['dept-cse-001', 'dept-ise-004']),
  eligible_semesters: JSON.stringify([6, 7]),
  min_cgpa: 8.0,
  max_backlogs: 0,
  status: 'open',
  application_deadline: '2026-12-25T23:59:59Z',
};

test('evaluateEligibility approves matching student profile', () => {
  const res = evaluateEligibility(BASE_STUDENT, BASE_DRIVE, NOW);
  assert.equal(res.isEligible, true);
  assert.deepEqual(res.reasons, []);
});

test('evaluateEligibility allows any branch or semester when arrays are empty', () => {
  const openDrive = {
    ...BASE_DRIVE,
    eligible_department_ids: '[]',
    eligible_semesters: '[]',
  };
  const mechStudent = {
    ...BASE_STUDENT,
    department_id: 'dept-me-003',
    semester: 4,
  };
  const res = evaluateEligibility(mechStudent, openDrive, NOW);
  assert.equal(res.isEligible, true);
});

test('evaluateEligibility flags incomplete student academic profile', () => {
  const res = evaluateEligibility(
    { id: 'usr-new', department_id: null, semester: 6, cgpa: null, active_backlogs: null },
    BASE_DRIVE,
    NOW
  );
  assert.equal(res.isEligible, false);
  assert.ok(res.reasons.some((r) => /department/i.test(r)));
  assert.ok(res.reasons.some((r) => /CGPA/i.test(r)));
  assert.ok(res.reasons.some((r) => /backlogs/i.test(r)));
});

test('evaluateEligibility rejects branch mismatch', () => {
  const res = evaluateEligibility(
    { ...BASE_STUDENT, department_id: 'dept-ece-002' },
    BASE_DRIVE,
    NOW
  );
  assert.equal(res.isEligible, false);
  assert.ok(res.reasons.some((r) => /department is not eligible/i.test(r)));
});

test('evaluateEligibility rejects semester mismatch', () => {
  const res = evaluateEligibility({ ...BASE_STUDENT, semester: 4 }, BASE_DRIVE, NOW);
  assert.equal(res.isEligible, false);
  assert.ok(res.reasons.some((r) => /Semester 6, 7 \(Yours: Sem 4\)/.test(r)));
});

test('evaluateEligibility rejects CGPA below threshold with exact values', () => {
  const res = evaluateEligibility({ ...BASE_STUDENT, cgpa: 7.4 }, BASE_DRIVE, NOW);
  assert.equal(res.isEligible, false);
  assert.ok(res.reasons.some((r) => r.includes('Requires CGPA >= 8.0 (Yours: 7.4)')));
});

test('evaluateEligibility rejects active backlogs exceeding limit', () => {
  const res = evaluateEligibility({ ...BASE_STUDENT, active_backlogs: 1 }, BASE_DRIVE, NOW);
  assert.equal(res.isEligible, false);
  assert.ok(res.reasons.some((r) => r.includes('Max 0 active backlogs allowed (Yours: 1)')));
});

test('evaluateEligibility rejects closed drive status', () => {
  const res = evaluateEligibility(BASE_STUDENT, { ...BASE_DRIVE, status: 'closed' }, NOW);
  assert.equal(res.isEligible, false);
  assert.ok(res.reasons.some((r) => /currently closed/i.test(r)));
});

test('evaluateEligibility rejects expired application deadline', () => {
  const res = evaluateEligibility(
    BASE_STUDENT,
    { ...BASE_DRIVE, application_deadline: '2026-12-10T23:59:59Z' },
    NOW
  );
  assert.equal(res.isEligible, false);
  assert.ok(res.reasons.some((r) => /deadline has passed/i.test(r)));
});

test('escapeCsvCell neutralizes spreadsheet formula injection prefixes', () => {
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('+1+2'), "'+1+2");
  assert.equal(escapeCsvCell('-10'), "'-10");
  assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
});
