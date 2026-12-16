# CampusPulse Database (Cloudflare D1)

This directory contains the SQLite-compatible migrations and idempotent development seed data for Cloudflare D1.

## Structure

- `migrations/0001_initial_schema.sql` — Initial schema (departments, users, files, sessions, announcements, events, registrations, notifications, preferences, audit_logs, rate_limits).
- `migrations/0002_campuspulse_modules.sql` — Expands `users.role` (`student`, `club_lead`, `faculty`, `placement_officer`, `super_admin`), adds student academic columns (`semester`, `section`, `cgpa`, `active_backlogs`, `resume_url`), and adds module tables (`placement_drives`, `placement_applications`, `timetable_slots`, `timetable_change_logs`, `college_documents`, `document_chunks`, `push_subscriptions`).
- `seed.sql` — Idempotent (`INSERT OR IGNORE`) seed data for departments (`CSE`, `ECE`, `ME`, `ISE`), 5 role-based demo accounts, announcements, events, placement drives, timetable slots, documents, and notifications.

## Demo Accounts (`seed.sql`)

All seeded accounts share the development password: **`CampusPulse@2026`**

| Role | Email |
| :--- | :--- |
| `student` | `aarav.sharma@campuspulse.edu` |
| `club_lead` | `priya.patel@campuspulse.edu` |
| `faculty` | `meera.nair@campuspulse.edu` |
| `placement_officer` | `placement@campuspulse.edu` |
| `super_admin` | `admin@campuspulse.edu` |

## Commands (run from `server/`)

### Apply migrations locally
```bash
npx wrangler d1 migrations apply campuspulse-db --local
```

### Seed local database
```bash
npx wrangler d1 execute campuspulse-db --local --file=../database/seed.sql
```

### Apply migrations remotely (Production)
```bash
npx wrangler d1 migrations apply campuspulse-db --remote
```
