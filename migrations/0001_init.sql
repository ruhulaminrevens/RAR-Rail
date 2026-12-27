-- RAR Rail D1 Initial Schema (0001_init.sql)
-- Zero-cost Cloudflare D1 SQLite with SaaS-ready Auth, Admin Approval & Subscription tiers.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'family', 'user')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'suspended', 'rejected')),
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('family_free', 'free', 'pro')),
  plan_expires_at TEXT,
  max_active_watches INTEGER NOT NULL DEFAULT 5,
  telegram_chat_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_telegram ON users(telegram_chat_id);

CREATE TABLE IF NOT EXISTS trip_watches (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  train_number TEXT NOT NULL,
  from_station_id TEXT NOT NULL,
  to_station_id TEXT NOT NULL,
  journey_date TEXT NOT NULL,
  class_code TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 4),
  notify_telegram INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'notified', 'booked', 'expired')),
  opens_at_iso TEXT NOT NULL,
  last_alert_stage TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_watches_user ON trip_watches(user_id, status);
CREATE INDEX IF NOT EXISTS idx_watches_due ON trip_watches(status, opens_at_iso);

CREATE TABLE IF NOT EXISTS group_plans (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  train_number TEXT NOT NULL,
  from_station_id TEXT NOT NULL,
  to_station_id TEXT NOT NULL,
  journey_date TEXT NOT NULL,
  class_code TEXT NOT NULL,
  total_seats INTEGER NOT NULL CHECK (total_seats BETWEEN 1 AND 16),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_group_plans_owner ON group_plans(owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS group_slots (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES group_plans(id) ON DELETE CASCADE,
  slot_index INTEGER NOT NULL,
  assignee_name TEXT NOT NULL,
  seat_count INTEGER NOT NULL CHECK (seat_count BETWEEN 1 AND 4),
  target_coach TEXT NOT NULL DEFAULT 'CHA',
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'searching', 'booked')),
  booked_coach TEXT,
  booked_seats TEXT,
  updated_at TEXT NOT NULL,
  UNIQUE(plan_id, slot_index)
);

CREATE INDEX IF NOT EXISTS idx_group_slots_plan ON group_slots(plan_id);

CREATE TABLE IF NOT EXISTS route_notices (
  id TEXT PRIMARY KEY,
  title_bn TEXT NOT NULL,
  title_en TEXT NOT NULL,
  body_bn TEXT NOT NULL,
  body_en TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS family_checkins (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  train_number TEXT NOT NULL,
  station_id TEXT NOT NULL,
  delay_minutes INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_checkins_train ON family_checkins(train_number, created_at DESC);

-- Seed initial Bangladesh Railway Jan 1, 2027 official policy notice
INSERT OR IGNORE INTO route_notices (id, title_bn, title_en, body_bn, body_en, severity, active, created_at)
VALUES (
  'notice-jan-2027-7day',
  'নতুন নিয়ম (১ জানুয়ারি ২০২৭): অগ্রিম টিকিট ৭ দিন আগে ও স্ট্যান্ডিং টিকিটে কোচ নম্বর',
  'New BR Rule (Jan 1, 2027): 7-Day Advance Window & Coach-Numbered Standing Tickets',
  '১ জানুয়ারি ২০২৭ থেকে আন্তঃনগর ট্রেনের অগ্রিম টিকিট ১০ দিনের বদলে ৭ দিন আগে বিক্রি শুরু হবে। পাশাপাশি স্ট্যান্ডিং টিকিটে নির্দিষ্ট কোচ নম্বর উল্লেখ থাকবে।',
  'From January 1, 2027, intercity advance tickets go on sale 7 days prior instead of 10 days, and standing tickets carry designated coach numbers.',
  'warning',
  1,
  '2026-12-27T00:00:00.000Z'
);
