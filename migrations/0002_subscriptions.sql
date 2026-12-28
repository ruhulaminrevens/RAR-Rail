-- RAR Rail D1 Migration 0002: Self-Serve Manual bKash / Nagad / Rocket Subscription Verification

CREATE TABLE IF NOT EXISTS payment_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_tier TEXT NOT NULL DEFAULT 'pro' CHECK (plan_tier IN ('pro')),
  duration_days INTEGER NOT NULL CHECK (duration_days IN (30, 90, 365)),
  amount_bdt INTEGER NOT NULL CHECK (amount_bdt > 0),
  method TEXT NOT NULL CHECK (method IN ('bkash', 'nagad', 'rocket')),
  sender_last4 TEXT NOT NULL,
  trx_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by TEXT,
  reviewed_at TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_status ON payment_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payment_requests(user_id, created_at DESC);
