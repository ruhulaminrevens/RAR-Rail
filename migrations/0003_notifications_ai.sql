-- Phone notifications (Web Push), per-event channel choice, destination alarms and the RAR AI daily limit.
-- New tables only, so older code keeps working if the Worker is rolled back.

CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id);

CREATE TABLE IF NOT EXISTS notify_prefs (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  prefs_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS arrival_alarms (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  train_number TEXT NOT NULL,
  to_station_id TEXT NOT NULL,
  arrives_at_iso TEXT NOT NULL,
  due_at_iso TEXT NOT NULL,
  sent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_alarms_due ON arrival_alarms(sent, due_at_iso);

CREATE TABLE IF NOT EXISTS ai_usage (
  day TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, user_id)
);

-- The server's Web Push identity key, encrypted with a key derived from SESSION_SECRET.
CREATE TABLE IF NOT EXISTS app_keys (
  name TEXT PRIMARY KEY,
  public_value TEXT NOT NULL,
  encrypted_value TEXT NOT NULL,
  created_at TEXT NOT NULL
);
