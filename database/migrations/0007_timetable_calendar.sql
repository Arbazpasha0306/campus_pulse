-- CampusPulse Phase 7 Migration: Dynamic Timetable, Change Logs & Academic Calendar
-- Migration: 0007_timetable_calendar.sql
-- Engine: Cloudflare D1 (SQLite)

PRAGMA defer_foreign_keys = ON;

-- 1. Rebuild timetable_slots with Phase 7 columns (1=Mon..6=Sat, slot_type, elective_group, status, overrides)
CREATE TABLE timetable_slots_v2 (
  id TEXT PRIMARY KEY,
  department_id TEXT REFERENCES departments(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 12),
  section TEXT NOT NULL DEFAULT 'A',
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 1 AND day_of_week <= 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  faculty_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  faculty_name TEXT NOT NULL DEFAULT '',
  room TEXT NOT NULL DEFAULT '',
  slot_type TEXT NOT NULL DEFAULT 'lecture' CHECK (slot_type IN ('lecture', 'lab', 'tutorial', 'elective')),
  elective_group TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'rescheduled', 'cancelled')),
  override_room TEXT,
  override_start_time TEXT,
  override_end_time TEXT,
  override_date TEXT,
  override_reason TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO timetable_slots_v2 (
  id, department_id, semester, section, day_of_week, start_time, end_time,
  subject_code, subject_name, faculty_id, faculty_name, room, slot_type,
  elective_group, status, created_by, created_at, updated_at
)
SELECT
  id,
  department_id,
  semester,
  section,
  CASE day_of_week
    WHEN 'Monday' THEN 1
    WHEN 'Tuesday' THEN 2
    WHEN 'Wednesday' THEN 3
    WHEN 'Thursday' THEN 4
    WHEN 'Friday' THEN 5
    WHEN 'Saturday' THEN 6
    ELSE 1
  END,
  start_time,
  end_time,
  course_code,
  course_name,
  NULL,
  faculty_name,
  room_number,
  'lecture',
  NULL,
  'scheduled',
  created_by,
  created_at,
  updated_at
FROM timetable_slots;

DROP TABLE timetable_slots;
ALTER TABLE timetable_slots_v2 RENAME TO timetable_slots;

CREATE INDEX IF NOT EXISTS idx_timetable_slots_cohort
  ON timetable_slots(department_id, semester, section, day_of_week, start_time);

CREATE INDEX IF NOT EXISTS idx_timetable_slots_faculty
  ON timetable_slots(faculty_id, day_of_week);

-- 2. Rebuild timetable_change_logs with structured JSON diff payloads & summary
CREATE TABLE timetable_change_logs_v2 (
  id TEXT PRIMARY KEY,
  slot_id TEXT REFERENCES timetable_slots(id) ON DELETE CASCADE,
  changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('room_swap', 'rescheduled', 'cancelled', 'restored', 'created', 'updated')),
  previous_values TEXT NOT NULL DEFAULT '{}',
  new_values TEXT NOT NULL DEFAULT '{}',
  summary TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  effective_date TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO timetable_change_logs_v2 (
  id, slot_id, changed_by, change_type, previous_values, new_values, summary, reason, effective_date, created_at
)
SELECT
  id,
  slot_id,
  changed_by,
  change_type,
  '{}',
  '{}',
  COALESCE(new_summary, previous_summary, ''),
  reason,
  NULL,
  created_at
FROM timetable_change_logs;

DROP TABLE timetable_change_logs;
ALTER TABLE timetable_change_logs_v2 RENAME TO timetable_change_logs;

CREATE INDEX IF NOT EXISTS idx_timetable_logs_slot_created
  ON timetable_change_logs(slot_id, created_at DESC);

-- 3. Academic Calendar Events (exams, holidays, deadlines, milestones)
CREATE TABLE IF NOT EXISTS academic_calendar_events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'academic' CHECK (event_type IN ('exam', 'holiday', 'deadline', 'academic')),
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  semester INTEGER CHECK (semester IS NULL OR (semester >= 1 AND semester <= 12)),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_academic_calendar_dates
  ON academic_calendar_events(start_date ASC, end_date ASC);
