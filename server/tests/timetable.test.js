import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSlotDiff } from '../src/utils/timetableDiff.js';
import { generateTimetableIcs } from '../src/utils/icsGenerator.js';

const SAMPLE_SLOT = {
  id: 'tt-001',
  day_of_week: 1,
  start_time: '09:00',
  end_time: '10:00',
  subject_code: 'CS501',
  subject_name: 'Operating Systems',
  room: 'LH-201',
  faculty_name: 'Dr. Meera Nair',
  slot_type: 'lecture',
  status: 'scheduled',
  override_room: null,
  override_start_time: null,
  override_end_time: null,
  override_reason: null,
};

test('computeSlotDiff summarizes room_swap cleanly', () => {
  const diff = computeSlotDiff(SAMPLE_SLOT, {
    action: 'room_swap',
    override_room: 'Lab-3B',
    reason: 'Projector repair',
  });
  assert.equal(diff.hasChanges, true);
  assert.equal(diff.changeType, 'room_swap');
  assert.equal(diff.summary, 'CS501 Operating Systems moved from LH-201 to Lab-3B');
  assert.deepEqual(diff.previousValues, { room: 'LH-201' });
  assert.deepEqual(diff.newValues, { room: 'Lab-3B' });
});

test('computeSlotDiff summarizes rescheduled time changes cleanly', () => {
  const diff = computeSlotDiff(
    { ...SAMPLE_SLOT, subject_code: 'CS503', subject_name: 'DBMS', start_time: '10:00', end_time: '11:00' },
    {
      action: 'rescheduled',
      override_start_time: '14:00',
      override_end_time: '15:00',
      reason: 'Guest seminar overlap',
    }
  );
  assert.equal(diff.hasChanges, true);
  assert.equal(diff.changeType, 'rescheduled');
  assert.equal(diff.summary, 'CS503 DBMS rescheduled from 10:00–11:00 to 14:00–15:00');
});

test('computeSlotDiff summarizes cancelled class with reason', () => {
  const diff = computeSlotDiff(
    { ...SAMPLE_SLOT, subject_code: 'CS502', subject_name: 'Networks' },
    {
      action: 'cancelled',
      reason: 'Faculty on exam duty',
    }
  );
  assert.equal(diff.hasChanges, true);
  assert.equal(diff.changeType, 'cancelled');
  assert.equal(diff.summary, 'CS502 Networks cancelled — Faculty on exam duty');
});

test('computeSlotDiff detects no-op room swap', () => {
  const diff = computeSlotDiff(SAMPLE_SLOT, {
    action: 'room_swap',
    override_room: 'LH-201',
    reason: 'Same room',
  });
  assert.equal(diff.hasChanges, false);
});

test('generateTimetableIcs creates RFC-5545 calendar with weekly RRULE, escapes, and skips cancelled slots', () => {
  const ics = generateTimetableIcs({
    slots: [
      SAMPLE_SLOT,
      {
        ...SAMPLE_SLOT,
        id: 'tt-002',
        day_of_week: 3,
        subject_code: 'CS502',
        subject_name: 'Networks, Security; Lab',
        status: 'cancelled',
      },
      {
        ...SAMPLE_SLOT,
        id: 'tt-003',
        day_of_week: 2,
        subject_code: 'CS504',
        subject_name: 'Cloud, Edge; Ops',
        status: 'rescheduled',
        override_room: 'Lab-3B',
        override_reason: 'Maintenance',
      },
    ],
    calendarEvents: [
      {
        id: 'cal-001',
        title: 'Internal Assessment 1',
        event_type: 'exam',
        start_date: '2026-12-21',
        end_date: '2026-12-23',
        description: 'Bring ID card, calculator; no phones',
      },
    ],
    calendarName: 'CampusPulse (CSE • Sem 6 • Sec B)',
    nowDate: new Date('2026-12-16T04:00:00Z'),
  });

  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=MO\r\n'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=TU\r\n'));
  assert.ok(ics.includes('TZID=Asia/Kolkata:'));
  assert.ok(!ics.includes('UID:slot-tt-002@campuspulse.edu'), 'Cancelled slot should be excluded');
  assert.ok(ics.includes('LOCATION:Lab-3B\r\n'));
  assert.ok(ics.includes('SUMMARY:CS504 Cloud\\, Edge\\; Ops\r\n'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261221\r\n'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20261224\r\n'));
});
