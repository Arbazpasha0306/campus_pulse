const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Parses an "HH:MM" string into minutes since midnight (0..1439), or null if invalid.
 */
export function parseHHMM(hhmm) {
  if (typeof hhmm !== 'string') return null;
  const match = HHMM_REGEX.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  return hours * 60 + minutes;
}

/**
 * Extracts local minutes since midnight for a Date in a given IANA timezone.
 */
export function getMinutesInTimezone(nowDate = new Date(), timezone = 'Asia/Kolkata') {
  const date = nowDate instanceof Date ? nowDate : new Date(nowDate);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date provided to quietHours helper');
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const hourPart = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const minutePart = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const hour = Number.parseInt(hourPart, 10) % 24;
    const minute = Number.parseInt(minutePart, 10);
    return hour * 60 + minute;
  } catch {
    return date.getUTCHours() * 60 + date.getUTCMinutes();
  }
}

/**
 * Determines whether `nowDate` falls inside the quiet-hours window [startHHMM, endHHMM).
 * Supports both same-day windows (e.g. 13:00-15:00) and overnight windows (e.g. 22:00-07:00).
 */
export function isWithinQuietHours(
  nowDate = new Date(),
  startHHMM = '22:00',
  endHHMM = '07:00',
  timezone = 'Asia/Kolkata'
) {
  const startMinutes = parseHHMM(startHHMM);
  const endMinutes = parseHHMM(endHHMM);
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) {
    return false;
  }

  const currentMinutes = getMinutesInTimezone(nowDate, timezone);

  if (startMinutes < endMinutes) {
    // Same-day window (e.g., 13:00 -> 15:00)
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }

  // Overnight window crossing midnight (e.g., 22:00 -> 07:00)
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}
