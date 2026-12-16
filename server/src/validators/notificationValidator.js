import { assertNoErrors, validateBooleanFlag, validateRequiredString } from './common.js';
import { parseHHMM } from '../utils/quietHours.js';

export function validateNotificationPreferencesInput(body = {}) {
  const errors = {};

  const quietHoursStart = body.quiet_hours_start !== undefined
    ? String(body.quiet_hours_start).trim()
    : '22:00';
  const quietHoursEnd = body.quiet_hours_end !== undefined
    ? String(body.quiet_hours_end).trim()
    : '07:00';

  if (parseHHMM(quietHoursStart) === null) {
    errors.quiet_hours_start = 'quiet_hours_start must be in HH:MM (24-hour) format';
  }
  if (parseHHMM(quietHoursEnd) === null) {
    errors.quiet_hours_end = 'quiet_hours_end must be in HH:MM (24-hour) format';
  }

  let timezone = 'Asia/Kolkata';
  if (body.timezone !== undefined && body.timezone !== null && body.timezone !== '') {
    const tz = String(body.timezone).trim();
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz });
      timezone = tz;
    } catch {
      errors.timezone = 'timezone must be a valid IANA timezone (e.g., Asia/Kolkata)';
    }
  }

  assertNoErrors(errors);

  const eventAlerts = body.event_alerts_enabled !== undefined
    ? validateBooleanFlag(body.event_alerts_enabled, 1)
    : validateBooleanFlag(body.event_reminders, 1);

  return {
    club_alerts_enabled: validateBooleanFlag(body.club_alerts_enabled, 1),
    event_alerts_enabled: eventAlerts,
    placement_alerts_enabled: validateBooleanFlag(body.placement_alerts_enabled, 1),
    timetable_alerts_enabled: validateBooleanFlag(body.timetable_alerts_enabled, 1),
    push_enabled: validateBooleanFlag(body.push_enabled, 1),
    email_enabled: validateBooleanFlag(body.email_enabled, 1),
    quiet_hours_enabled: validateBooleanFlag(body.quiet_hours_enabled, 0),
    quiet_hours_start: quietHoursStart,
    quiet_hours_end: quietHoursEnd,
    timezone,
  };
}

export function validatePushSubscriptionInput(body = {}) {
  const errors = {};
  const endpoint = validateRequiredString(body.endpoint, 'endpoint', errors, { min: 10, max: 2048 });
  if (endpoint && !/^https:\/\//i.test(endpoint) && !/^http:\/\/(localhost|127\.0\.0\.1)/i.test(endpoint)) {
    errors.endpoint = 'endpoint must be a valid HTTPS push service URL';
  }

  const keys = body.keys || {};
  const p256dh = validateRequiredString(keys.p256dh ?? body.p256dh, 'p256dh', errors, { min: 10, max: 512 });
  const auth = validateRequiredString(keys.auth ?? body.auth, 'auth', errors, { min: 8, max: 256 });

  assertNoErrors(errors);
  return { endpoint, p256dh, auth };
}
