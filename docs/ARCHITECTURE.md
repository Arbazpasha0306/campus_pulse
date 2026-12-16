# CampusPulse Architecture Blueprint

This document defines the modular architecture, request lifecycle, and environment configuration for **CampusPulse**, designed for zero-restructure deployment across **GitHub** (monorepo), **Vercel** (`client/`), and **Cloudflare Workers + D1 + R2** (`server/` + `database/`).

---

## 1. Repository & Layer Separation

```
CampusPulse/
├── client/        # React + Vite + Tailwind CSS SPA (Vercel Root: client/)
├── server/        # Cloudflare Workers + Hono REST API (Wrangler Root: server/)
├── database/      # Cloudflare D1 SQLite migrations & seed scripts
└── docs/          # Architecture, API, Database Schema, and Deployment docs
```

- **Frontend (`client/src/`)**: All UI components, pages, layouts, and HTTP calls stay inside `client/`. Zero database drivers or secrets exist in frontend code.
- **Backend (`server/src/`)**: All business logic, input validation, auth, RBAC, and Cloudflare D1/R2 bindings (`env.DB`, `env.STORAGE`) stay inside `server/`.
- **Database (`database/migrations/`)**: Versioned SQLite DDL migrations applied locally and remotely via Wrangler.

---

## 2. Five Core CampusPulse Modules Mapping

| Module | Client (`client/src/`) | Server (`server/src/`) | Database (`database/migrations/`) |
| :--- | :--- | :--- | :--- |
| **1. Announcements** | `pages/AnnouncementsPage.jsx`, `components/FileUploadField.jsx`, `services/api.js` (`announcementsApi`) | `routes/announcementRoutes.js`, `controllers/announcementController.js`, `services/notificationService.js`, `validators/schemas.js` | `0001_initial_schema.sql`: `announcements`, `notifications`, `files`, `departments` |
| **2. Events** | `pages/EventsPage.jsx`, `services/api.js` (`eventsApi`) | `routes/eventRoutes.js`, `controllers/eventController.js`, `services/notificationService.js`, `validators/schemas.js` | `0001_initial_schema.sql`: `events`, `event_registrations`, `files`, `notifications` |
| **3. Placements** | `pages/PlacementsPage.jsx`, `services/api.js` (placement notices & upcoming `placement_*` endpoints) | Phase 1 foundation via `announcements` (`category='placement'`); Phase 2+ dedicated `routes/placementRoutes.js`, `controllers/placementController.js`, `services/placementService.js` | Phase 1: `announcements` (`category = 'placement'`); Phase 2+ migration: `placement_drives`, `placement_applications` |
| **4. Timetable** | `pages/TimetablePage.jsx`, `services/api.js` (schedule & upcoming `timetable_*` endpoints) | Phase 2+ dedicated `routes/timetableRoutes.js`, `controllers/timetableController.js`, `validators/timetableValidator.js` | Phase 2+ migration: `timetable_slots`, `courses`, `room_allocations` linked to `departments(id)` |
| **5. AI Document Assistant** | `pages/AssistantPage.jsx`, `services/api.js` (document upload via `filesApi` + upcoming `assistant_*` endpoints) | `routes/fileRoutes.js`, `controllers/fileController.js`, `services/fileService.js` + Phase 2+ `routes/assistantRoutes.js`, `controllers/assistantController.js` | `0001_initial_schema.sql`: `files` (R2 metadata); Phase 2+ migration: `document_summaries`, `assistant_queries` |

> **Supporting Platform Modules**:
> - **Health & Telemetry**: `routes/healthRoutes.js` → `controllers/healthController.js` → `checkHealth()` in `client/src/services/api.js`.
> - **Auth, Users, Departments & Admin Studio**: `routes/authRoutes.js`, `routes/userRoutes.js`, `routes/departmentRoutes.js`, `routes/adminRoutes.js` backed by `users`, `sessions`, `departments`, `notification_preferences`, `audit_logs`, and `rate_limits`.

---

## 3. Request Flow Conventions

Every backend endpoint follows a strict unidirectional pipeline inside `server/src/`:

```
HTTP Request
   │
   ▼
[1. Global Middleware]   securityHeaders() → corsMiddleware() → requestLogger()
   │
   ▼
[2. Route Layer]         server/src/routes/*.js (binds HTTP verb + path + route middleware)
   │
   ▼
[3. Route Middleware]    rateLimit() / authenticate() / requireRoles('admin', 'faculty')
   │
   ▼
[4. Validator Layer]     server/src/validators/*.js (sanitizes & asserts input shape; throws AppError 400)
   │
   ▼
[5. Controller Layer]    server/src/controllers/*.js (orchestrates request/response, calls services/DB)
   │
   ▼
[6. Service & DB Layer]  server/src/services/*.js + env.DB.prepare(...).bind(...) / env.STORAGE
   │
   ▼
[7. Response Contract]   server/src/utils/response.js → { success, data, error, meta }
                         (Errors caught by global errorHandler middleware)
```

### Standard JSON Response Envelope

All API endpoints return a consistent JSON contract:

```json
{
  "success": true,
  "data": { },
  "error": null,
  "meta": null
}
```

On failure:

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error summary",
    "details": { }
  },
  "meta": null
}
```

---

## 4. Environment Variable Mapping (`client/` ↔ `server/`)

### Frontend (`client/.env.example` / Vercel Environment Variables)

| Variable | Local Value | Production Value | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8787` | `https://campuspulse-api.<subdomain>.workers.dev` | Base URL for `client/src/services/api.js` (also supports legacy `VITE_API_URL` fallback). |

### Backend (`server/.dev.vars.example` + `server/wrangler.toml`)

| Variable / Binding | Source (Local) | Source (Production) | Purpose |
| :--- | :--- | :--- | :--- |
| `DB` | Wrangler local D1 | `wrangler.toml` `[[d1_databases]]` | Cloudflare D1 SQLite database binding. |
| `STORAGE` | Wrangler local R2 | `wrangler.toml` `[[r2_buckets]]` | Private Cloudflare R2 object storage binding. |
| `ALLOWED_ORIGINS` | `server/.dev.vars` | `server/wrangler.toml` `[vars]` | Comma-separated CORS allowlist matching the local Vite origin (`http://localhost:5173`) and deployed Vercel origin. |
| `ENVIRONMENT` | `wrangler.toml` `[vars]` | `wrangler.toml` `[vars]` | Runtime environment label returned by `/api/health`. |
| `APP_NAME` | `wrangler.toml` `[vars]` | `wrangler.toml` `[vars]` | Service identifier (`CampusPulse`). |
| `JWT_SECRET` | `server/.dev.vars` | `wrangler secret put JWT_SECRET` | HMAC-SHA256 signing secret for access tokens. |
| `JWT_REFRESH_SECRET` | `server/.dev.vars` | `wrangler secret put JWT_REFRESH_SECRET` | HMAC-SHA256 signing secret for refresh tokens. |
