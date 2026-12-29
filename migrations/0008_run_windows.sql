-- Railway windows (one browser profile per family ID) that the app may start and stop through the extension.
-- New table only. Create it before the code that uses it goes live.
CREATE TABLE IF NOT EXISTS run_windows (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Family ID number, the same as the slot number in a group plan
  number INTEGER NOT NULL,
  -- Only hashes: the one-time link code and the key the extension keeps
  code_hash TEXT,
  code_until INTEGER NOT NULL DEFAULT 0,
  token_hash TEXT UNIQUE,
  version TEXT,
  -- All times in milliseconds
  seen_at INTEGER NOT NULL DEFAULT 0,
  -- How long after seen_at the next sign of life is due
  next_ms INTEGER NOT NULL DEFAULT 0,
  -- When the owner last had the list open in the app
  watched_at INTEGER NOT NULL DEFAULT 0,
  state_json TEXT,
  command_id TEXT,
  command_json TEXT,
  command_until INTEGER NOT NULL DEFAULT 0,
  -- When the tickets open, for a Run that waits for it
  release_at INTEGER,
  taken_at INTEGER,
  slot_id TEXT,
  -- Seats that the last Run brought to the checkout page. They are not bought yet.
  held_json TEXT,
  stop_id TEXT,
  UNIQUE (owner_id, number)
);
CREATE INDEX IF NOT EXISTS idx_run_windows_code ON run_windows(code_hash);
