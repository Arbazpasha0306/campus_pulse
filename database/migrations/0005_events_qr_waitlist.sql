-- CampusPulse Phase 5 Migration: Events Atomic Capacity, Waitlists & Signed QR Check-In
-- Migration: 0005_events_qr_waitlist.sql
-- Engine: Cloudflare D1 (SQLite)

PRAGMA defer_foreign_keys = ON;

-- 1. Rebuild events table to expand categories/statuses and add club_name & registered_count
CREATE TABLE events_v2 (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'tech' CHECK (category IN ('tech', 'technical', 'cultural', 'workshop', 'sports', 'seminar', 'academic', 'other')),
  club_name TEXT NOT NULL DEFAULT '',
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  organizer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  poster_file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  registration_deadline TEXT,
  max_capacity INTEGER CHECK (max_capacity IS NULL OR max_capacity > 0),
  registered_count INTEGER NOT NULL DEFAULT 0 CHECK (registered_count >= 0),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'upcoming', 'ongoing', 'completed', 'cancelled')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO events_v2 (
  id, title, description, location, category, club_name, department_id, organizer_id,
  poster_file_id, start_time, end_time, registration_deadline, max_capacity,
  registered_count, status, created_at, updated_at
)
SELECT
  e.id,
  e.title,
  e.description,
  e.location,
  CASE WHEN e.category = 'technical' THEN 'tech' ELSE e.category END,
  '',
  e.department_id,
  e.organizer_id,
  e.poster_file_id,
  e.start_time,
  e.end_time,
  e.registration_deadline,
  e.max_capacity,
  (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id AND er.status IN ('registered', 'attended')),
  CASE WHEN e.status = 'upcoming' THEN 'published' ELSE e.status END,
  e.created_at,
  e.updated_at
FROM events e;

DROP TABLE events;
ALTER TABLE events_v2 RENAME TO events;

CREATE INDEX IF NOT EXISTS idx_events_status_start ON events(status, start_time ASC);
CREATE INDEX IF NOT EXISTS idx_events_department_id ON events(department_id);
CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);
CREATE INDEX IF NOT EXISTS idx_events_organizer_id ON events(organizer_id);

-- 2. Rebuild event_registrations table for waitlists, pass codes, and QR check-in
CREATE TABLE event_registrations_v2 (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'waitlisted', 'attended', 'cancelled')),
  notes TEXT NOT NULL DEFAULT '',
  qr_token TEXT,
  pass_code TEXT,
  checked_in_at TEXT,
  checked_in_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  registered_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (event_id, user_id)
);

INSERT INTO event_registrations_v2 (
  id, event_id, user_id, status, notes, registered_at, created_at, updated_at
)
SELECT
  id, event_id, user_id, status, notes, registered_at, registered_at, updated_at
FROM event_registrations;

DROP TABLE event_registrations;
ALTER TABLE event_registrations_v2 RENAME TO event_registrations;

CREATE INDEX IF NOT EXISTS idx_event_registrations_event_id
  ON event_registrations(event_id, status, registered_at ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_event_registrations_user_id
  ON event_registrations(user_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_event_registrations_pass_code
  ON event_registrations(pass_code)
  WHERE pass_code IS NOT NULL;
