# Deployment Runbook – Clariva Backend & Frontend

Step-by-step guide to deploy backend and frontend to production (or staging).  
**Related:** [DEPLOYMENT.md](../DEPLOYMENT.md) | [COMPLIANCE.md](../../compliance/COMPLIANCE.md) | [secrets-and-environments.md](./secrets-and-environments.md) | [compliance-monitoring.md](./compliance-monitoring.md)

---

## 1. Prerequisites

- [ ] Backend tests pass: `cd backend && npm test`
- [ ] Frontend build passes: `cd frontend && npm run build`
- [ ] No secrets in repo; all config via env (see [secrets-and-environments.md](./secrets-and-environments.md))
- [ ] Separate Supabase (and other) projects/keys for staging vs production

---

## 2. Backend Deployment

### Option A: Docker (Render, Railway, Fly.io, ECS, etc.)

1. **Build image** (from repo root):
   ```bash
   cd backend && docker build -t clariva-backend .
   ```
2. **Run** (env from host or secrets manager):
   ```bash
   docker run -p 3000:3000 -e PORT=3000 -e NODE_ENV=production --env-file .env.production clariva-backend
   ```
3. On **Render**: Connect repo, set root to `backend`, use Docker (Dockerfile) or Native (build: `npm ci && npm run build`, start: `node dist/index.js`). Add all env vars from [Environment matrix](#environment-matrix).
4. On **Railway**: Connect repo, set root to `backend`, add Dockerfile or use Nixpacks; configure env vars.

### Option B: Node on VPS / PaaS (no Docker)

1. **Build on server or in CI:**
   ```bash
   cd backend
   npm ci --omit=dev
   npm run build
   ```
2. **Start:**
   ```bash
   NODE_ENV=production node dist/index.js
   ```
   Or use PM2: `pm2 start dist/index.js --name clariva-backend`.

### Backend: Required env (production)

Set in hosting dashboard or `.env.production` (never commit). See `backend/.env.example` for full list; minimum:

- `NODE_ENV=production`
- `PORT=3000` (or platform-assigned)
- `LOG_LEVEL=warn` or `error`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (production Supabase project)
- `ENCRYPTION_KEY` (base64 32-byte key)
- Instagram: `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_ACCESS_TOKEN`, `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`
- Incident: `OUTBOUND_MESSAGING_DISABLED=true` stops every outbound Meta send/reply (DMs, private replies, public comment replies, image/file). Inbound webhooks keep running. Set on the backend Render service and redeploy. Unset/false to resume.
- Spike watch: schedule Render Cron `POST /cron/outbound-spike` every 10 minutes (`CRON_SECRET`). Emails `DEFAULT_DOCTOR_EMAIL` and auto-pauses that doctor's receptionist at 8 attributed send failures / 15 minutes. Set `OUTBOUND_SPIKE_AUTO_PAUSE=false` for email-only.
- Payment: `RAZORPAY_*`, `PAYPAL_*` (live keys in prod), `PAYPAL_MODE=live`
- Notifications: `RESEND_API_KEY`, `DEFAULT_DOCTOR_EMAIL`, and `EMAIL_FROM_ADDRESS=no-reply@axolem.com` once axolem.com is verified in Resend. Without the address, emails reach only the owner of the Resend account. An address at a domain that is not verified stops every email.
- Help requests: `SUPPORT_EMAIL` is where the team is told about them (`DEFAULT_DOCTOR_EMAIL` when unset; with neither, nobody is emailed). `SUPPORT_URGENT_PHONE` is the number a clinic sees when it is stuck; unset shows none. It cannot be the WhatsApp number. The two are server settings only, never in this repo.
- Optional: `REDIS_URL` (webhook queue), `OPENAI_API_KEY`

---

## 3. Database Migrations

- Run **before** first deploy or after pulling new migrations.
- In Supabase: **SQL Editor** → run each file in `backend/migrations/` in order (001, 002, …).
- Or use Supabase CLI if configured: `supabase db push` (if linked to project).

---

## 4. Frontend Deployment (Render)

Live Halo Aid is **Render-only**: the Next.js app at `haloaid.com` and the API at `backend-77rs.onrender.com`. Do not treat Vercel as production.

1. **Frontend service** (custom domain `haloaid.com`, historically `Clariva-bot-1`): root `frontend`. Build `npm ci && npm run build`, start `npm run start`.
2. **Backend service** (`backend-77rs`): root `backend`. Build `npm ci && npm run build`, start `node dist/index.js` (or the Docker equivalent in §2). Do not build with `tsc` alone: `npm run build` also copies the files that are not code, such as the Hindi font and the letterhead backgrounds, into `dist`.
3. **Frontend env** (Render → Environment):
   - `NEXT_PUBLIC_API_URL` = `https://backend-77rs.onrender.com` (no trailing slash)
   - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` = production Supabase
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = the public site key of the sign-in bot check (below)
4. **Deploy:** a git push does not update live until you **Manual Deploy** that service from `main`. Redeploy **both** services when frontend and API must stay in sync (e.g. a new public route the login page already calls).

### Sign-in bot check (Cloudflare Turnstile)

**On since 24 Dec 2026** (Frontend, P-Frontend and local all carry the site key, because they share one Supabase project).

Supabase enforces the check; the site only collects the token. **Follow this order. With the Supabase switch on and the key missing from the live site, nobody can sign in with a password or an email code.** Google sign-in is not affected.

1. **Cloudflare** → Turnstile → Add widget. Mode: Managed. Hostnames: `axolem.com`, `haloaid.com` (the Android app opens it), `localhost` and the P-Frontend preview host. Subdomains are covered.
2. **Render, Frontend service:** set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` to the **site key**, then Manual Deploy. The key is built into the pages, so a restart is not enough.
3. **Check:** sign in on the live site. It must work before the next step, with or without a box to tick.
4. **Supabase** → Authentication → Bot and Abuse Protection → Enable CAPTCHA protection → Turnstile → paste the **secret key**. The secret key belongs nowhere else.
5. **Check again** in a private window: password, "Use a code instead", and Settings → Account → Change password.

**To undo:** turn the Supabase switch off. It takes effect at once and needs no deploy.

The switch covers everything that uses the same Supabase project. Local development then needs the site key in `frontend/.env.local`, and `backend/scripts/measure-p1-auth-floor.ts` and `measure-p4-db-path-profile.ts`, which sign in with a password, stop working. Cloudflare's public test keys do not work against a project with a real secret key.

### Custom domain & SSL

- Frontend: `haloaid.com` + `www` on the Render frontend service (Cloudflare in front).
- Backend: Render hostname `backend-77rs.onrender.com` (or a later `api.` custom domain).

---

## 5. Webhooks (Production URLs)

After backend is live:

1. **Instagram:** Meta App Dashboard → Webhooks → Edit subscription → Callback URL: `https://<your-backend>/webhooks/instagram`. Verify token must match `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`.
2. **Razorpay:** Dashboard → Webhooks → Add URL: `https://<your-backend>/api/v1/webhooks/razorpay`. Secret = `RAZORPAY_WEBHOOK_SECRET`.
3. **PayPal:** Developer Dashboard → App → Webhooks → Add URL: `https://<your-backend>/api/v1/webhooks/paypal`. Webhook ID stored in `PAYPAL_WEBHOOK_ID`.

---

## 6. Environment Matrix

| Variable | Development | Staging | Production |
|----------|-------------|---------|------------|
| NODE_ENV | development | production | production |
| LOG_LEVEL | debug / info | info | warn / error |
| PAYPAL_MODE | sandbox | sandbox (or live) | live |
| Supabase | Dev project | Staging project | Production project |
| API keys | Test keys | Test or live | Live only |
| NEXT_PUBLIC_API_URL | http://localhost:3000 | Staging backend URL | Production backend URL |

Full list: `backend/.env.example`, `frontend/.env.example`. No production secrets in repo.

---

## 7. Production Readiness Checklist

Before going live or inviting first test customers:

- [ ] **5.1** All env vars set for target env; DB backups enabled (Supabase dashboard or provider).
- [ ] **5.2** Monitoring and error tracking in place (see [compliance-monitoring.md](./compliance-monitoring.md)).
- [ ] **5.3** Rate limiting and auth: verified in deployed env (e.g. hit `/health`, then protected route without token → 401).
- [ ] **5.4** Security/compliance: secrets and env separation documented ([secrets-and-environments.md](./secrets-and-environments.md)); data retention documented ([data-retention.md](./data-retention.md)).
- [ ] **5.5** Smoke test (see below).

---

## 8. Smoke Test (Production or Staging)

1. **Health:** `GET https://<backend>/health` → 200 or 503 with JSON (database/queue status).
2. **Frontend:** Open `https://<frontend>` → login page loads; login with test doctor → dashboard and appointments load.
3. **Webhook (if configured):** Send test Instagram message → bot responds (or check logs for webhook received).
4. **Booking (optional):** Complete a test booking → payment link; complete payment in sandbox/live → webhook processed.

---

## 9. Rollback

- **Backend:** Redeploy previous image or previous Git commit; restart process.
- **Frontend:** Vercel → Deployments → Promote previous deployment.
- **Database:** Only roll back migrations if safe (e.g. additive changes); otherwise restore from backup if critical.

See [DEPLOYMENT.md](../DEPLOYMENT.md) for detailed rollback steps.

---

**Last updated:** 2026-02-07  
**Reference:** e-task-8 (Deployment & Launch Prep)
