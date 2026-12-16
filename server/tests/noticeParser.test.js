import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRawNoticeFallback } from '../src/utils/noticeParserFallback.js';

const DEPTS = [
  { id: 'dept-cse-001', code: 'CSE', name: 'Computer Science' },
  { id: 'dept-ece-002', code: 'ECE', name: 'Electronics' },
  { id: 'dept-me-003', code: 'ME', name: 'Mechanical' },
  { id: 'dept-ise-004', code: 'ISE', name: 'Information Science' },
];

const NOW = new Date('2026-12-16T05:00:00Z');

test('parseRawNoticeFallback extracts messy placement circular accurately', () => {
  const raw =
    'Urgent: Infosys hiring CSE & ISE Sem 7 students for Systems Engineer, 9.5 LPA, min 7.5 CGPA, 0 active backlogs, apply before 28 Dec 2026';
  const res = parseRawNoticeFallback(raw, { departments: DEPTS, nowDate: NOW });

  assert.equal(res.moduleType, 'placement');
  assert.equal(res.mode, 'local_fallback');
  assert.equal(res.placement.companyName, 'Infosys');
  assert.equal(res.placement.roleTitle, 'Systems Engineer');
  assert.equal(res.placement.packageLpa, '9.5 LPA');
  assert.equal(res.placement.minCgpa, 7.5);
  assert.equal(res.placement.maxBacklogs, 0);
  assert.deepEqual(res.placement.eligibleDepartmentCodes, ['CSE', 'ISE']);
  assert.deepEqual(res.placement.eligibleSemesters, [7]);
  assert.ok(res.placement.applicationDeadline.startsWith('2026-12-28'));
});

test('parseRawNoticeFallback extracts event workshop with venue and seat capacity', () => {
  const raw =
    'Cloud Native & Kubernetes Workshop organized by IEEE Student Chapter. Venue: Innovation Auditorium, 120 seats available, register by 29 Dec 2026.';
  const res = parseRawNoticeFallback(raw, { departments: DEPTS, nowDate: NOW });

  assert.equal(res.moduleType, 'event');
  assert.equal(res.event.category, 'workshop');
  assert.equal(res.event.venue, 'Innovation Auditorium');
  assert.equal(res.event.capacity, 120);
  assert.ok(res.event.startTime.startsWith('2026-12-29'));
});

test('parseRawNoticeFallback classifies mandatory academic circular with dept and semester', () => {
  const raw =
    'Mandatory Examination Circular: CIE-1 seating arrangement and hall ticket rules for CSE & ECE Sem 5 & 6 students starting 21 Dec 2026.';
  const res = parseRawNoticeFallback(raw, { departments: DEPTS, nowDate: NOW });

  assert.equal(res.moduleType, 'announcement');
  assert.equal(res.announcement.channel, 'mandatory');
  assert.equal(res.announcement.priority, 'urgent');
  assert.equal(res.announcement.category, 'exam');
  assert.equal(res.announcement.isCampusWide, false);
  assert.deepEqual(res.announcement.targetDepartmentCodes, ['CSE', 'ECE']);
  assert.deepEqual(res.announcement.targetSemesters, [5, 6]);
});
