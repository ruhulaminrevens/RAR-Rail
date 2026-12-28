-- Notices from railway.gov.bd and the daily check of every train against the official Train Information.
-- Create these before the code that uses them goes live.

-- Where an automatic notice was published. Empty for one the admin wrote.
ALTER TABLE route_notices ADD COLUMN source_url TEXT;

CREATE TABLE IF NOT EXISTS train_checks (
  number TEXT PRIMARY KEY,
  checked_at TEXT NOT NULL,
  -- Days in a row on which the official site did not know this train
  misses INTEGER NOT NULL DEFAULT 0,
  -- The official data where it differs from the timetable built into the app; empty when they agree
  update_json TEXT,
  changed_at TEXT,
  -- Why the last answer could not be used; the previous times stay
  problem TEXT
);

CREATE TABLE IF NOT EXISTS sync_state (
  name TEXT PRIMARY KEY,
  tried_at TEXT NOT NULL,
  ok_at TEXT,
  error TEXT
);

-- The official notice of 24 December 2026 now comes in by itself
UPDATE route_notices SET active = 0 WHERE id = 'notice-jan-2027-7day';
