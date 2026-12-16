-- CampusPulse Phase 9 Migration: Admin Analytics Indexes & Audit Metadata
-- Migration: 0009_admin_analytics_indexes.sql
-- Engine: Cloudflare D1 (SQLite)

ALTER TABLE audit_logs ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_audit_logs_target
  ON audit_logs(target_type, target_id);

CREATE INDEX IF NOT EXISTS idx_assistant_logs_answered
  ON assistant_query_logs(was_answered, topic_tag, created_at DESC);
