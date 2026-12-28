# Deploying RAR Rail to `https://rail.freebangla.com` (৳0/month)

This project runs 24/7 (even when your Windows PC is OFF) on **Cloudflare Workers Free Tier + D1 SQLite + Static Assets + 1 Master Cron**.

## 1. Local Setup & Verification

```bash
npm install
cp .dev.vars.example .dev.vars
# Edit .dev.vars with your ADMIN_EMAIL and a strong SESSION_SECRET

npm run migrate:local
npm test
npm run typecheck
npm run dev
```

Open `http://localhost:8787`, register or sign in with your `ADMIN_EMAIL` to unlock the **Super Admin Panel (`/admin`)**.

## 2. Create Production D1 Database (৳0/mo Free Tier)

```bash
npx wrangler login
npx wrangler d1 create rar-rail-db
```

Copy the returned `database_id` into `wrangler.jsonc` under `d1_databases[0].database_id`, then apply the schema:

```bash
npm run migrate:remote
```

## 3. Set Production Secrets

```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put ADMIN_BOOTSTRAP_PASSWORD
# Optional for 24/7 Telegram Ticket Drop Sniper alerts & Mini App:
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put GITHUB_EXTENSION_TOKEN   # read-only, only RAR-Rail-Assist-Pro: new extension versions reach the app by themselves
```

## 4. Connect Custom Domain `rail.freebangla.com`

1. Save a copy of every DNS record currently in Hostinger (website, `www`, email MX/SPF/DKIM/DMARC). If DNSSEC is on, turn it off first and wait for the old DS record to expire (usually 24-48 hours).
2. In Cloudflare, choose **Onboard a domain** -> `freebangla.com` -> Free plan. The automatic scan can miss records, so compare it with your saved copy and add anything missing. Keep existing records **DNS only**.
3. Delete the old `rail` record in Cloudflare DNS (the Worker creates its own; an existing CNAME blocks it).
4. In Hostinger, replace the nameservers with the two Cloudflare gives you. This can take up to 24 hours. Wait until the zone shows **Active**.
5. `wrangler.jsonc` already attaches `rail.freebangla.com`. Once the zone is active, deploy (a deploy before that fails):
   ```bash
   npm run deploy
   ```

To roll back, restore the previous nameservers in Hostinger.

Cloudflare automatically issues free SSL for `https://rail.freebangla.com` and serves both the PWA and `/api/*` from the same origin!

## 5. Optional Telegram Bot & Mini App Setup

1. Message `@BotFather` → `/newbot` → copy token → `npx wrangler secret put TELEGRAM_BOT_TOKEN`.
2. Set a random webhook secret: `npx wrangler secret put TELEGRAM_WEBHOOK_SECRET`.
3. Register the webhook so `/start`, `/id`, `/drop`, `/coach`, and `/board` commands work live:
   ```bash
   curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
     -H "content-type: application/json" \
     -d '{"url":"https://rail.freebangla.com/api/telegram/webhook","secret_token":"<YOUR_WEBHOOK_SECRET>"}'
   ```
4. In `@BotFather` → `/mybots` → Bot Settings → Menu Button / Main Mini App → set URL to `https://rail.freebangla.com`.
5. Each approved family member sends `/id` to the bot and pastes their numeric Chat ID into **Settings → Telegram Chat ID**. `/drop`, `/coach` and `/board` answer only approved members with a linked Chat ID.

## 6. Phase 3 Upgrades (`0002_subscriptions.sql`, `RAR-AI` & Optional Billing)

1. **Apply Subscription Queue Migration (`migrations/0002_subscriptions.sql`):**
   - Via CLI: `npm run migrate:remote`
   - Or directly in **Cloudflare Dashboard → Storage & Databases → D1 → `rar-rail-db` → Console**: paste and run `migrations/0002_subscriptions.sql`.
2. **Optional `RAR-AI` Read-Only Tool Bridge (`/api/v1/ai/*`):**
   ```bash
   npx wrangler secret put RAR_AI_READ_TOKEN
   ```
   Call read-only endpoints with `Authorization: Bearer <RAR_AI_READ_TOKEN>`:
   - `GET /api/v1/ai/search-runs?from=dhaka&to=santahar&date=2027-01-10`
   - `GET /api/v1/ai/drop-window?train=705&date=2027-01-10`
   - `GET /api/v1/ai/coach-position?train=705&coach=CHA`
   - `GET /api/v1/ai/station-board?station=dhaka&window=180`
   - `POST /api/v1/ai/ask` with `{ "query": "৭০৫ এর CHA বগি কোথায়?" }`
3. **Optional Pro Subscription Verification (`bKash / Nagad / Rocket`):**
   - Disabled by default (`BILLING_ENABLED="false"` in `wrangler.jsonc`) so family users never see payment prompts.
   - Whenever you want to enable paid plans for outside users, set `BILLING_ENABLED="true"` and configure `BILLING_BKASH_NUMBER`, `BILLING_NAGAD_NUMBER`, `BILLING_ROCKET_NUMBER` in Cloudflare Workers Variables. Submitted TrxIDs appear in `/admin` for 1-click approval.

## 7. RAR AI and phone notifications (`0003_notifications_ai.sql`)

1. **Apply `migrations/0003_notifications_ai.sql` before deploying** (`npm run migrate:remote`, or paste it into the D1 console). It only adds tables. The new code reads them, so a deploy without the migration breaks alerts.
2. **RAR AI** uses the Workers AI binding `ai` in `wrangler.jsonc`; no key is needed. The free allocation is shared by every Worker in the account and resets at 00:00 UTC. `AI_DAILY_LIMIT` and `AI_USER_DAILY_LIMIT` cap this app. When a limit is reached or the model fails, the app answers from its own timetable rules.
3. **Phone notifications** use standard Web Push. The key pair is created by the Worker on first use and kept in D1; nothing has to be configured. On iPhone they work only after "Add to Home Screen" (iOS 16.4 or later).
4. `npm run dev` runs with `--local`, where the AI binding is not available, so RAR AI gives its rule-based answers there.
