# AurexPlay Cloudflare Deployment Guide

## 1. Create the D1 Database
```bash
npx wrangler d1 create aurexplay-db
```
Copy the returned `database_id` into `worker/wrangler.jsonc`.

## 2. Apply Production Migrations
```bash
npm run db:migrate:remote
```

## 3. Configure Worker Secrets
```bash
npx wrangler secret put JWT_SECRET --config worker/wrangler.jsonc
npx wrangler secret put ADMIN_SEED_SECRET --config worker/wrangler.jsonc
```
Update `ALLOWED_ORIGIN` in `worker/wrangler.jsonc` to your Cloudflare Pages URL (or custom domain).

## 4. Deploy the Worker API (Includes Cron Trigger)
```bash
npm run worker:deploy
```

## 5. Seed the First Admin Account
Send a single authenticated bootstrap request:
```bash
curl -X POST https://your-worker.workers.dev/api/admin/seed \
  -H "Content-Type: application/json" \
  -H "X-Admin-Seed-Secret: YOUR_ADMIN_SEED_SECRET" \
  -d '{"email":"admin@example.com","username":"AurexAdmin","password":"YourStrongAdminPassword123!"}'
```

## 6. Deploy Frontend to Cloudflare Pages
1. Build command: `npm run build`
2. Output directory: `dist`
3. Set `VITE_API_BASE_URL` to your Worker URL (e.g. `https://aurexplay-api.your-subdomain.workers.dev/api`), or route `/api/*` via Cloudflare Pages Functions / Custom Domain Worker Routes.

---

## Cloudflare Free-Tier Limits & Graceful Handling
- **Workers Free Tier:** 100,000 requests/day, 10ms CPU time/request.
- **D1 Free Tier:** 5M rows read/day, 100k rows written/day, 5 GB storage.
- **Cron Triggers:** Runs `* * * * *` as a fallback to finalize overdue rounds; primary finalization also runs on-demand when players poll `/api/rounds/current`.
- When free-tier quotas or rate limits are exceeded, the Worker returns structured `429` or `503` JSON responses with user-friendly retry messages.
