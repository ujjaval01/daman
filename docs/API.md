# AurexPlay API Documentation

Base URL: `/api` (proxied to Cloudflare Worker)

## Authentication
- `POST /api/auth/register` — `{ username, email, password }` → Creates player account (+100 starter AC) and sets `aurex_session` HttpOnly cookie.
- `POST /api/auth/login` — `{ email, password }` → Verifies PBKDF2 hash and sets `aurex_session` cookie.
- `POST /api/auth/logout` — Clears session cookie.
- `POST /api/auth/reset-request` — `{ email }` → Generates 15-minute reset token.
- `POST /api/auth/reset-confirm` — `{ token, newPassword }` → Updates password hash.
- `GET /api/me` — Returns current authenticated user profile.
- `POST /api/profile/update` — `{ username?, avatar? }` → Updates display name and avatar.

## Games & Rounds
- `GET /api/games` — Lists available game modes and active round durations.
- `GET /api/rounds/current?gameType=colour|big-small|number` — Returns active round, user's selection (if any), and last 10 finalized results. Automatically finalizes overdue rounds.
- `GET /api/rounds/history?gameType=&page=1&limit=15` — Paginated finalized rounds.
- `POST /api/rounds/:roundId/selection` — `{ selectedOption }` → Locks one prediction before `selectionDeadline`.
- `GET /api/rounds/:roundId/result` — Returns round result and revealed SHA-256 seed once finalized.
- `GET /api/games/:type/history?page=1&limit=15` — Authenticated user's prediction history (`type`: `all`, `colour`, `big-small`, `number`).

## Rewards
- `GET /api/rewards/history` — Daily claim status, reward amount, and claim history.
- `POST /api/rewards/claim` — Claims today's free virtual coin reward (1 per UTC day).

## Leaderboard
- `GET /api/leaderboard/:period?page=1&limit=20` — `period` is `daily`, `weekly`, or `all-time`. Never exposes private user fields.

## Admin (Requires `role === 'admin'` verified server-side)
- `POST /api/admin/seed` — One-time admin bootstrap using `X-Admin-Seed-Secret` header.
- `GET /api/admin/overview` — Platform KPIs, config, and 7-day activity chart data.
- `GET /api/admin/users?search=&page=1&limit=20` — Paginated user list.
- `POST /api/admin/users/status` — `{ userId, status: 'active' | 'suspended' }`.
- `GET /api/admin/rounds?gameType=&page=1&limit=20` — Round monitor.
- `POST /api/admin/rounds/pause` / `POST /api/admin/rounds/resume` — Pause or resume round creation.
- `POST /api/admin/config/update` — Update `maintenanceMode`, `dailyRewardPoints`, `rewardPointsPerWin`, `roundDurationSec`, `selectionWindowSec`.
- `GET /api/admin/audit-logs?page=1&limit=25` — Paginated admin audit trail.
