-- CampusPulse Phase 8 Migration: AI-Powered College Document Assistant & Hybrid RAG
-- Migration: 0008_ai_document_assistant.sql
-- Engine: Cloudflare D1 (SQLite)

PRAGMA defer_foreign_keys = ON;

-- 1. Rebuild college_documents with Phase 8 metadata & active/archived lifecycle
CREATE TABLE college_documents_v2 (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN (
    'exam_policy',
    'syllabus',
    'fees',
    'hostel',
    'academic_rules',
    'placement_policy',
    'other'
  )),
  academic_year TEXT NOT NULL DEFAULT '2026-27',
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  file_name TEXT NOT NULL DEFAULT '',
  page_count INTEGER NOT NULL DEFAULT 1 CHECK (page_count >= 0),
  chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (chunk_count >= 0),
  summary TEXT NOT NULL DEFAULT '',
  uploaded_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO college_documents_v2 (
  id, title, category, academic_year, department_id, file_id, status,
  file_name, page_count, chunk_count, summary, uploaded_by, created_at, updated_at
)
SELECT
  id,
  title,
  CASE category
    WHEN 'exam_schedule' THEN 'exam_policy'
    WHEN 'handbook' THEN 'academic_rules'
    WHEN 'circular' THEN 'other'
    WHEN 'syllabus' THEN 'syllabus'
    WHEN 'placement_policy' THEN 'placement_policy'
    ELSE 'other'
  END,
  '2026-27',
  department_id,
  file_id,
  CASE status
    WHEN 'failed' THEN 'archived'
    ELSE 'active'
  END,
  '',
  1,
  0,
  summary,
  uploaded_by,
  created_at,
  updated_at
FROM college_documents;

DROP TABLE college_documents;
ALTER TABLE college_documents_v2 RENAME TO college_documents;

CREATE INDEX IF NOT EXISTS idx_college_documents_status_year
  ON college_documents(status, academic_year);

CREATE INDEX IF NOT EXISTS idx_college_documents_dept
  ON college_documents(department_id, category);

-- 2. Rebuild document_chunks with page_number, embedding_json, and token_estimate
CREATE TABLE document_chunks_v2 (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES college_documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  page_number INTEGER NOT NULL DEFAULT 1 CHECK (page_number >= 1),
  content TEXT NOT NULL,
  embedding_json TEXT,
  token_estimate INTEGER NOT NULL DEFAULT 0 CHECK (token_estimate >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (document_id, chunk_index)
);

INSERT INTO document_chunks_v2 (
  id, document_id, chunk_index, page_number, content, embedding_json, token_estimate, created_at
)
SELECT
  id,
  document_id,
  chunk_index,
  1,
  content,
  NULL,
  token_count,
  created_at
FROM document_chunks;

DROP TABLE document_chunks;
ALTER TABLE document_chunks_v2 RENAME TO document_chunks;

CREATE INDEX IF NOT EXISTS idx_document_chunks_doc_page
  ON document_chunks(document_id, page_number);

-- 3. Assistant Query Logs (analytics & usage telemetry for Phase 9)
CREATE TABLE IF NOT EXISTS assistant_query_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  topic_tag TEXT NOT NULL DEFAULT 'general',
  cited_document_ids TEXT NOT NULL DEFAULT '[]',
  was_answered INTEGER NOT NULL DEFAULT 0 CHECK (was_answered IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_assistant_logs_created
  ON assistant_query_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_assistant_logs_user
  ON assistant_query_logs(user_id, created_at DESC);
