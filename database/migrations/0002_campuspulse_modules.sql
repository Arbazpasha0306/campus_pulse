-- CampusPulse Phase 2 Migration: Role Expansion, Student Academic Profile & Module Tables
-- Migration: 0002_campuspulse_modules.sql
-- Engine: Cloudflare D1 (SQLite)

PRAGMA defer_foreign_keys = ON;

-- 1. Rebuild users table to expand role enum and add student academic profile columns
CREATE TABLE users_v2 (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'club_lead', 'faculty', 'placement_officer', 'super_admin')),
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  student_id_number TEXT UNIQUE,
  avatar_file_id TEXT,
  phone TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  semester INTEGER CHECK (semester IS NULL OR (semester >= 1 AND semester <= 12)),
  section TEXT NOT NULL DEFAULT '',
  cgpa REAL CHECK (cgpa IS NULL OR (cgpa >= 0.0 AND cgpa <= 10.0)),
  active_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (active_backlogs >= 0),
  resume_url TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO users_v2 (
  id, email, password_hash, full_name, role, department_id, student_id_number,
  avatar_file_id, phone, bio, is_active, last_login_at, created_at, updated_at
)
SELECT
  id,
  email,
  password_hash,
  full_name,
  CASE
    WHEN role = 'admin' THEN 'super_admin'
    WHEN role IN ('student', 'club_lead', 'faculty', 'placement_officer', 'super_admin') THEN role
    ELSE 'student'
  END,
  department_id,
  student_id_number,
  avatar_file_id,
  phone,
  bio,
  is_active,
  last_login_at,
  created_at,
  updated_at
FROM users;

DROP TABLE users;
ALTER TABLE users_v2 RENAME TO users;

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_department_id ON users(department_id);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);

-- 2. Placement Drives
CREATE TABLE IF NOT EXISTS placement_drives (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  package_lpa TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  eligibility_cgpa REAL NOT NULL DEFAULT 0.0 CHECK (eligibility_cgpa >= 0.0 AND eligibility_cgpa <= 10.0),
  max_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (max_backlogs >= 0),
  eligible_departments TEXT NOT NULL DEFAULT 'ALL',
  application_deadline TEXT NOT NULL,
  drive_date TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'closed', 'completed')),
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_placement_drives_status ON placement_drives(status, application_deadline ASC);
CREATE INDEX IF NOT EXISTS idx_placement_drives_created_by ON placement_drives(created_by);

-- 3. Placement Applications
CREATE TABLE IF NOT EXISTS placement_applications (
  id TEXT PRIMARY KEY,
  drive_id TEXT NOT NULL REFERENCES placement_drives(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resume_url TEXT NOT NULL DEFAULT '',
  cover_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'shortlisted', 'interview', 'selected', 'rejected', 'withdrawn')),
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (drive_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_placement_apps_drive_id ON placement_applications(drive_id, status);
CREATE INDEX IF NOT EXISTS idx_placement_apps_user_id ON placement_applications(user_id);

-- 4. Timetable Slots
CREATE TABLE IF NOT EXISTS timetable_slots (
  id TEXT PRIMARY KEY,
  department_id TEXT REFERENCES departments(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 12),
  section TEXT NOT NULL DEFAULT 'A',
  day_of_week TEXT NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  faculty_name TEXT NOT NULL DEFAULT '',
  room_number TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_timetable_slots_dept_sem ON timetable_slots(department_id, semester, section, day_of_week);

-- 5. Timetable Change Logs
CREATE TABLE IF NOT EXISTS timetable_change_logs (
  id TEXT PRIMARY KEY,
  slot_id TEXT REFERENCES timetable_slots(id) ON DELETE SET NULL,
  changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('created', 'updated', 'rescheduled', 'cancelled')),
  reason TEXT NOT NULL DEFAULT '',
  previous_summary TEXT NOT NULL DEFAULT '',
  new_summary TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_timetable_logs_slot_id ON timetable_change_logs(slot_id);

-- 6. College Documents (for AI Document Assistant & R2 archive)
CREATE TABLE IF NOT EXISTS college_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'circular' CHECK (category IN ('syllabus', 'circular', 'handbook', 'exam_schedule', 'placement_policy', 'other')),
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  uploaded_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'indexed' CHECK (status IN ('pending', 'indexed', 'failed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_college_documents_dept ON college_documents(department_id, category);

-- 7. Document Chunks (RAG / Semantic Retrieval chunks)
CREATE TABLE IF NOT EXISTS document_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES college_documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  content TEXT NOT NULL,
  token_count INTEGER NOT NULL DEFAULT 0 CHECK (token_count >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_doc_id ON document_chunks(document_id);

-- 8. Notification Preferences (ensure exists)
CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email_enabled INTEGER NOT NULL DEFAULT 1 CHECK (email_enabled IN (0, 1)),
  push_enabled INTEGER NOT NULL DEFAULT 1 CHECK (push_enabled IN (0, 1)),
  academic_alerts INTEGER NOT NULL DEFAULT 1 CHECK (academic_alerts IN (0, 1)),
  event_reminders INTEGER NOT NULL DEFAULT 1 CHECK (event_reminders IN (0, 1)),
  emergency_alerts INTEGER NOT NULL DEFAULT 1 CHECK (emergency_alerts IN (0, 1)),
  department_only INTEGER NOT NULL DEFAULT 0 CHECK (department_only IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 9. Push Subscriptions (Web Push endpoints per user device)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON push_subscriptions(user_id, is_active);
