export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Cloudflare Workers AI. Without it RAR AI answers from the built-in rules only. */
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
  AI_MODEL?: string;
  AI_DAILY_LIMIT?: string;
  AI_USER_DAILY_LIMIT?: string;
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
  /** Read-only GitHub token for the private Assist Pro repository. Without it the admin uploads the ZIP by hand. */
  GITHUB_EXTENSION_TOKEN?: string;
}
