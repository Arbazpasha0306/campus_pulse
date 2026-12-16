const BYDAY_MAP = {
  1: 'MO',
  2: 'TU',
  3: 'WE',
  4: 'TH',
  5: 'FR',
  6: 'SA',
};

function escapeIcsText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatUtcStamp(date = new Date()) {
  const iso = date.toISOString();
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function getIstParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const formatted = formatter.format(date); // YYYY-MM-DD
  const [y, m, d] = formatted.split('-').map(Number);
  return { y, m, d };
}

function nextWeekdayYmd(targetDayOfWeek, nowDate = new Date()) {
  const { y, m, d } = getIstParts(nowDate);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  // JS getUTCDay: 0=Sun..6=Sat; targetDayOfWeek: 1=Mon..6=Sat
  const currentDow = utcDate.getUTCDay();
  const delta = (targetDayOfWeek - currentDow + 7) % 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + delta);
  const yy = utcDate.getUTCFullYear();
  const mm = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function formatDateCompact(ymd) {
  return String(ymd || '').replace(/-/g, '');
}

function addOneDayCompact(ymd) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function formatTimeCompact(hhmm) {
  const [hh, mm] = String(hhmm || '09:00').split(':');
  return `${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`;
}

/**
 * Generates a pure RFC-5545 .ics calendar string for recurring weekly timetable_slots
 * and single/multi-day academic_calendar_events (Workers-safe, CRLF line endings).
 */
export function generateTimetableIcs({
  slots = [],
  calendarEvents = [],
  calendarName = 'CampusPulse Academic Schedule',
  nowDate = new Date(),
} = {}) {
  const dtStamp = formatUtcStamp(nowDate);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CampusPulse//Academic Timetable//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Asia/Kolkata',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Kolkata',
    'X-LIC-LOCATION:Asia/Kolkata',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0530',
    'TZOFFSETTO:+0530',
    'TZNAME:IST',
    'DTSTART:19700101T000000',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  for (const slot of slots) {
    if (!slot || slot.status === 'cancelled') continue;
    const byDay = BYDAY_MAP[Number(slot.day_of_week)];
    if (!byDay) continue;

    const startTime = slot.override_start_time || slot.start_time;
    const endTime = slot.override_end_time || slot.end_time;
    const room = slot.override_room || slot.room || '';
    const dateYmd = nextWeekdayYmd(Number(slot.day_of_week), nowDate);

    const descParts = [
      `Type: ${slot.slot_type || 'lecture'}`,
      slot.faculty_name ? `Faculty: ${slot.faculty_name}` : '',
      slot.elective_group ? `Elective Group: ${slot.elective_group}` : '',
      slot.status === 'rescheduled' && slot.override_reason
        ? `Update Note: ${slot.override_reason}`
        : '',
    ].filter(Boolean);

    lines.push(
      'BEGIN:VEVENT',
      `UID:slot-${slot.id}@campuspulse.edu`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;TZID=Asia/Kolkata:${dateYmd}T${formatTimeCompact(startTime)}`,
      `DTEND;TZID=Asia/Kolkata:${dateYmd}T${formatTimeCompact(endTime)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
      `SUMMARY:${escapeIcsText(`${slot.subject_code} ${slot.subject_name}`)}`,
      `LOCATION:${escapeIcsText(room)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join(' | '))}`,
      'END:VEVENT'
    );
  }

  for (const ev of calendarEvents) {
    if (!ev || !ev.start_date) continue;
    const startCompact = formatDateCompact(ev.start_date);
    const endCompact = addOneDayCompact(ev.end_date || ev.start_date);
    const typeLabel = String(ev.event_type || 'academic').toUpperCase();

    lines.push(
      'BEGIN:VEVENT',
      `UID:cal-${ev.id}@campuspulse.edu`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endCompact}`,
      `SUMMARY:${escapeIcsText(`[${typeLabel}] ${ev.title}`)}`,
      `DESCRIPTION:${escapeIcsText(ev.description || '')}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR', '');
  return lines.join('\r\n');
}
