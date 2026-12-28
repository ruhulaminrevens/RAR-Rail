-- Two-step sign-in, password changes and profile photos. New tables only, so older code keeps working if the
-- Worker is rolled back. The current code reads user_security on every request: create these before going live.

CREATE TABLE IF NOT EXISTS user_security (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  -- Encrypted authenticator key. It counts only once totp_enabled_at is set.
  totp_secret TEXT,
  totp_enabled_at TEXT,
  -- The last 30-second step used, so no code works twice.
  totp_step INTEGER NOT NULL DEFAULT 0,
  -- Sessions made before this time (seconds) are signed out.
  sessions_from INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0,
  tries_from INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS recovery_codes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  PRIMARY KEY (user_id, code_hash)
);

CREATE TABLE IF NOT EXISTS user_photos (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data_url TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Sign-ins, security changes and what the admin did, for the admin page. Kept for 90 days. Trips are not logged.
CREATE TABLE IF NOT EXISTS activity_log (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_activity_at ON activity_log(at);
