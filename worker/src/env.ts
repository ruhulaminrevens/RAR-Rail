export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_ORIGIN?: string;
  BOOKING_RULE_MODE?: string;
  LIVE_FEED_PROVIDER?: string;
  BILLING_ENABLED?: string;
  BILLING_BKASH_NUMBER?: string;
  BILLING_NAGAD_NUMBER?: string;
  BILLING_ROCKET_NUMBER?: string;
  SESSION_SECRET?: string;
  ADMIN_EMAIL?: string;
  ADMIN_BOOTSTRAP_PASSWORD?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  RAR_AI_READ_TOKEN?: string;
}
