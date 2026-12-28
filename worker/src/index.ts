import { buildOfficialPortalUrl } from '../../shared/booking-window';
import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../shared/br-data';
import type { SeatClassCode } from '../../shared/types';
import {
  clearSessionCookie,
  getAuthenticatedUser,
  handleLogin,
  handleRegister,
  handleTelegramMiniAppAuth,
  isPlanActive,
  json,
} from './auth';
import type { Env } from './env';
import {
  handleAdminCreateNotice,
  handleAdminListUsers,
  handleAdminToggleNotice,
  handleAdminUpdateUser,
} from './routes/admin';
import {
  handleCreateCheckin,
  handleCreateGroupPlan,
  handleCreateWatch,
  handleDeleteGroupPlan,
  handleDeleteWatch,
  handleLinkTelegram,
  handleListCheckins,
  handleListGroupPlans,
  handleListNotices,
  handleListWatches,
  handleUpdateGroupSlot,
} from './routes/features';
import { handleAiReadRoute } from './routes/ai-tools';
import {
  handleAdminListPayments,
  handleAdminReviewPayment,
  handleGetBillingConfig,
  handleListMyPayments,
  handleSubmitPayment,
} from './routes/billing';
import { handleTelegramWebhook } from './routes/telegram';

function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('x-content-type-options', 'nosniff');
  headers.set('x-frame-options', 'SAMEORIGIN');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('permissions-policy', 'geolocation=(self), camera=(), microphone=()');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  portalUrl?: string,
): Promise<void> {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (portalUrl) {
    payload.reply_markup = {
      inline_keyboard: [[{ text: '🎫 Open Official e-Ticket', url: portalUrl }]],
    };
  }
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

/**
 * Single Master Cron Dispatcher (runs every 5 min, uses only 1 of 5 Cloudflare Free Cron slots).
 * Sends time-based Ticket Drop Sniper reminders (T-15m and T-5m) via Telegram.
 * Note: Never scrapes or polls eticket.railway.gov.bd when LIVE_FEED_PROVIDER is disabled.
 */
async function runMasterCron(env: Env): Promise<void> {
  if (!env.TELEGRAM_BOT_TOKEN) return;

  const nowMs = Date.now();
  const in16MinIso = new Date(nowMs + 16 * 60 * 1000).toISOString();
  const past10MinIso = new Date(nowMs - 10 * 60 * 1000).toISOString();

  const { results } = await env.DB.prepare(
    `SELECT w.*, u.telegram_chat_id
     FROM trip_watches w
     JOIN users u ON u.id = w.user_id
     WHERE w.status = 'active'
       AND w.notify_telegram = 1
       AND u.status = 'approved'
       AND u.telegram_chat_id IS NOT NULL
       AND w.opens_at_iso <= ?
       AND w.opens_at_iso >= ?
     LIMIT 30`,
  )
    .bind(in16MinIso, past10MinIso)
    .all();

  for (const row of results as Array<{
    id: string;
    train_number: string;
    from_station_id: string;
    to_station_id: string;
    journey_date: string;
    class_code: SeatClassCode;
    qty: number;
    opens_at_iso: string;
    last_alert_stage: string | null;
    telegram_chat_id: string;
  }>) {
    const minsLeft = Math.round((Date.parse(row.opens_at_iso) - nowMs) / 60000);
    const stage = minsLeft <= 5 ? 'T5' : 'T15';
    if (row.last_alert_stage === stage || row.last_alert_stage === 'T5') continue;

    const fromSt = STATION_BY_ID[row.from_station_id];
    const toSt = STATION_BY_ID[row.to_station_id];
    const train = TRAIN_BY_NUMBER[row.train_number];
    if (!fromSt || !toSt || !train) continue;

    const portalUrl = buildOfficialPortalUrl(fromSt, toSt, row.journey_date, row.class_code);
    const msg =
      `⏰ <b>RAR Rail Ticket Drop Alert!</b>\n` +
      `🚆 <b>${train.nameBn} (${train.number})</b>\n` +
      `📍 ${fromSt.nameBn} → ${toSt.nameBn}\n` +
      `📅 যাত্রা: ${row.journey_date} · ${row.qty}x ${row.class_code}\n` +
      `⚡ টিকিট খুলছে প্রায় <b>${Math.max(1, minsLeft)} মিনিট</b> পর! নিচের বাটনে ক্লিক করে পোর্টালে প্রস্তুত থাকুন।`;

    await sendTelegramMessage(env.TELEGRAM_BOT_TOKEN, row.telegram_chat_id, msg, portalUrl);
    await env.DB.prepare(
      `UPDATE trip_watches SET last_alert_stage = ?, status = CASE WHEN ? = 'T5' THEN 'notified' ELSE status END WHERE id = ?`,
    )
      .bind(stage, stage, row.id)
      .run();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // Handle API routes first so they never fall through to SPA static assets
    if (path.startsWith('/api/')) {
      try {
        // Health check
        if (path === '/api/health' && method === 'GET') {
          return applySecurityHeaders(
            json({
              ok: true,
              service: 'rar-rail',
              domain: env.APP_ORIGIN ?? 'https://rail.freebangla.com',
              liveFeedProvider: env.LIVE_FEED_PROVIDER ?? 'disabled',
              timeUtc: new Date().toISOString(),
            }),
          );
        }

        // Public BR Notices
        if (path === '/api/notices' && method === 'GET') {
          return applySecurityHeaders(await handleListNotices(env, false));
        }

        // Incoming Telegram Bot Webhook (verified via X-Telegram-Bot-Api-Secret-Token)
        if (path === '/api/telegram/webhook' && method === 'POST') {
          return applySecurityHeaders(await handleTelegramWebhook(request, env));
        }

        // Public billing config (returns billingEnabled flag & plan pricing)
        if (path === '/api/billing/config' && method === 'GET') {
          return applySecurityHeaders(handleGetBillingConfig(env));
        }

        // Strictly read-only RAR-AI tool endpoints (Bearer RAR_AI_READ_TOKEN or approved session)
        if (path.startsWith('/api/v1/ai/')) {
          return applySecurityHeaders(await handleAiReadRoute(request, path, env));
        }

        // Auth endpoints
        if (path === '/api/auth/register' && method === 'POST') {
          return applySecurityHeaders(await handleRegister(request, env));
        }
        if (path === '/api/auth/login' && method === 'POST') {
          return applySecurityHeaders(await handleLogin(request, env));
        }
        if (path === '/api/auth/telegram-miniapp' && method === 'POST') {
          return applySecurityHeaders(await handleTelegramMiniAppAuth(request, env));
        }
        if (path === '/api/auth/logout' && method === 'POST') {
          return applySecurityHeaders(
            json({ ok: true }, 200, { 'set-cookie': clearSessionCookie(request.url) }),
          );
        }
        if (path === '/api/auth/me' && method === 'GET') {
          const user = await getAuthenticatedUser(request, env);
          return applySecurityHeaders(json({ user }));
        }

        // Protected routes below require authenticated user
        const user = await getAuthenticatedUser(request, env);
        if (!user) {
          return applySecurityHeaders(json({ error: 'UNAUTHENTICATED' }, 401));
        }

        // Admin-only routes
        if (path.startsWith('/api/admin/')) {
          if (user.role !== 'admin' || user.status !== 'approved') {
            return applySecurityHeaders(json({ error: 'FORBIDDEN' }, 403));
          }
          if (path === '/api/admin/users' && method === 'GET') {
            return applySecurityHeaders(await handleAdminListUsers(env));
          }
          const userMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
          if (userMatch && method === 'PATCH') {
            return applySecurityHeaders(await handleAdminUpdateUser(userMatch[1], user, request, env));
          }
          if (path === '/api/admin/notices' && method === 'GET') {
            return applySecurityHeaders(await handleListNotices(env, true));
          }
          if (path === '/api/admin/notices' && method === 'POST') {
            return applySecurityHeaders(await handleAdminCreateNotice(request, env));
          }
          const noticeMatch = path.match(/^\/api\/admin\/notices\/([^/]+)$/);
          if (noticeMatch && method === 'PATCH') {
            return applySecurityHeaders(await handleAdminToggleNotice(noticeMatch[1], request, env));
          }
          if (path === '/api/admin/payments' && method === 'GET') {
            return applySecurityHeaders(await handleAdminListPayments(env));
          }
          const payMatch = path.match(/^\/api\/admin\/payments\/([^/]+)$/);
          if (payMatch && method === 'PATCH') {
            return applySecurityHeaders(await handleAdminReviewPayment(payMatch[1], user, request, env));
          }
          return applySecurityHeaders(json({ error: 'NOT_FOUND' }, 404));
        }

        // Member billing endpoints (available to signed-in users so expired/free users can renew)
        if (path === '/api/billing/my-requests' && method === 'GET') {
          return applySecurityHeaders(await handleListMyPayments(user, env));
        }
        if (path === '/api/billing/submit' && method === 'POST') {
          return applySecurityHeaders(await handleSubmitPayment(user, request, env));
        }

        // Approved + active subscription gate for member endpoints
        if (!isPlanActive(user)) {
          return applySecurityHeaders(
            json(
              {
                error: user.status === 'pending' ? 'PENDING_APPROVAL' : 'ACCESS_INACTIVE',
                status: user.status,
              },
              403,
            ),
          );
        }

        // Telegram Chat ID link
        if (path === '/api/telegram/link' && method === 'POST') {
          return applySecurityHeaders(await handleLinkTelegram(user, request, env));
        }

        // Trip Watches (Drop Sniper Reminders)
        if (path === '/api/watches' && method === 'GET') {
          return applySecurityHeaders(await handleListWatches(user, env));
        }
        if (path === '/api/watches' && method === 'POST') {
          return applySecurityHeaders(await handleCreateWatch(user, request, env));
        }
        const watchMatch = path.match(/^\/api\/watches\/([^/]+)$/);
        if (watchMatch && method === 'DELETE') {
          return applySecurityHeaders(await handleDeleteWatch(user, watchMatch[1], env));
        }

        // Family Group Booking War-Room (4–16 seats multi-slot sync)
        if (path === '/api/group-plans' && method === 'GET') {
          return applySecurityHeaders(await handleListGroupPlans(user, env));
        }
        if (path === '/api/group-plans' && method === 'POST') {
          return applySecurityHeaders(await handleCreateGroupPlan(user, request, env));
        }
        const planDeleteMatch = path.match(/^\/api\/group-plans\/([^/]+)$/);
        if (planDeleteMatch && method === 'DELETE') {
          return applySecurityHeaders(await handleDeleteGroupPlan(user, planDeleteMatch[1], env));
        }
        const slotMatch = path.match(/^\/api\/group-plans\/([^/]+)\/slots\/([^/]+)$/);
        if (slotMatch && method === 'PATCH') {
          return applySecurityHeaders(await handleUpdateGroupSlot(user, slotMatch[1], slotMatch[2], request, env));
        }

        // Private Family "I'm Inside Train" Live Check-ins
        if (path === '/api/checkins' && method === 'GET') {
          return applySecurityHeaders(await handleListCheckins(env, url.searchParams.get('train')));
        }
        if (path === '/api/checkins' && method === 'POST') {
          return applySecurityHeaders(await handleCreateCheckin(user, request, env));
        }

        return applySecurityHeaders(json({ error: 'NOT_FOUND' }, 404));
      } catch (err) {
        console.error('API Error:', err instanceof Error ? err.message : 'unknown');
        return applySecurityHeaders(json({ error: 'INTERNAL_ERROR' }, 500));
      }
    }

    // Serve static SPA assets
    const assetResponse = await env.ASSETS.fetch(request);
    return applySecurityHeaders(assetResponse);
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runMasterCron(env));
  },
};
