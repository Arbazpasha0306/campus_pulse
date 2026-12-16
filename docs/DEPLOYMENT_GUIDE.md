# CampusPulse Deployment Guide (GitHub + Vercel + Cloudflare)

Follow these steps to deploy **CampusPulse** from one GitHub repository to **Cloudflare Workers + D1 + R2** (backend) and **Vercel** (frontend).

---

## Step 1: Push Project to GitHub

Ensure `.env`, `.dev.vars`, `.wrangler/`, `node_modules/`, and `dist/` are excluded (already configured in root `.gitignore` and `client/.gitignore`).

```bash
git init
git add .
git commit -m "Initial CampusPulse production architecture"
git branch -M main
git remote add origin https://github.com/<your-username>/CampusPulse.git
git push -u origin main
```

---

## Step 2: Deploy Backend to Cloudflare (Workers + D1 + R2)

All commands below run inside the `server/` directory.

The current deployment profile uses D1 only. R2 is optional; without its binding, file upload, download, and deletion endpoints return `503 Service Unavailable`. Add the R2 binding and provision the buckets before enabling those features.

### 2.1 Install Dependencies & Authenticate Wrangler

```bash
cd server
npm install
npx wrangler login
```

### 2.2 Create Cloudflare D1 Database

```bash
npx wrangler d1 create campuspulse-db
```

Copy the `database_id` printed by Wrangler into `server/wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "campuspulse-db"
database_id = "<YOUR_ACTUAL_D1_DATABASE_ID>"
migrations_dir = "../database/migrations"
```

### 2.3 Apply D1 Migrations (Local & Remote)

Apply locally for dev:
```bash
npx wrangler d1 migrations apply campuspulse-db --local
npx wrangler d1 execute campuspulse-db --local --file=../database/seed.sql
```

Apply remotely for production:
```bash
npx wrangler d1 migrations apply campuspulse-db --remote
```

*(Optional — only if you want demo accounts/data in staging/dev remote D1):*
```bash
npx wrangler d1 execute campuspulse-db --remote --file=../database/seed.sql
```

### 2.4 Create Private R2 Bucket

```bash
npx wrangler r2 bucket create campuspulse-storage
npx wrangler r2 bucket create campuspulse-storage-preview
```

Keep the bucket private (no public R2 domain required). CampusPulse serves files securely through `/api/files/:id`.

### 2.5 Configure Production Secrets

Generate two strong random secrets (e.g., 48 random bytes in hex) and store them in Cloudflare Secrets:

```bash
npx wrangler secret put JWT_SECRET
npx wrangler secret put JWT_REFRESH_SECRET
```

### 2.6 Deploy the Worker

```bash
npx wrangler deploy
```

Note your deployed Worker URL (for example: `https://campuspulse-api.<your-subdomain>.workers.dev`).

Verify health:
```bash
curl https://campuspulse-api.<your-subdomain>.workers.dev/api/health
```

---

## Step 3: Deploy Frontend to Vercel

1. Go to [Vercel Dashboard](https://vercel.com/new) and import your `CampusPulse` GitHub repository.
2. Configure Project Settings:
   - **Root Directory**: `client`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variable in Vercel:
   - **Name**: `VITE_API_URL`
   - **Value**: `https://campuspulse-api.<your-subdomain>.workers.dev` *(no trailing slash)*
4. Deploy! Note that `client/vercel.json` configures SPA rewrites so refreshing nested routes like `/announcements` or `/admin` works without 404 errors.

---

## Step 4: Restrict CORS to Your Production Vercel Domain

Update `ALLOWED_ORIGINS` in `server/wrangler.toml` with your exact Vercel URL:

```toml
[vars]
ALLOWED_ORIGINS = "https://campuspulse.vercel.app"
```

Re-deploy the Worker to apply the updated CORS allowlist:

```bash
cd server
npx wrangler deploy
```

---

## Step 5: Verify End-to-End Production

1. Open your Vercel URL and confirm `/login` loads without console errors.
2. Register a new student account or sign in.
3. Verify announcements, events RSVP, notifications, and file uploads (R2) succeed against your Worker API.
