import { ROLES } from '../config/constants.js';
import { evaluateEligibility } from '../utils/eligibility.js';
import { listAnnouncements } from './announcementService.js';

const IST_WEEKDAY_MAP = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: null,
};

function getIstWeekdayInt(nowDate = new Date()) {
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  }).format(nowDate);
  return IST_WEEKDAY_MAP[label] ?? null;
}

export async function getDashboardSummary(db, user) {
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayIso = todayStart.toISOString();
  const weekdayInt = getIstWeekdayInt();

  // 1. Targeted mandatory announcements & unread count
  const mandatoryFeed = await listAnnouncements(db, user, {
    scope: user.role === ROLES.STUDENT ? 'for_me' : 'all',
    channel: 'mandatory',
    page: 1,
    limit: 4,
  });

  // 2. Top 4 pinned/recent notices targeted to user (across both channels)
  const topFeed = await listAnnouncements(db, user, {
    scope: user.role === ROLES.STUDENT ? 'for_me' : 'all',
    channel: 'all',
    page: 1,
    limit: 4,
  });

  // 3. Today's announcements count
  const todayRow = await db.prepare(
    `SELECT COUNT(*) AS count
     FROM announcements
     WHERE status = 'published' AND COALESCE(published_at, created_at) >= ?`
  )
    .bind(todayIso)
    .first();

  // 4. Upcoming events count
  const eventsRow = await db.prepare(
    "SELECT COUNT(*) AS count FROM events WHERE status IN ('published', 'upcoming', 'ongoing')"
  ).first();

  // 5. Eligible placements count (reuses shared evaluateEligibility helper)
  let eligiblePlacementsCount = 0;
  let studentProfile = user;
  if (user.role === ROLES.STUDENT) {
    const freshStudent = await db
      .prepare(
        'SELECT id, department_id, semester, section, cgpa, active_backlogs FROM users WHERE id = ?'
      )
      .bind(user.id)
      .first();

    studentProfile = freshStudent || user;

    const { results: drives } = await db
      .prepare(
        `SELECT id, eligible_department_ids, eligible_semesters, min_cgpa, max_backlogs, status, application_deadline
         FROM placement_drives
         WHERE status = 'open'`
      )
      .all();

    eligiblePlacementsCount = (drives || []).filter(
      (drv) => evaluateEligibility(studentProfile, drv).isEligible
    ).length;
  } else {
    const drivesRow = await db
      .prepare("SELECT COUNT(*) AS count FROM placement_drives WHERE status = 'open'")
      .first();
    eligiblePlacementsCount = drivesRow?.count ?? 0;
  }

  // 6. Today's classes count (matches /timetable cohort & excludes cancelled slots)
  let todayClassesCount = 0;
  if (weekdayInt !== null) {
    if (user.role === ROLES.STUDENT && studentProfile.department_id && studentProfile.semester) {
      const sectionVal = String(studentProfile.section || '').trim().toUpperCase();
      const clsRow = sectionVal
        ? await db
            .prepare(
              `SELECT COUNT(*) AS count FROM timetable_slots
               WHERE day_of_week = ? AND department_id = ? AND semester = ?
                 AND UPPER(TRIM(section)) = ? AND status != 'cancelled'`
            )
            .bind(weekdayInt, studentProfile.department_id, Number(studentProfile.semester), sectionVal)
            .first()
        : await db
            .prepare(
              `SELECT COUNT(*) AS count FROM timetable_slots
               WHERE day_of_week = ? AND department_id = ? AND semester = ?
                 AND status != 'cancelled'`
            )
            .bind(weekdayInt, studentProfile.department_id, Number(studentProfile.semester))
            .first();
      todayClassesCount = clsRow?.count ?? 0;
    } else if (user.department_id) {
      const clsRow = await db
        .prepare(
          "SELECT COUNT(*) AS count FROM timetable_slots WHERE day_of_week = ? AND department_id = ? AND status != 'cancelled'"
        )
        .bind(weekdayInt, user.department_id)
        .first();
      todayClassesCount = clsRow?.count ?? 0;
    } else {
      const clsRow = await db
        .prepare("SELECT COUNT(*) AS count FROM timetable_slots WHERE day_of_week = ? AND status != 'cancelled'")
        .bind(weekdayInt)
        .first();
      todayClassesCount = clsRow?.count ?? 0;
    }
  }

  return {
    unreadMandatoryCount: mandatoryFeed.meta.unreadCounts.mandatory,
    unreadClubCount: mandatoryFeed.meta.unreadCounts.club,
    totalAnnouncementsToday: todayRow?.count ?? 0,
    upcomingEventsCount: eventsRow?.count ?? 0,
    eligiblePlacementsCount,
    todayClassesCount,
    topAnnouncements: topFeed.announcements,
  };
}
