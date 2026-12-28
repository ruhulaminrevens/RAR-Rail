-- Live trains from members' phones, day reports, train chat and follows. New tables only, so older code keeps
-- working if the Worker is rolled back.

-- Latest known place of each run. No link to the person who sent it. The speed is unknown for the first position.
CREATE TABLE IF NOT EXISTS live_trains (
  train_number TEXT NOT NULL,
  run_date TEXT NOT NULL,
  km REAL NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  speed REAL,
  delay_minutes INTEGER NOT NULL,
  seen_at TEXT NOT NULL,
  PRIMARY KEY (train_number, run_date)
);
CREATE INDEX IF NOT EXISTS idx_live_seen ON live_trains(seen_at);

-- One point per minute of a run, for measured stop times and the day report. Also without the person.
CREATE TABLE IF NOT EXISTS train_track (
  train_number TEXT NOT NULL,
  run_date TEXT NOT NULL,
  at_minute INTEGER NOT NULL,
  km REAL NOT NULL,
  speed REAL,
  PRIMARY KEY (train_number, run_date, at_minute)
);
CREATE INDEX IF NOT EXISTS idx_track_date ON train_track(run_date);

-- Who is sharing right now. Deleted when they stop, or when nothing has come for a while.
CREATE TABLE IF NOT EXISTS live_shares (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  train_number TEXT NOT NULL,
  run_date TEXT NOT NULL,
  start_km REAL NOT NULL,
  km REAL NOT NULL,
  moved INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shares_train ON live_shares(train_number, run_date, updated_at);

CREATE TABLE IF NOT EXISTS train_follows (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  train_number TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, train_number)
);
CREATE INDEX IF NOT EXISTS idx_follows_train ON train_follows(train_number);

CREATE TABLE IF NOT EXISTS train_messages (
  id TEXT PRIMARY KEY,
  train_number TEXT NOT NULL,
  run_date TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('text', 'poll', 'status')),
  on_train INTEGER NOT NULL DEFAULT 0,
  coach TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  reply_to TEXT,
  options_json TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_run ON train_messages(train_number, run_date, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_expiry ON train_messages(expires_at);

CREATE TABLE IF NOT EXISTS train_votes (
  message_id TEXT NOT NULL REFERENCES train_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL,
  PRIMARY KEY (message_id, user_id)
);
