import type { PlanTier, PublicUser, UserRole, UserStatus } from '../../shared/types';
import { logActivity } from './activity';
import { hashPassword, SESSION_TTL_SECONDS, signSessionToken, verifyPassword, verifySessionToken, verifyTelegramInitData } from './crypto';
import type { Env } from './env';
import { clearTries, hasTwoFactor, takeTry, useCode } from './two-factor';

export const SESSION_COOKIE_NAME = 'rar_rail_session';

interface DbUserRow {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  plan_tier: PlanTier;
  plan_expires_at: string | null;
  max_active_watches: number;
  telegram_chat_id: string | null;
  created_at: string;
}

export function mapDbUser(row: DbUserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone,
    role: row.role,
    status: row.status,
    planTier: row.plan_tier,
    planExpiresAt: row.plan_expires_at,
    maxActiveWatches: row.max_active_watches,
    telegramChatId: row.telegram_chat_id,
    createdAt: row.created_at,
  };
}

export function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  });
}

function getSessionSecret(env: Env): string {
  return env.SESSION_SECRET || 'dev-local-insecure-session-secret-change-in-prod';
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

/** Sent by the web client only when it runs inside another site's frame (Telegram Web Mini App). */
function isEmbedded(request: Request): boolean {
  return request.url.startsWith('https://') && request.headers.get('x-rar-embedded') === '1';
}

export function makeSessionCookie(token: string, request: Request): string {
  const isHttps = request.url.startsWith('https://');
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    // Lax cookies are never sent from a cross-site frame; Partitioned keeps this one inside that frame only.
    ...(isEmbedded(request) ? ['SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

export async function newSessionCookie(userId: string, request: Request, env: Env): Promise<string> {
  return makeSessionCookie(await signSessionToken(userId, getSessionSecret(env)), request);
}

export function clearSessionCookie(request: Request): string {
  const isHttps = request.url.startsWith('https://');
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    ...(isEmbedded(request) ? ['SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
    'Max-Age=0',
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

export async function getAuthenticatedUser(request: Request, env: Env): Promise<PublicUser | null> {
  const cookies = parseCookies(request.headers.get('cookie'));
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const payload = await verifySessionToken(token, getSessionSecret(env));
  if (!payload) return null;

  const row = await env.DB.prepare(
    'SELECT u.*, s.sessions_from FROM users u LEFT JOIN user_security s ON s.user_id = u.id WHERE u.id = ? LIMIT 1',
  )
    .bind(payload.sub)
    .first<DbUserRow & { sessions_from: number | null }>();

  if (!row) return null;
  // Signed out everywhere, for example by a password change, after this session was made
  if ((payload.iat ?? payload.exp - SESSION_TTL_SECONDS) < (row.sessions_from ?? 0)) return null;
  return mapDbUser(row);
}

export async function getUserById(env: Env, id: string): Promise<PublicUser | null> {
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').bind(id).first<DbUserRow>();
  return row && mapDbUser(row);
}

export function isPlanActive(user: PublicUser): boolean {
  if (user.status !== 'approved') return false;
  if (user.role === 'admin' || user.planTier === 'family_free') return true;
  if (!user.planExpiresAt) return true;
  return Date.parse(user.planExpiresAt) > Date.now();
}

export async function handleRegister(request: Request, env: Env): Promise<Response> {
  let body: { email?: string; password?: string; name?: string; phone?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';
  const name = (body.name ?? '').trim();
  const phone = (body.phone ?? '').trim() || null;

  if (!email || !email.includes('@') || name.length < 2 || password.length < 8) {
    return json(
      { error: 'VALIDATION_ERROR', message: 'Valid email, name (2+ chars), and password (8+ chars) required.' },
      422,
    );
  }

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
    .bind(email)
    .first();
  if (existing) {
    return json({ error: 'EMAIL_EXISTS', message: 'An account with this email already exists.' }, 409);
  }

  // First user matching ADMIN_EMAIL (or very first user in fresh DB if ADMIN_EMAIL unset) becomes Super Admin
  const countRow = await env.DB.prepare('SELECT COUNT(*) as total FROM users').first<{ total: number }>();
  const isFirstUser = (countRow?.total ?? 0) === 0;
  const adminEmail = (env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const isBootstrapAdmin = (adminEmail && email === adminEmail) || (!adminEmail && isFirstUser);

  const role: UserRole = isBootstrapAdmin ? 'admin' : 'user';
  const status: UserStatus = isBootstrapAdmin ? 'approved' : 'pending';
  const planTier: PlanTier = isBootstrapAdmin ? 'family_free' : 'free';
  const maxActiveWatches = isBootstrapAdmin ? 50 : 5;

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  await env.DB.prepare(
    `INSERT INTO users (id, email, name, phone, password_hash, role, status, plan_tier, max_active_watches, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, email, name, phone, passwordHash, role, status, planTier, maxActiveWatches, nowIso, nowIso)
    .run();

  const user: PublicUser = {
    id,
    email,
    name,
    phone,
    role,
    status,
    planTier,
    planExpiresAt: null,
    maxActiveWatches,
    telegramChatId: null,
    createdAt: nowIso,
  };

  await logActivity(env, user, 'register', name);
  return json(
    { user, message: status === 'approved' ? 'Admin account activated.' : 'Registration received. Awaiting admin approval.' },
    201,
    { 'set-cookie': await newSessionCookie(id, request, env) },
  );
}

export async function handleLogin(request: Request, env: Env): Promise<Response> {
  let body: { email?: string; password?: string; code?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';
  if (!email || !password) {
    return json({ error: 'VALIDATION_ERROR', message: 'Email and password are required.' }, 422);
  }

  let row = await env.DB.prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
    .bind(email)
    .first<DbUserRow>();

  // Optional one-time bootstrap of Super Admin if configured via Wrangler secrets and not yet in D1
  if (
    !row &&
    env.ADMIN_EMAIL &&
    env.ADMIN_BOOTSTRAP_PASSWORD &&
    email === env.ADMIN_EMAIL.trim().toLowerCase() &&
    password === env.ADMIN_BOOTSTRAP_PASSWORD
  ) {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const passwordHash = await hashPassword(password);
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, phone, password_hash, role, status, plan_tier, max_active_watches, created_at, updated_at)
       VALUES (?, ?, 'Super Admin', NULL, ?, 'admin', 'approved', 'family_free', 50, ?, ?)`,
    )
      .bind(id, email, passwordHash, nowIso, nowIso)
      .run();
    row = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').bind(id).first<DbUserRow>();
  }

  if (!row) {
    return json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' }, 401);
  }

  const valid = await verifyPassword(password, row.password_hash);
  if (!valid) {
    return json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' }, 401);
  }

  if (await hasTwoFactor(env, row.id)) {
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    if (!code) return json({ error: 'CODE_REQUIRED', message: 'Enter the code from your authenticator app.' }, 401);
    if (!(await takeTry(env, row.id))) {
      return json({ error: 'TOO_MANY_TRIES', message: 'Too many wrong tries. Wait 15 minutes.' }, 429);
    }
    if (!(await useCode(env, row.id, code))) return json({ error: 'INVALID_CODE', message: 'The code is not right.' }, 401);
    await clearTries(env, row.id);
  }

  await logActivity(env, row, 'sign_in', row.name);
  return json({ user: mapDbUser(row) }, 200, { 'set-cookie': await newSessionCookie(row.id, request, env) });
}

export async function handleTelegramMiniAppAuth(request: Request, env: Env): Promise<Response> {
  if (!env.TELEGRAM_BOT_TOKEN) {
    return json({ error: 'TELEGRAM_NOT_CONFIGURED' }, 503);
  }
  let body: { initData?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }
  if (!body.initData) return json({ error: 'MISSING_INIT_DATA' }, 422);

  const verified = await verifyTelegramInitData(body.initData, env.TELEGRAM_BOT_TOKEN);
  if (!verified) return json({ error: 'INVALID_TELEGRAM_SIGNATURE' }, 401);

  const row = await env.DB.prepare('SELECT * FROM users WHERE telegram_chat_id = ? LIMIT 1')
    .bind(verified.telegramUserId)
    .first<DbUserRow>();

  if (!row) {
    return json(
      {
        error: 'TELEGRAM_NOT_LINKED',
        message: 'Sign in with email once and link your Telegram ID in Settings, or wait for Admin approval.',
        telegramUserId: verified.telegramUserId,
      },
      404,
    );
  }

  // Telegram alone is one step, so these members sign in with password and code here too
  if (await hasTwoFactor(env, row.id)) {
    return json({ error: 'CODE_REQUIRED', message: 'Sign in with your password and code.' }, 401);
  }

  await logActivity(env, row, 'sign_in', row.name, 'Telegram');
  return json({ user: mapDbUser(row) }, 200, { 'set-cookie': await newSessionCookie(row.id, request, env) });
}
