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
```

## 4. Connect Custom Domain `rail.freebangla.com`

1. Add `freebangla.com` to your free Cloudflare account (point Hostinger nameservers to Cloudflare — takes ~5 minutes, keeps existing Hostinger web/email records intact).
2. In `wrangler.jsonc`, uncomment:
   ```jsonc
   "routes": [
     { "pattern": "rail.freebangla.com", "custom_domain": true }
   ]
   ```
3. Deploy:
   ```bash
   npm run deploy
   ```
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
5. Each approved family member sends `/id` to the bot and pastes their numeric Chat ID into **Settings → Telegram Chat ID**.
