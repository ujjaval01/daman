# AurexPlay — Free-to-Play Virtual Coin Prediction Arena

AurexPlay is a production-ready, mobile-first, 100% free-to-play virtual-coin prediction gaming platform built with **React, Vite, TypeScript, Tailwind CSS, Zustand, Recharts**, and **Cloudflare Workers + D1 SQLite**.

> **Entertainment-Only Notice:** Aurex Coins (AC) are virtual entertainment points with **zero monetary value**. No real-money deposits, wagering, withdrawals, or cash prizes exist anywhere on this platform.

---

## Features

- **3 Server-Synced Prediction Modes** (60s rounds, 45s selection window):
  - **Colour Prediction:** Red (`2,4,6,8`), Green (`1,3,7,9`), Violet (`0,5`)
  - **Big / Small:** Small (`0–4`), Big (`5–9`)
  - **Number Prediction:** Exact digit (`0–9`)
- **Provably Fair SHA-256 Commitments:** Every round publishes a `SHA256(roundId:seed:resultNumber)` commitment before closing and reveals the seed upon finalization for client-side verification.
- **Atomic & Idempotent Scoring:** Concurrent-safe D1 round finalization and `score_ledger` idempotency keys prevent duplicate payouts.
- **Daily Free Rewards:** One server-controlled coin drop per UTC day.
- **Live Leaderboards:** Daily, Weekly, and All-Time rankings (public usernames & avatars only).
- **Separate Admin Console (`/admin`):** Analytics chart, user suspension, round pause/resume, configuration, and immutable audit logs.
- **Security:** PBKDF2-SHA256 password hashing (100k iterations), HMAC-SHA256 HttpOnly session cookies, sliding-window rate limiting, strict CORS, and parameterized D1 SQL queries.

---

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Apply local D1 migrations:**
   ```bash
   npm run db:migrate:local
   ```
3. **Start the Cloudflare Worker API (port `8787`):**
   ```bash
   npm run worker:dev
   ```
4. **Start the Vite React frontend (port `5173`):**
   ```bash
   npm run dev
   ```
5. **Run tests & typechecks:**
   ```bash
   npm test
   npx tsc -p tsconfig.worker.json
   npm run build
   ```

---

## Documentation

- [API Documentation](docs/API.md)
- [Cloudflare Deployment & Free-Tier Guide](docs/DEPLOYMENT.md)
