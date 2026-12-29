<div align="center">

<img src="./docs/assets/hero-banner.svg" alt="RAR Rail — Bangladesh Railway Family Hub (rail.freebangla.com)" width="100%" />

<br />
<br />

[![RAR Rail CI](https://github.com/ruhulaminrevens/RAR-Rail/actions/workflows/ci.yml/badge.svg)](https://github.com/ruhulaminrevens/RAR-Rail/actions/workflows/ci.yml)
[![Target Domain](https://img.shields.io/badge/Live%20Domain-rail.freebangla.com-047857?style=flat-square&logo=cloudflare&logoColor=white)](https://rail.freebangla.com)
[![Cloud Cost](https://img.shields.io/badge/Cloud%20Cost-৳0%2Fmonth%20(24%2F7)-10b981?style=flat-square)](./docs/DEPLOY-RAIL-FREEBANGLA.md)
[![BR Rule 2027](https://img.shields.io/badge/BR%20Rule%202027-7--Day%20Window%20Ready-f59e0b?style=flat-square)](#-jan-1-2027-booking-window-engine)
[![Stack](https://img.shields.io/badge/Stack-React%2019%20%C2%B7%20VitePWA%20%C2%B7%20Workers%20%C2%B7%20D1-0284c7?style=flat-square)](#%EF%B8%8F-system-architecture)
[![Privacy](https://img.shields.io/badge/Portal%20Seats%20%26%20Logins-Never%20Touched-16a34a?style=flat-square)](#-security--compliance-boundaries)

<h3>বাংলাদেশ রেলওয়ে ফ্যামিলি হাব — অফলাইন-ফার্স্ট টিকিটিং স্নাইপার, ব্রেক-জার্নি ম্যাট্রিক্স, স্টেশন বোর্ড ও বগি গাইড</h3>

<p>
  <a href="#-final-product-showcase-across-devices">📱 Device Screenshots</a> ·
  <a href="#-core-capabilities">🚀 Core Features</a> ·
  <a href="#%EF%B8%8F-system-architecture">🏗️ Architecture</a> ·
  <a href="#-interactive-deep-dives">🔬 Deep Dives</a> ·
  <a href="#-roadmap">🗺️ Roadmap</a> ·
  <a href="#-quick-start--deployment">⚡ Deploy</a>
</p>

</div>

---

## ✨ Why RAR Rail?

> **Built for real Bangladeshi families travelling by Bangladesh Railway — zero ads, zero credential scraping, works offline inside the train, and runs 24/7 on Cloudflare Free Tier (`৳0/month`) even when your PC is switched off.**

| Dimension | Generic Train Apps | **RAR Rail (`rail.freebangla.com`)** |
| :--- | :--- | :--- |
| **Ads & Clutter** | Heavy ad banners & popups | **0% Ads — clean Bangla/English UI** |
| **Jan 1, 2027 BR Rule** | Hardcoded 10-day assumption | **Auto-switches 10-Day → 7-Day Window** + Eid 8AM West / 2PM East |
| **Direct Seats Sold Out?** | Manually check 30+ station pairs | **Smart Split-Journey Matrix** (Priority Hubs + `KNOWN/STALE/UNKNOWN` hygiene) |
| **Need 8+ Family Seats?** | Juggling multiple NIDs blindly | **Group Booking War-Room** for any group size (compliant 1–4 seat slots + live coach sync) |
| **Platform Boarding** | Running down the platform with luggage | **Offline Station Board (±1h/24h) + Coach Position Guide** (*"আপনার বগি কোথায় থামবে"*) |
| **Live Train Location** | Public crowdsourced only | **Private Family "আমি ট্রেনে আছি" Relay** + **1-Tap `16318` SMS** + **1-Tap `BD Train Tracking`** |
| **Ticket Archive & Cost** | Lost PDFs in WhatsApp | **Offline Ticket Vault** (Zero Cloud PII, local boarding pass & spend tracker) |
| **Access & Future SaaS** | None | **Register → Admin Approval Gate (`/admin`)** + `family_free` / `free` / `pro` tiers |

---

## 📱 Final Product Showcase Across Devices

See how **RAR Rail** adapts seamlessly across **Mobile Phones (PWA)**, **Telegram Bot & Mini App**, and **Desktop Browsers (Dark & Light Modes)**.

### 1 · Mobile Phone Experience (Installable Android & iOS PWA)

<table>
  <tr>
    <td width="68%" valign="top">
      <img src="./docs/assets/mobile-pwa-showcase.jpg" alt="RAR Rail Final Mobile PWA 3-Screen Showcase: Drop Sniper, Split Matrix, Offline Ticket Vault" width="100%" />
      <p align="center"><sub><b>Final Mobile Vision:</b> (1) 7-Day Drop Sniper & 1-Tap e-Ticket · (2) Smart Break-Journey Priority Split · (3) Offline Boarding Pass & Wake-Up Alarm</sub></p>
    </td>
    <td width="32%" valign="top">
      <img src="./docs/assets/mobile-live-real.png" alt="RAR Rail Live Built Mobile PWA Screenshot (412x915)" width="100%" />
      <p align="center"><sub><b>Live Built PWA (412×915):</b> Actual rendered Bangla mobile app with bottom nav & 1-Tap launchers</sub></p>
    </td>
  </tr>
</table>

---

### 2 · Telegram Bot Instant Alerts & Passwordless Mini App

<p align="center">
  <img src="./docs/assets/telegram-bot-miniapp.jpg" alt="RAR Rail Telegram Bot Drop Sniper Alerts and Passwordless Telegram Mini App" width="92%" />
  <br />
  <sub><b>Left:</b> 24/7 Cloudflare Cron Telegram Bot alerts (T-15m & T-5m before 8:00 AM / 2:00 PM drop) with 1-tap inline action buttons · <b>Right:</b> Passwordless Telegram Mini App verified via HMAC-SHA256 <code>initData</code></sub>
</p>

---

### 3 · Desktop Family Hub (Live Rendered App — Dark & Light Modes)

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/assets/desktop-live-sniper.png" alt="RAR Rail Desktop Dark Mode — 7-Day Ticket Drop Sniper & Route Search" width="100%" />
      <p align="center"><sub><b>🎯 7-Day Drop Sniper & Route Search (Dark Mode):</b> Live countdown, Jan 1 2027 notice banner, 1-Tap Portal & 16318 SMS</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/assets/desktop-live-board-coach.png" alt="RAR Rail Desktop Light Mode — Platform Coach Position Guide & Station Board" width="100%" />
      <p align="center"><sub><b>🚉 Coach Position Guide & Station Board (Light Mode):</b> Interactive visual rake order (<code>LOCO → CHA → SNIGDHA</code>) & station arrivals/departures</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/assets/desktop-live-split.png" alt="RAR Rail Desktop Dark Mode — Smart Split-Journey Matrix (4-Seat Demo)" width="100%" />
      <p align="center"><sub><b>🧭 Smart Split-Journey Matrix:</b> Priority quota hubs sorted first, 1-break bottleneck calculation & 1-tap per-leg portal links</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/assets/desktop-live-group-warroom.png" alt="RAR Rail Desktop Dark Mode — 8-Seat Multi-ID Family Group Booking War-Room" width="100%" />
      <p align="center"><sub><b>👨‍👩‍👧‍👦 8-Seat Family Group Booking War-Room:</b> Auto-splits 8 seats into compliant 4+4 NID slots with live coach/seat claim sync</sub></p>
    </td>
  </tr>
</table>

---

## 🏗️ System Architecture

<p align="center">
  <img src="./docs/assets/architecture-blueprint.jpg" alt="RAR Rail 2027 Zero-Cost Cloudflare Architecture Blueprint" width="96%" />
</p>

```mermaid
flowchart LR
    subgraph CH["Family Channels (Zero Friction)"]
        PWA["📱 Phone & Desktop PWA\n(Offline IndexedDB + SW)"]
        TG["✈️ Telegram Bot + Mini App\n(HMAC initData + 100% Push)"]
        EXT["🧩 RAR-Rail-Assist\n(Separate Desktop Chrome Ext)"]
    end

    subgraph CF["Cloudflare Free Tier — ৳0/month (24/7 Even PC Off)"]
        W["⚡ Worker API + Static UI\n(React 19 · Vite · TypeScript)"]
        D1["🗄️ D1 SQLite Database\n(Users, Approval, Watches, Groups)"]
        CRON["⏰ 1x Master Cron (*/5 min)\n(T-15m & T-5m Drop Sniper)"]
    end

    subgraph SAFE["Official & Local Safe Boundary"]
        BR["🎫 eticket.railway.gov.bd\n(1-Tap Pre-Filled Search & User Checkout)"]
        SMS["📱 Official 16318 TTMS\n(1-Tap SMS: TR TrainNo)"]
        BDT["📍 BD Train Tracking\n(1-Tap Crowdsourced Map Handoff)"]
        VAULT["🔐 On-Device Ticket Vault\n(Zero Cloud PII)"]
    end

    PWA --> W
    TG --> W
    W --> D1
    CRON --> D1
    CRON -->|"Alert + 1-Tap Buttons"| TG

    PWA -->|"1-Tap Deep Link"| BR
    TG -->|"1-Tap Deep Link"| BR
    EXT -->|"Visible Page Assist"| BR
    PWA -->|"sms:16318"| SMS
    PWA --> BDT
    PWA --> VAULT
```

---

## 🚀 Core Capabilities

- **🎯 Jan 1, 2027 7-Day Booking Window & Drop Sniper:** Automatically shifts advance intercity booking calculations from **10 days → 7 days** starting January 1, 2027 (plus Eid/Festival **8:00 AM West / 2:00 PM East** mode), live countdown timer, and pre-filled 1-tap `eticket.railway.gov.bd` search URLs.
- **🧭 Smart Split-Journey Matrix:** Evaluates direct vs. 1-break routes (`1 + 2(n-2)` pairs) prioritizing high-quota junction hubs (`Tangail`, `Ullapara`, `Natore`, `Santahar`, `Bhairab Bazar`, `Akhaura`, `Cumilla`, `Feni`), enforces `KNOWN | UNKNOWN | STALE | ERROR` hygiene (never coerces stale/unknown data into `0`), and resolves Asia/Dhaka overnight `origin_date` vs. `boarding_date`.
- **🚉 Offline Station Board (±1h / ±3h / 24h) & Coach Position Guide:** Works 100% offline inside the train! See every train passing any station within your chosen window and inspect the rake order from the locomotive so your family stands at the exact right platform zone.
- **📡 Private Family Live Train Relay:** Family members on board tap **"ফ্যামিলিকে অবস্থান জানান"** to share their current station & delay privately with family members picking them up—complemented by 1-tap **Official 16318 SMS** and **BD Train Tracking** app handoff.
- **▶️ Run from the app:** Each family ID's browser profile is linked once with the Assist Pro extension (0.12.0 or newer). One Run or Stop in a group plan then works in all of them, and the app shows each ID's status and held seats ([`run-windows.ts`](./worker/src/routes/run-windows.ts)). Sign-in, OTP and payment stay on the official site with the member.
- **🛰️ Live Trains, Train Chat & 3D View:** A member on board switches on **"আমি এই ট্রেনে আছি"** and the phone sends its position while the app is open; the server places it on the real railway line and works out the delay. Positions from the timetable are always marked as estimates. Each run has a station list, map, chat with polls, followers and a day report. Positions are stored without the person; the chat is deleted 24 hours after the run and the track after 14 days. Station positions and railway lines are © OpenStreetMap contributors (ODbL); the 3D map comes from OpenFreeMap.
- **👨‍👩‍👧‍👦 8-Seat Multi-ID Family Group Booking War-Room:** Respects Bangladesh Railway's strict **4-seat per NID** limit by dividing any group up to 60 seats into even slots (`3+2`, `4+4`, `4+4+4+3+3`, etc.), each with its own pre-filled portal link and live coach/seat confirmation sync.
- **🎫 Zero-Cloud-PII Offline Ticket Vault:** Store booked coach, seat numbers, PNR, fare totals, and destination wake-up reminders strictly on your device (`localStorage`/PWA cache) with 1-tap WhatsApp trip summary sharing.
- **🛡️ Registration, Admin Approval & Future Subscription Architecture:** Every new user registers into a `pending` queue until Super Admin approves them in `/admin` with role (`family` / `user`), tier (`family_free` / `free` / `pro`), watch quota, and optional `plan_expires_at`.

---

## 🔬 Interactive Deep Dives

<details>
<summary><b>🎯 Jan 1, 2027 Booking Window Engine & 1-Tap Official Links</b></summary>

- Implemented in [`shared/booking-window.ts`](./shared/booking-window.ts).
- **Auto Mode (`auto_jan2027_7day`):** Automatically switches advance intercity booking from 10 days to **7 days** effective `2027-01-01 00:00 Asia/Dhaka`.
- **Eid Shift Mode (`eid_shift`):** Computes `08:00 AM BST` for West Zone trains and `02:00 PM BST` for East Zone trains.
- **Official Portal Deep Link:** Formats `DD-MMM-YYYY` (`05-Jan-2027`) into `https://eticket.railway.gov.bd/booking/train/search?fromcity=...&tocity=...&doj=...&class=...` to save 20–30 seconds at 8:00 AM without automating login or checkout.
- **16318 TTMS SMS:** Generates `sms:16318?body=TR%20753` for instant official GPS/GPRS train status via mobile carrier SMS.

</details>

<details>
<summary><b>🧭 Smart Split-Journey State Machine & Overnight Logic</b></summary>

- Implemented in [`shared/planner.ts`](./shared/planner.ts) and verified in [`tests/planner.test.ts`](./tests/planner.test.ts).
- **Strict State Hygiene:** `KNOWN(count >= 0) | UNKNOWN | STALE | ERROR`. Expired or missing observations transition to `STALE`/`UNKNOWN` and pause decisions (`INCOMPLETE_DATA`) rather than falsely displaying `0`.
- **Honest Safety Flags:** Every candidate explicitly carries `sameCoachVerified: false` and `ticketConfirmed: false` until verified by the passenger on the official portal.
- **Overnight Origin Resolution:** If a train departs Dhaka at `20:00` (`dayOffset: 0`) and stops at Natore at `00:10` (`dayOffset: 1`), searching Natore boarding on Jan 12 resolves to the Jan 11 origin run and checks weekly off-day against Jan 11.

</details>

<details>
<summary><b>🛡️ Auth, Pending Admin Approval & Subscription-Ready D1 Schema</b></summary>

- Schema in [`migrations/0001_init.sql`](./migrations/0001_init.sql); Web Crypto auth in [`worker/src/crypto.ts`](./worker/src/crypto.ts) & [`worker/src/auth.ts`](./worker/src/auth.ts).
- **Zero-Dependency Native Cryptography:** PBKDF2-SHA256 (`100,000` iterations, unique 16-byte random salt per password) + constant-time HMAC-SHA256 `HttpOnly; SameSite=Lax; Secure` session cookies.
- **Lifecycle:** `register` → `status='pending'` → blocked from protected endpoints with HTTP `403 PENDING_APPROVAL` → Super Admin clicks **Approve (Family Free)** or **Approve Pro (30d)** in `/admin` → instant access!
- **Telegram Mini App Auth:** Verifies `WebAppData` HMAC-SHA256 signature per official Telegram Bot API spec (`POST /api/auth/telegram-miniapp`).

</details>

<details>
<summary><b>💰 Zero-Cost Cloudflare Free Tier Verification (Dec 2026)</b></summary>

| Cloudflare Free Resource | Daily / Account Allowance | RAR Rail Family Usage | Monthly Cost |
| :--- | :--- | :--- | ---: |
| **Workers Requests** | 100,000 req / day | ~200–1,000 req / day | **৳0** |
| **D1 SQLite Reads / Writes** | 5M reads / 100k writes per day | <0.1% of quota | **৳0** |
| **D1 Storage & Time Travel** | 5 GB total (7-day automatic backups) | <5 MB | **৳0** |
| **Cron Triggers** | 5 per account | **1 Master Cron (`*/5 * * * *`)** | **৳0** |
| **Static PWA Assets + Custom SSL** | 20,000 files (`rail.freebangla.com`) | ~30 files | **৳0** |

</details>

<details>
<summary><b>📂 Repository Structure & API Endpoints</b></summary>

```text
RAR-Rail/
├── migrations/
│   ├── 0001_init.sql                 # D1 SQLite schema + Jan 1, 2027 notice seed
│   ├── 0002_subscriptions.sql        # bKash/Nagad/Rocket TrxID payment verification queue
│   └── 0003_notifications_ai.sql     # Phone notifications, per-event choices, arrival alarms, RAR AI daily count
├── shared/                           # Pure TypeScript domain logic (shared by Web & Worker)
│   ├── br-data.ts                    # 85 stations, 76 bidirectional intercity trains, priority hubs & coach order
│   ├── booking-window.ts             # Jan 1 2027 7-day calculator, deep links & 16318 SMS
│   ├── planner.ts                    # 1-break split matrix, STALE/UNKNOWN hygiene & 8-seat splitter
│   ├── station-board.ts              # ±1h/24h Station Board & Platform Coach Position finder
│   ├── nl-query.ts                   # Zero-cost Bangla/EN deterministic Rail Assistant engine
│   ├── snapshot.ts                   # Sanitized RAR-Rail-Assist JSON snapshot parser (rejects secrets/PII)
│   └── telegram-commands.ts          # Telegram Bot /start, /id, /drop, /coach, /board handlers
├── worker/src/                       # Cloudflare Worker API + Master Cron
│   ├── index.ts                      # Router, security headers, SPA assets & Cron dispatcher
│   ├── crypto.ts                     # PBKDF2, HMAC sessions & Telegram initData verification
│   ├── auth.ts                       # Register, Login, Pending Gate & Admin bootstrap
│   └── routes/{admin,features,ai-chat,ai-tools,billing,notify,telegram}.ts
├── web/src/                          # React 19 + VitePWA + Noto Sans Bengali UI
│   ├── pages/                        # HomePage, SplitMatrixPage, LiveTrainPage, GroupBookingPage, TicketVaultPage, AdminPage, SettingsPage
│   └── components/                   # AuthGate, NoticeBanner, RailChat (RAR AI), NotifyCard
├── tests/                            # Vitest unit suites (planner, booking-window, PDF, Telegram, NL-query, snapshot)
└── docs/DEPLOY-RAIL-FREEBANGLA.md    # Step-by-step zero-cost deployment guide
```

</details>

---

## 🗺️ Roadmap

- [x] **Phase 1 — Core Family Hub & SaaS Auth Foundation (`main`)**
  - Offline East/West timetable, Jan 1 2027 7-Day Drop Sniper, Smart Split Matrix, Station Board (±1h/24h), Platform Coach Position Guide, 8-Seat Group Booking War-Room, Offline Ticket Vault, Registration + Admin Approval (`/admin`), Cloudflare Worker + D1 + 1x Cron, CI & unit tests.
- [x] **Phase 2 — Bidirectional BR Dataset, Client-Side PDF e-Ticket Parser & Telegram Bot Commands**
  - Expanded to **47 stations & 40 bidirectional East/West intercity trains**, **100% offline client-side `pdfjs-dist` BR e-Ticket PDF parser** (Zero Cloud PII), `DELETE /api/group-plans/:id`, and **Telegram Bot webhook commands** (`/start`, `/id`, `/drop`, `/coach`, `/board`, `/help`).
- [x] **Phase 3 — Nationwide 85-Station Dataset, `RAR-AI` Read-Only Tools, Billing Queue & Extension Snapshot Bridge**
  - Expanded to **85 stations & 76 bidirectional intercity trains** (covering North Bengal, Rajshahi, Padma/Benapole/Khulna, Mymensingh/Jamalpur/Netrokona/Kishoreganj, Chattogram, Cox's Bazar, Noakhali, Chandpur & Sylhet↔Chattogram).
  - Deterministic zero-cost **Bangla/EN Rail Assistant** (`RailAssistantBar`) + read-only `/api/v1/ai/*` endpoints for `RAR-AI` (`RAR_AI_READ_TOKEN`).
  - Feature-flagged (`BILLING_ENABLED="false"` default) **bKash / Nagad / Rocket TrxID Verification Queue** in `/admin` & Settings.
  - Sanitized **RAR-Rail-Assist Extension Snapshot** JSON import in Split Matrix (hard-rejects tokens, cookies, OTP, or PNR fields).
- [ ] **Phase 4 — Custom Domain Cutover (`rail.freebangla.com`) & Optional Official Live Feed Adapter**
  - Point `freebangla.com` DNS to Cloudflare Free Tier for `https://rail.freebangla.com` and wire a clean plug-in interface if Bangladesh Railway releases an officially authorized availability API (`LIVE_FEED_PROVIDER=disabled` by default).

---

## ⚡ Quick Start & Deployment

```bash
# 1. Install dependencies & configure local secrets
npm install
cp .dev.vars.example .dev.vars

# 2. Apply local D1 migration & run verification suite
npm run migrate:local
npm run typecheck
npm test
npm run build

# 3. Start local full-stack Cloudflare Worker + PWA (http://localhost:8787)
npm run dev
```

📖 **Ready to go live at `https://rail.freebangla.com` for `৳0/month`?**  
Follow the 5-minute step-by-step guide in **[`docs/DEPLOY-RAIL-FREEBANGLA.md`](./docs/DEPLOY-RAIL-FREEBANGLA.md)**.

---

## 🔒 Security & Compliance Boundaries

- **Zero Portal Credentials:** Never asks for, intercepts, or stores Bangladesh Railway passwords, session cookies, bearer tokens, OTPs, or payment details.
- **Official Checkout Only:** All logins, seat locks, OTPs, and payments happen exclusively on [`eticket.railway.gov.bd`](https://eticket.railway.gov.bd/).
- **No Seat or Ticket Polling:** `LIVE_FEED_PROVIDER` is strictly `disabled`; the Worker never signs in to the portal and never asks it for seats or tickets.
- **Public Timetable & Notices Only:** Each train is compared once a night with the public Train Information, a few at a time, and `railway.gov.bd/pages/notices` is read every two hours (`worker/src/railway-sync.ts`). If a site fails or its data makes no sense, the earlier times stay.
- **Zero Cloud PII for Tickets:** Personal ticket PNRs and boarding passes in the Ticket Vault remain exclusively on the user's device.

<div align="center">
  <br />
  <sub>Crafted with care for Bangladeshi rail travellers · <b>RAR Rail</b> · <a href="https://rail.freebangla.com">rail.freebangla.com</a></sub>
</div>