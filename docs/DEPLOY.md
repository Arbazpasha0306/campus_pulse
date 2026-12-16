# CampusPulse Production Deployment Guide

This guide provides copy-pasteable commands to deploy **CampusPulse** from this single repository across:
- **Cloudflare D1** (SQLite database)
- **Cloudflare R2** (private file storage)
- **Cloudflare Workers** (`server/`)
- **Vercel** (`client/`)

---

## 1. Cloudflare D1 & R2 Provisioning (`server/`)

Install dependencies and authenticate Wrangler:

```bash
cd server
npm install
npx wrangler login
```

Create the production D1 database and R2 bucket:

```bash
npx wrangler d1 create campuspulse-db
npx wrangler r2 bucket create campuspulse-storage
npx wrangler r2 bucket create campuspulse-storage-preview
```

Copy the returned `database_id` into `server/wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "campuspulse-db"
database_id = "<YOUR_D1_DATABASE_ID>"
migrations_dir = "../database/migrations"
```

Apply all SQLite migrations remotely and verify the tables:

```bash
npx wrangler d1 migrations apply campuspulse-db --remote
npx wrangler d1 execute campuspulse-db --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```

*(Optional for staging/demo environments only — do NOT run demo user seeds in live institutional production without rotating passwords):*

```bash
npx wrangler d1 execute campuspulse-db --remote --file=../database/seed.sql
```

---

## 2. Cloudflare Workers Secrets & Deployment (`server/`)

Generate strong random secrets (`>= 32` chars) and VAPID keys locally:

```bash
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log('JWT_REFRESH_SECRET=' + require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log('QR_SIGNING_SECRET=' + require('crypto').randomBytes(48).toString('hex'))"
npx web-push generate-vapid-keys
```

Set production secrets in Cloudflare Workers:

```bash
npx wrangler secret put JWT_SECRET
npx wrangler secret put JWT_REFRESH_SECRET
npx wrangler secret put QR_SIGNING_SECRET
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put VAPID_SUBJECT
```

Update `server/wrangler.toml` `[vars]` with your production Vercel frontend domain(s):

```toml
[vars]
APP_NAME = "CampusPulse"
ENVIRONMENT = "production"
ALLOWED_ORIGINS = "https://campuspulse.vercel.app"
```

Deploy the Worker API:

```bash
npx wrangler deploy
```

Note the deployed Worker URL, e.g.:
`https://campuspulse-api.<your-subdomain>.workers.dev`

---

## 3. Vercel Frontend Deployment (`client/`)

1. Import this GitHub repository into **Vercel**.
2. Configure the Project Settings:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://campuspulse-api.<your-subdomain>.workers.dev` *(no trailing slash)*
4. Deploy! `client/vercel.json` automatically handles:
   - SPA fallback rewrites (`/(.*) -> /index.html`) so deep links (`/placements/drv-001/applicants`, `/events/evt-001/checkin`, `/admin`) never return 404.
   - `Cache-Control: no-cache, no-store, must-revalidate` on `/sw.js` so PWA offline and push updates propagate immediately.
   - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

---

## 4. Pre-Launch Verification Checklist

- [ ] `GET https://<worker-url>/api/health` returns `200` with `"database": "connected"`.
- [ ] `GET https://<worker-url>/api/auth/demo-accounts` returns `403` (`ENVIRONMENT = "production"`).
- [ ] `ALLOWED_ORIGINS` matches the exact HTTPS Vercel URL (no `*` wildcard).
- [ ] First `super_admin` account created cleanly and demo accounts removed/rotated if seeded.
- [ ] Service Worker (`/sw.js`) and `manifest.json` register cleanly over HTTPS (enables Web Push and PWA Install prompt).
- [ ] Unauthenticated offline fallback works cleanly for synced Student Timetable (`/timetable`) and Event QR Passes (`/events?tab=passes`).
