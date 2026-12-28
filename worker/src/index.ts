import {
  clearSessionCookie,
  getAuthenticatedUser,
  handleLogin,
  handleRegister,
  handleTelegramMiniAppAuth,
  isPlanActive,
  json,
} from './auth';
import { runMasterCron } from './cron';
import type { Env } from './env';
import { handleAccountRoute } from './routes/account';
import {
  handleAdminActivity,
  handleAdminCreateNotice,
  handleAdminListUsers,
  handleAdminResetPassword,
  handleAdminSecurity,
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
import { handleRailChat } from './routes/ai-chat';
import {
  handleAdminListPayments,
  handleAdminReviewPayment,
  handleGetBillingConfig,
  handleListMyPayments,
  handleSubmitPayment,
} from './routes/billing';
import {
  handleAdminPutExtension,
  handleAdminSyncExtension,
  handleDownloadExtension,
  handleGetExtension,
} from './routes/extensions';
import { getRailwayStatus, getTimetableUpdates, loadTimetable, syncRailwayNow } from './railway-sync';
import { handleLiveRoute } from './routes/live';
import {
  handleCreateAlarm,
  handleDeleteAlarm,
  handleGetNotify,
  handleSaveNotifyPrefs,
  handleSubscribePush,
  handleTestNotify,
  handleUnsubscribePush,
} from './routes/notify';
import { handleWindowClientRoute, handleWindowsRoute } from './routes/run-windows';
import { handleTelegramWebhook } from './routes/telegram';

function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('x-content-type-options', 'nosniff');
  // Telegram Web opens the Mini App in a frame; x-frame-options cannot allow a single other site.
  headers.set('content-security-policy', "frame-ancestors 'self' https://web.telegram.org");
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('permissions-policy', 'geolocation=(self), camera=(), microphone=()');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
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

        // Public timetable changes since this version of the app was built
        if (path === '/api/timetable' && method === 'GET') {
          return applySecurityHeaders(json(await getTimetableUpdates(env)));
        }

        // Railway windows of the extension, each with its own key instead of a session
        if (path.startsWith('/api/window/')) {
          return applySecurityHeaders(await handleWindowClientRoute(request, path, env, ctx));
        }

        // Everything below may use train times
        await loadTimetable(env);

        // Incoming Telegram Bot Webhook (verified via X-Telegram-Bot-Api-Secret-Token)
        if (path === '/api/telegram/webhook' && method === 'POST') {
          return applySecurityHeaders(await handleTelegramWebhook(request, env));
        }

        // Public billing config (returns billingEnabled flag & plan pricing)
        if (path === '/api/billing/config' && method === 'GET') {
          return applySecurityHeaders(handleGetBillingConfig(env));
        }

        // Strictly read-only RAR-AI tool endpoints (Bearer RAR_AI_READ_TOKEN or approved session)
        if (path.startsWith('/api/v1/ai/') && path !== '/api/v1/ai/chat') {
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
            json({ ok: true }, 200, { 'set-cookie': clearSessionCookie(request) }),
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

        // Own profile, password and two-step sign-in
        if (path === '/api/account' || path.startsWith('/api/account/')) {
          return applySecurityHeaders(await handleAccountRoute(user, request, path, env));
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
          const resetMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/password$/);
          if (resetMatch && method === 'POST') {
            return applySecurityHeaders(await handleAdminResetPassword(resetMatch[1], user, env));
          }
          const securityMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/security$/);
          if (securityMatch && method === 'POST') {
            return applySecurityHeaders(await handleAdminSecurity(securityMatch[1], user, request, env));
          }
          if (path === '/api/admin/activity' && method === 'GET') {
            return applySecurityHeaders(await handleAdminActivity(request, env));
          }
          if (path === '/api/admin/railway' && method === 'GET') {
            return applySecurityHeaders(json(await getRailwayStatus(env, 0)));
          }
          if (path === '/api/admin/railway' && method === 'POST') {
            const { since } = (await request.json().catch(() => ({}))) as { since?: unknown };
            return applySecurityHeaders(json(await syncRailwayNow(env, typeof since === 'number' ? since : null)));
          }
          if (path === '/api/admin/notices' && method === 'GET') {
            return applySecurityHeaders(await handleListNotices(env, true));
          }
          if (path === '/api/admin/notices' && method === 'POST') {
            return applySecurityHeaders(await handleAdminCreateNotice(user, request, env, ctx));
          }
          const noticeMatch = path.match(/^\/api\/admin\/notices\/([^/]+)$/);
          if (noticeMatch && method === 'PATCH') {
            return applySecurityHeaders(await handleAdminToggleNotice(noticeMatch[1], user, request, env));
          }
          if (path === '/api/admin/payments' && method === 'GET') {
            return applySecurityHeaders(await handleAdminListPayments(env));
          }
          const payMatch = path.match(/^\/api\/admin\/payments\/([^/]+)$/);
          if (payMatch && method === 'PATCH') {
            return applySecurityHeaders(await handleAdminReviewPayment(payMatch[1], user, request, env));
          }
          if (path === '/api/admin/extension/sync' && method === 'POST') {
            return applySecurityHeaders(await handleAdminSyncExtension(env));
          }
          const extensionMatch = path.match(/^\/api\/admin\/extension\/([^/]+)$/);
          if (extensionMatch && method === 'PUT') {
            return applySecurityHeaders(await handleAdminPutExtension(decodeURIComponent(extensionMatch[1]), request, env));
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

        if (path === '/api/notify/push' && method === 'DELETE') {
          return applySecurityHeaders(await handleUnsubscribePush(user, request, env));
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

        // Browser extension download
        if (path === '/api/extension' && method === 'GET') {
          return applySecurityHeaders(await handleGetExtension(env));
        }
        if (path === '/api/extension/file' && method === 'GET') {
          return applySecurityHeaders(await handleDownloadExtension(env));
        }

        // RAR AI chat (approved members only)
        if (path === '/api/v1/ai/chat' && method === 'POST') {
          return applySecurityHeaders(await handleRailChat(user, request, env));
        }

        // Notification channels, phone push and destination alarms
        if (path === '/api/notify' && method === 'GET') {
          return applySecurityHeaders(await handleGetNotify(user, env));
        }
        if (path === '/api/notify' && method === 'PUT') {
          return applySecurityHeaders(await handleSaveNotifyPrefs(user, request, env));
        }
        if (path === '/api/notify/push' && method === 'POST') {
          return applySecurityHeaders(await handleSubscribePush(user, request, env));
        }
        if (path === '/api/notify/test' && method === 'POST') {
          return applySecurityHeaders(await handleTestNotify(user, env));
        }
        if (path === '/api/alarms' && method === 'POST') {
          return applySecurityHeaders(await handleCreateAlarm(user, request, env));
        }
        const alarmMatch = path.match(/^\/api\/alarms\/([^/]+)$/);
        if (alarmMatch && method === 'DELETE') {
          return applySecurityHeaders(await handleDeleteAlarm(user, alarmMatch[1], env));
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

        // Family Group Booking War-Room (multi-slot sync)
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

        // Runs in the family's railway windows
        if (path === '/api/windows' || path.startsWith('/api/windows/')) {
          return applySecurityHeaders(await handleWindowsRoute(user, request, path, env));
        }

        // Live trains, day reports and train chat
        if (path === '/api/live' || path.startsWith('/api/live/')) {
          return applySecurityHeaders(await handleLiveRoute(user, request, path, env, ctx));
        }

        // Private Family "I'm Inside Train" Live Check-ins
        if (path === '/api/checkins' && method === 'GET') {
          return applySecurityHeaders(await handleListCheckins(env, url.searchParams.get('train')));
        }
        if (path === '/api/checkins' && method === 'POST') {
          return applySecurityHeaders(await handleCreateCheckin(user, request, env, ctx));
        }

        return applySecurityHeaders(json({ error: 'NOT_FOUND' }, 404));
      } catch (err) {
        console.error('API Error:', err instanceof Error ? err.message : 'unknown');
        return applySecurityHeaders(json({ error: 'INTERNAL_ERROR' }, 500));
      }
    }

    // Serve static SPA assets
    const assetResponse = await env.ASSETS.fetch(request);
    // A missing file gets the start page too, which a browser would save as if it were that script or font
    if (/\.\w+$/.test(path) && !path.endsWith('.html') && assetResponse.headers.get('content-type')?.startsWith('text/html')) {
      return applySecurityHeaders(new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } }));
    }
    return applySecurityHeaders(assetResponse);
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runMasterCron(env));
  },
};
