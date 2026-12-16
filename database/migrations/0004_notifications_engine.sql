-- CampusPulse Phase 4 Migration: Notifications Engine, Quiet Hours & Preferences
-- Migration: 0004_notifications_engine.sql
-- Engine: Cloudflare D1 (SQLite)

PRAGMA defer_foreign_keys = ON;

-- 1. Rebuild notifications table to support Phase 4 types, channel, body, and link_url
CREATE TABLE notifications_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'system' CHECK (type IN ('announcement', 'event', 'placement', 'timetable', 'system', 'reminder', 'department')),
  channel TEXT NOT NULL DEFAULT 'general' CHECK (channel IN ('mandatory', 'club', 'general')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  reference_type TEXT,
  reference_id TEXT,
  link_url TEXT NOT NULL DEFAULT '',
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO notifications_v2 (
  id, user_id, title, message, body, type, channel, priority,
  reference_type, reference_id, link_url, is_read, read_at, created_at
)
SELECT
  id,
  user_id,
  title,
  message,
  message,
  type,
  CASE
    WHEN priority = 'urgent' THEN 'mandatory'
    WHEN type IN ('announcement', 'department') THEN 'mandatory'
    ELSE 'general'
  END,
  priority,
  reference_type,
  reference_id,
  CASE
    WHEN reference_type = 'announcement' AND reference_id IS NOT NULL THEN '/announcements?open=' || reference_id
    WHEN reference_type = 'event' AND reference_id IS NOT NULL THEN '/events'
    ELSE '/'
  END,
  is_read,
  read_at,
  created_at
FROM notifications;

DROP TABLE notifications;
ALTER TABLE notifications_v2 RENAME TO notifications;

CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created
  ON notifications(user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_type
  ON notifications(type);

-- 2. Extend notification_preferences with granular Phase 4 category & quiet-hours controls
ALTER TABLE notification_preferences
  ADD COLUMN club_alerts_enabled INTEGER NOT NULL DEFAULT 1 CHECK (club_alerts_enabled IN (0, 1));

ALTER TABLE notification_preferences
  ADD COLUMN event_alerts_enabled INTEGER NOT NULL DEFAULT 1 CHECK (event_alerts_enabled IN (0, 1));

ALTER TABLE notification_preferences
  ADD COLUMN placement_alerts_enabled INTEGER NOT NULL DEFAULT 1 CHECK (placement_alerts_enabled IN (0, 1));

ALTER TABLE notification_preferences
  ADD COLUMN timetable_alerts_enabled INTEGER NOT NULL DEFAULT 1 CHECK (timetable_alerts_enabled IN (0, 1));

ALTER TABLE notification_preferences
  ADD COLUMN quiet_hours_enabled INTEGER NOT NULL DEFAULT 0 CHECK (quiet_hours_enabled IN (0, 1));

ALTER TABLE notification_preferences
  ADD COLUMN quiet_hours_start TEXT NOT NULL DEFAULT '22:00';

ALTER TABLE notification_preferences
  ADD COLUMN quiet_hours_end TEXT NOT NULL DEFAULT '07:00';

ALTER TABLE notification_preferences
  ADD COLUMN timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata';

UPDATE notification_preferences
SET event_alerts_enabled = event_reminders;
