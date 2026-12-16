import test from 'node:test';
import assert from 'node:assert/strict';
import { isWithinQuietHours, parseHHMM } from '../src/utils/quietHours.js';
import { evaluateDeliveryPolicy } from '../src/services/notificationService.js';

// Helper: construct a UTC Date that corresponds to the given Asia/Kolkata (UTC+05:30) wall time
function istDate(hour, minute) {
  const utcMinutes = hour * 60 + minute - (5 * 60 + 30);
  const d = new Date(Date.UTC(2026, 11, 15, 0, 0, 0));
  d.setUTCMinutes(utcMinutes);
  return d;
}

test('parseHHMM validates 24-hour times', () => {
  assert.equal(parseHHMM('00:00'), 0);
  assert.equal(parseHHMM('22:00'), 1320);
  assert.equal(parseHHMM('07:30'), 450);
  assert.equal(parseHHMM('24:00'), null);
  assert.equal(parseHHMM('invalid'), null);
});

test('isWithinQuietHours handles overnight 22:00-07:00 window and boundaries in Asia/Kolkata', () => {
  assert.equal(isWithinQuietHours(istDate(21, 59), '22:00', '07:00', 'Asia/Kolkata'), false);
  assert.equal(isWithinQuietHours(istDate(22, 0), '22:00', '07:00', 'Asia/Kolkata'), true);
  assert.equal(isWithinQuietHours(istDate(2, 15), '22:00', '07:00', 'Asia/Kolkata'), true);
  assert.equal(isWithinQuietHours(istDate(6, 59), '22:00', '07:00', 'Asia/Kolkata'), true);
  assert.equal(isWithinQuietHours(istDate(7, 0), '22:00', '07:00', 'Asia/Kolkata'), false);
});

test('isWithinQuietHours handles same-day 13:00-15:00 window and boundaries', () => {
  assert.equal(isWithinQuietHours(istDate(12, 59), '13:00', '15:00', 'Asia/Kolkata'), false);
  assert.equal(isWithinQuietHours(istDate(13, 0), '13:00', '15:00', 'Asia/Kolkata'), true);
  assert.equal(isWithinQuietHours(istDate(14, 45), '13:00', '15:00', 'Asia/Kolkata'), true);
  assert.equal(isWithinQuietHours(istDate(15, 0), '13:00', '15:00', 'Asia/Kolkata'), false);
  assert.equal(isWithinQuietHours(istDate(14, 0), '14:00', '14:00', 'Asia/Kolkata'), false);
});

test('evaluateDeliveryPolicy enforces mandatory/urgent override even with opt-outs and quiet hours', () => {
  const quietTime = istDate(23, 30); // 23:30 IST (inside 22:00-07:00)
  const prefs = {
    club_alerts_enabled: 0,
    event_alerts_enabled: 0,
    placement_alerts_enabled: 0,
    timetable_alerts_enabled: 0,
    push_enabled: 0,
    quiet_hours_enabled: 1,
    quiet_hours_start: '22:00',
    quiet_hours_end: '07:00',
    timezone: 'Asia/Kolkata',
  };

  // Mandatory channel overrides opt-outs & quiet hours
  const mandatoryDecision = evaluateDeliveryPolicy({
    type: 'announcement',
    channel: 'mandatory',
    priority: 'normal',
    prefs,
    nowDate: quietTime,
  });
  assert.deepEqual(mandatoryDecision, {
    inApp: true,
    push: true,
    suppressedByQuietHours: false,
  });

  // Urgent priority overrides opt-outs & quiet hours
  const urgentDecision = evaluateDeliveryPolicy({
    type: 'announcement',
    channel: 'club',
    priority: 'urgent',
    prefs,
    nowDate: quietTime,
  });
  assert.deepEqual(urgentDecision, {
    inApp: true,
    push: true,
    suppressedByQuietHours: false,
  });
});

test('evaluateDeliveryPolicy respects category opt-outs and suppresses Web Push during quiet hours', () => {
  const quietTime = istDate(23, 15);
  const daytime = istDate(11, 15);

  const optedOutClub = evaluateDeliveryPolicy({
    type: 'announcement',
    channel: 'club',
    priority: 'normal',
    prefs: { club_alerts_enabled: 0, push_enabled: 1, quiet_hours_enabled: 0 },
    nowDate: daytime,
  });
  assert.deepEqual(optedOutClub, {
    inApp: false,
    push: false,
    suppressedByQuietHours: false,
  });

  const quietClub = evaluateDeliveryPolicy({
    type: 'announcement',
    channel: 'club',
    priority: 'normal',
    prefs: {
      club_alerts_enabled: 1,
      push_enabled: 1,
      quiet_hours_enabled: 1,
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      timezone: 'Asia/Kolkata',
    },
    nowDate: quietTime,
  });
  assert.deepEqual(quietClub, {
    inApp: true,
    push: false,
    suppressedByQuietHours: true,
  });

  const dayClub = evaluateDeliveryPolicy({
    type: 'announcement',
    channel: 'club',
    priority: 'normal',
    prefs: {
      club_alerts_enabled: 1,
      push_enabled: 1,
      quiet_hours_enabled: 1,
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      timezone: 'Asia/Kolkata',
    },
    nowDate: daytime,
  });
  assert.deepEqual(dayClub, {
    inApp: true,
    push: true,
    suppressedByQuietHours: false,
  });
});
