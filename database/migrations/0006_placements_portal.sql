-- CampusPulse Phase 6 Migration: Placement Portal, Eligibility Engine & Stage Tracker
-- Migration: 0006_placements_portal.sql
-- Engine: Cloudflare D1 (SQLite)

PRAGMA defer_foreign_keys = ON;

-- 1. Rebuild placement_drives with full Phase 6 columns and status constraints
CREATE TABLE placement_drives_v2 (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  job_type TEXT NOT NULL DEFAULT 'full_time' CHECK (job_type IN ('full_time', 'internship', 'intern_to_fte')),
  package_lpa TEXT NOT NULL DEFAULT '',
  stipend_monthly TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  eligible_department_ids TEXT NOT NULL DEFAULT '[]',
  eligible_semesters TEXT NOT NULL DEFAULT '[]',
  min_cgpa REAL NOT NULL DEFAULT 0.0 CHECK (min_cgpa >= 0.0 AND min_cgpa <= 10.0),
  max_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (max_backlogs >= 0),
  application_deadline TEXT NOT NULL,
  drive_date TEXT,
  external_apply_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'completed', 'cancelled', 'draft')),
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO placement_drives_v2 (
  id, company_name, role_title, job_type, package_lpa, stipend_monthly, location, description,
  eligible_department_ids, eligible_semesters, min_cgpa, max_backlogs,
  application_deadline, drive_date, external_apply_url, status, created_by, created_at, updated_at
)
SELECT
  id,
  company_name,
  role_title,
  'full_time',
  package_lpa,
  '',
  location,
  description,
  '[]',
  '[]',
  eligibility_cgpa,
  max_backlogs,
  application_deadline,
  drive_date,
  '',
  status,
  created_by,
  created_at,
  updated_at
FROM placement_drives;

DROP TABLE placement_drives;
ALTER TABLE placement_drives_v2 RENAME TO placement_drives;

CREATE INDEX IF NOT EXISTS idx_placement_drives_status
  ON placement_drives(status, application_deadline ASC);

CREATE INDEX IF NOT EXISTS idx_placement_drives_created_by
  ON placement_drives(created_by);

-- 2. Rebuild placement_applications with stage, resume_url_snapshot, and remarks
CREATE TABLE placement_applications_v2 (
  id TEXT PRIMARY KEY,
  drive_id TEXT NOT NULL REFERENCES placement_drives(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'applied' CHECK (stage IN ('applied', 'shortlisted', 'interview', 'selected', 'rejected')),
  resume_url_snapshot TEXT NOT NULL DEFAULT '',
  remarks TEXT NOT NULL DEFAULT '',
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (drive_id, user_id)
);

INSERT INTO placement_applications_v2 (
  id, drive_id, user_id, stage, resume_url_snapshot, remarks, applied_at, updated_at
)
SELECT
  id,
  drive_id,
  user_id,
  CASE
    WHEN status IN ('applied', 'shortlisted', 'interview', 'selected', 'rejected') THEN status
    ELSE 'applied'
  END,
  resume_url,
  cover_note,
  applied_at,
  updated_at
FROM placement_applications;

DROP TABLE placement_applications;
ALTER TABLE placement_applications_v2 RENAME TO placement_applications;

CREATE INDEX IF NOT EXISTS idx_placement_apps_drive_stage
  ON placement_applications(drive_id, stage);

CREATE INDEX IF NOT EXISTS idx_placement_apps_user_id
  ON placement_applications(user_id);
