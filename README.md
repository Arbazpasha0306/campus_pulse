# CampusPulse — Smart College Notification & Campus Management Platform

CampusPulse is a production-ready, full-stack web platform built with a strictly separated architecture designed for **GitHub** (single monorepo), **Vercel** (React + Vite frontend in `client/`), and **Cloudflare** (Workers REST API in `server/`, D1 SQLite database in `database/`, and private R2 object storage).

## Architecture Overview

```
CampusPulse/
├── client/        # React + Vite + Tailwind CSS frontend (deploy to Vercel)
├── server/        # Cloudflare Workers + Hono REST API (deploy to Cloudflare Workers)
├── database/      # Cloudflare D1 SQLite migrations & seed data
└── docs/          # API, Database Schema, and Deployment guides
```

### Technology Stack

- **Frontend (`client/`)**: React 19, Vite, React Router, Axios, Tailwind CSS, Lucide Icons
- **Backend (`server/`)**: Cloudflare Workers, Hono, Web Crypto API (PBKDF2-SHA256 + HS256 JWT), D1-backed rate limiting
- **Database (`database/`)**: Cloudflare D1 (SQLite) with foreign keys, constraints, indexes, migrations, and parameterized queries
- **Object Storage**: Private Cloudflare R2 bucket accessed strictly through authenticated/authorized Worker endpoints

## Key Features

- **Role-Based Access Control (RBAC)**: `student`, `faculty`, and `admin` roles enforced at the API middleware and UI levels.
- **Announcements & Emergency Alerts**: Department-targeted or campus-wide notices with priorities (`low`, `normal`, `high`, `urgent`), pinning, search/filtering, and automatic notification fan-out.
- **Campus Events & RSVP**: Event creation with R2 poster images, capacity enforcement, registration deadlines, 1-click RSVP/cancellation, and organizer attendee rosters.
- **Smart Notification Inbox & Preferences**: Per-user notification preferences (academic alerts, event reminders, emergency alerts, department-only filtering) and Faculty/Admin broadcast alerts.
- **Private R2 File Storage**: Secure upload/download/delete for event posters, announcement attachments, and user avatars with MIME and magic-byte validation.
- **Admin Console**: Campus metrics dashboard, user account management (create, role assignment, activate/deactivate), and security audit logs.

## Quick Local Development

### 1. Backend Setup (`server/`)

```bash
cd server
npm install
cp .dev.vars.example .dev.vars
```

Apply local D1 migrations and seed development data:

```bash
npx wrangler d1 migrations apply campuspulse-db --local
npx wrangler d1 execute campuspulse-db --local --file=../database/seed.sql
```

Start the local Cloudflare Worker (`http://127.0.0.1:8787`):

```bash
npm run dev
```

### 2. Frontend Setup (`client/`)

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

### Demo Accounts (Seeded in `database/seed.sql`)

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@campuspulse.edu` | `CampusPulse@2026` |
| Faculty | `meera.nair@campuspulse.edu` | `CampusPulse@2026` |
| Student | `aarav.sharma@campuspulse.edu` | `CampusPulse@2026` |

## Documentation

- [API Documentation](docs/API_DOCUMENTATION.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Deployment Guide (GitHub + Vercel + Cloudflare)](docs/DEPLOYMENT_GUIDE.md)

## License

MIT — see [LICENSE](LICENSE).
