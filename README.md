# 🚆 RAR Rail — Bangladesh Railway Family Hub (`rail.freebangla.com`)

A zero-cost (`৳0/month`), offline-first **Bangladesh Railway Family Hub** built on **React 19 + Vite + TypeScript + Cloudflare Workers + D1 + VitePWA**, ready for **Phone PWA**, **Desktop**, and **Telegram Bot + Mini App**.

## Key Features (Phase 1 + Auth/Admin Foundation)

- **🎯 Jan 1, 2027 7-Day Ticket Drop Sniper:** Automatically switches from the 10-day window to Bangladesh Railway's new **7-day advance booking window** (with Eid 8:00 AM West / 2:00 PM East shift support), live countdown, and **1-Tap pre-filled `eticket.railway.gov.bd` deep links**.
- **🧭 Smart Split-Journey Matrix:** Ranks Direct vs. 1-break split journeys prioritizing major quota hubs (`1 + 2(n-2)` pairs), enforces strict `KNOWN | UNKNOWN | STALE | ERROR` data hygiene (never treats stale/unknown as `0`), and handles Asia/Dhaka overnight `origin_date` vs. `boarding_date`.
- **🚉 Station Board (±1h / ±3h / 24h) & Platform Coach Position Guide:** Know all arrivals/departures around any station offline + check **"আপনার বগি কোথায় থামবে"** (Coach sequence from Engine) before the train arrives.
- **📡 Private Family Live Train Relay + Official Handoffs:** Share private family *"আমি ট্রেনে আছি"* station & delay check-ins, plus 1-tap **Official 16318 TTMS SMS** (`TR <TrainNo>`) and **BD Train Tracking** launcher.
- **👨‍👩‍👧‍👦 8-Seat Family Group Booking War-Room:** Splits 5–16 family seats into compliant 1–4 seat NID slots with synchronized 1-tap portal links and live coach/seat claim tracking.
- **🎫 Offline Ticket Vault (Zero Cloud PII):** Save boarding passes, coach/seats, fare totals, and destination wake-up reminders locally on-device.
- **🛡️ Registration, Admin Approval & Future Subscription Ready:** New users register into a `pending` queue until Super Admin approves them in `/admin` (`family_free`, `free`, or `pro` with optional `plan_expires_at` and watch quotas).

## Safety & Compliance Boundaries

- Never collects or stores Bangladesh Railway login credentials, session cookies, OTPs, or payment details.
- All ticket purchases, OTP verifications, and payments happen exclusively on official [`eticket.railway.gov.bd`](https://eticket.railway.gov.bd/).
- Live seat scraping is disabled (`LIVE_FEED_PROVIDER=disabled`); Cron dispatches only user-configured time-based Ticket Drop reminders.

## Quick Start

```bash
npm install
npm test
npm run typecheck
npm run build
```

See [docs/DEPLOY-RAIL-FREEBANGLA.md](docs/DEPLOY-RAIL-FREEBANGLA.md) for zero-cost Cloudflare Workers + D1 + `rail.freebangla.com` deployment.