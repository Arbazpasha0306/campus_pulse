# CampusPulse Database Schema (Cloudflare D1 / SQLite)

CampusPulse uses **Cloudflare D1**, a serverless SQLite database. All tables are defined in [`database/migrations/0001_initial_schema.sql`](../database/migrations/0001_initial_schema.sql) with strict foreign keys, `CHECK` constraints, `UNIQUE` constraints, and composite indexes.

## Entity Relationship Summary

- `departments` 1 ──< `users` (`department_id`, `ON DELETE SET NULL`)
- `departments` 1 ──< `announcements` (`department_id`, `ON DELETE SET NULL`)
- `departments` 1 ──< `events` (`department_id`, `ON DELETE SET NULL`)
- `users` 1 ──< `sessions` (`user_id`, `ON DELETE CASCADE`)
- `users` 1 ──< `files` (`uploaded_by`, `ON DELETE CASCADE`)
- `users` 1 ──< `announcements` (`author_id`, `ON DELETE CASCADE`)
- `users` 1 ──< `events` (`organizer_id`, `ON DELETE CASCADE`)
- `users` 1 ──1 `notification_preferences` (`user_id`, `ON DELETE CASCADE`)
- `users` 1 ──< `notifications` (`user_id`, `ON DELETE CASCADE`)
- `events` 1 ──< `event_registrations` >── 1 `users` (`UNIQUE(event_id, user_id)`)

## Tables

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `departments` | Academic units | `id (PK)`, `name (UNIQUE)`, `code (UNIQUE)`, `head_name`, `contact_email` |
| `users` | Campus accounts | `id (PK)`, `email (UNIQUE)`, `password_hash`, `role IN ('student','faculty','admin')`, `department_id (FK)`, `student_id_number (UNIQUE)`, `is_active` |
| `files` | Private R2 object metadata | `id (PK)`, `object_key (UNIQUE)`, `mime_type`, `size_bytes`, `category`, `uploaded_by (FK)`, `is_public` |
| `sessions` | Refresh token sessions | `id (PK)`, `user_id (FK)`, `refresh_token_hash (UNIQUE)`, `expires_at`, `revoked_at` |
| `announcements` | Notice board items | `id (PK)`, `category`, `priority`, `department_id (FK)`, `author_id (FK)`, `attachment_file_id (FK)`, `is_pinned`, `status` |
| `events` | Campus events | `id (PK)`, `category`, `department_id (FK)`, `organizer_id (FK)`, `poster_file_id (FK)`, `start_time`, `end_time`, `max_capacity`, `status` |
| `event_registrations` | Event RSVPs | `id (PK)`, `event_id (FK)`, `user_id (FK)`, `status`, `UNIQUE(event_id, user_id)` |
| `notifications` | User alert inbox | `id (PK)`, `user_id (FK)`, `type`, `priority`, `reference_type`, `reference_id`, `is_read` |
| `notification_preferences` | Per-user alert rules | `user_id (PK, FK)`, `email_enabled`, `push_enabled`, `academic_alerts`, `event_reminders`, `emergency_alerts`, `department_only` |
| `audit_logs` | Security & admin audit trail | `id (PK)`, `actor_id (FK)`, `action`, `target_type`, `target_id`, `details`, `ip_address` |
| `rate_limits` | Fixed-window API throttling | `rate_key (PK)`, `request_count`, `window_expires_at` |

## Security & Query Practices

- All queries in `server/src/` use D1 prepared statements (`db.prepare(...).bind(...)`) to eliminate SQL injection.
- Passwords are stored exclusively as `pbkdf2_sha256$100000$<saltHex>$<hashHex>` generated via Web Crypto API.
- Refresh tokens are stored only as SHA-256 hashes inside `sessions`.
