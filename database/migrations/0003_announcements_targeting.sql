-- CampusPulse Phase 3 Migration: Targeted Announcements & Read Receipts
-- Migration: 0003_announcements_targeting.sql
-- Engine: Cloudflare D1 (SQLite)

-- 1. Add channel & targeting columns to announcements
ALTER TABLE announcements
  ADD COLUMN channel TEXT NOT NULL DEFAULT 'mandatory' CHECK (channel IN ('mandatory', 'club'));

ALTER TABLE announcements
  ADD COLUMN is_campus_wide INTEGER NOT NULL DEFAULT 1 CHECK (is_campus_wide IN (0, 1));

ALTER TABLE announcements
  ADD COLUMN target_department_ids TEXT NOT NULL DEFAULT '[]';

ALTER TABLE announcements
  ADD COLUMN target_semesters TEXT NOT NULL DEFAULT '[]';

-- Backfill targeting fields for any existing announcements
UPDATE announcements
SET
  is_campus_wide = CASE WHEN department_id IS NULL THEN 1 ELSE 0 END,
  target_department_ids = CASE
    WHEN department_id IS NULL THEN '[]'
    ELSE '["' || department_id || '"]'
  END;

CREATE INDEX IF NOT EXISTS idx_announcements_channel_pinned
  ON announcements(channel, status, is_pinned DESC, created_at DESC);

-- 2. Announcement Read Receipts
CREATE TABLE IF NOT EXISTS announcement_reads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  announcement_id TEXT NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  read_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, announcement_id)
);

CREATE INDEX IF NOT EXISTS idx_announcement_reads_user
  ON announcement_reads(user_id, announcement_id);

CREATE INDEX IF NOT EXISTS idx_announcement_reads_announcement
  ON announcement_reads(announcement_id);
