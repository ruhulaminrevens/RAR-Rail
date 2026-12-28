import type { PlanTier, PublicUser, UserRole, UserStatus } from '../../../shared/types';
import type { MemberDetails } from '../../../shared/account';
import { logActivity, readActivity } from '../activity';
import { json, mapDbUser } from '../auth';
import { hashPassword } from '../crypto';
import type { Env } from '../env';
import { broadcast } from '../notify';
import { endSessions, toBase32, turnOff } from '../two-factor';

type UserRow = Parameters<typeof mapDbUser>[0];
type MemberRow = UserRow & { photo: string | null; two_factor: number; push_devices: number };

const MEMBERS = `SELECT u.*, p.data_url AS photo, s.totp_enabled_at IS NOT NULL AS two_factor,
    (SELECT COUNT(*) FROM push_subscriptions d WHERE d.user_id = u.id) AS push_devices
  FROM users u
  LEFT JOIN user_security s ON s.user_id = u.id
  LEFT JOIN user_photos p ON p.user_id = u.id`;

const toMember = (row: MemberRow): MemberDetails => ({
  ...mapDbUser(row),
  photo: row.photo,
  twoFactor: Boolean(row.two_factor),
  pushDevices: row.push_devices,
});

const findUser = (env: Env, id: string) => env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').bind(id).first<UserRow>();

export async function handleAdminListUsers(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(`${MEMBERS} ORDER BY u.created_at DESC LIMIT 200`).all<MemberRow>();
  return json({ users: results.map(toMember) });
}

/** Gives a member who cannot sign in a new password. The admin sees it once and passes it on. */
export async function handleAdminResetPassword(userId: string, admin: PublicUser, env: Env): Promise<Response> {
  if (userId === admin.id) return json({ error: 'USE_SETTINGS', message: 'Change your own password in Settings.' }, 400);
  const row = await findUser(env, userId);
  if (!row) return json({ error: 'NOT_FOUND' }, 404);
  const password = toBase32(crypto.getRandomValues(new Uint8Array(10))).slice(0, 12).toLowerCase();
  await env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .bind(await hashPassword(password), new Date().toISOString(), userId)
    .run();
  await endSessions(env, userId);
  await logActivity(env, admin, 'password_reset', row.name);
  return json({ password });
}

/** For a lost phone: turns two-step sign-in off, or ends every session of a member. */
export async function handleAdminSecurity(userId: string, admin: PublicUser, request: Request, env: Env): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (userId === admin.id) return json({ error: 'USE_SETTINGS', message: 'Change your own security in Settings.' }, 400);
  const row = await findUser(env, userId);
  if (!row) return json({ error: 'NOT_FOUND' }, 404);
  if (body.action === 'two_factor_off') {
    await turnOff(env, userId);
    await logActivity(env, admin, 'two_factor_off', row.name);
  } else if (body.action === 'sign_out') {
    await endSessions(env, userId);
    await logActivity(env, admin, 'signed_out_everywhere', row.name);
  } else {
    return json({ error: 'VALIDATION_ERROR' }, 422);
  }
  return json({ ok: true });
}

export async function handleAdminActivity(request: Request, env: Env): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const limit = Math.min(100, Math.max(1, Number(query.get('limit')) || 8));
  return json(await readActivity(env, query.get('before'), limit));
}

export async function handleAdminUpdateUser(
  userId: string,
  adminUser: PublicUser,
  request: Request,
  env: Env,
): Promise<Response> {
  let body: {
    name?: string;
    status?: UserStatus;
    role?: UserRole;
    planTier?: PlanTier;
    planExpiresAt?: string | null;
    maxActiveWatches?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  if (userId === adminUser.id && body.status && body.status !== 'approved') {
    return json({ error: 'CANNOT_SUSPEND_SELF', message: 'You cannot suspend your own admin account.' }, 400);
  }

  const existing = await findUser(env, userId);
  if (!existing) return json({ error: 'NOT_FOUND' }, 404);

  const nextName = body.name === undefined ? existing.name : String(body.name).trim();
  if (nextName.length < 2 || nextName.length > 60) {
    return json({ error: 'VALIDATION_ERROR', message: 'A name has 2 to 60 characters.' }, 422);
  }
  const nextStatus = body.status ?? existing.status;
  const nextRole = body.role ?? existing.role;
  const nextPlan = body.planTier ?? existing.plan_tier;
  const nextExpires = body.planExpiresAt === undefined ? existing.plan_expires_at : body.planExpiresAt;
  const nextMaxWatches =
    typeof body.maxActiveWatches === 'number'
      ? Math.max(1, Math.min(100, Math.floor(body.maxActiveWatches)))
      : nextPlan === existing.plan_tier
        ? existing.max_active_watches
        : nextPlan === 'family_free' || nextPlan === 'pro'
          ? 25
          : 5;

  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE users
     SET name = ?, status = ?, role = ?, plan_tier = ?, plan_expires_at = ?, max_active_watches = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(nextName, nextStatus, nextRole, nextPlan, nextExpires, nextMaxWatches, nowIso, userId)
    .run();

  const changes = [
    ['name', existing.name, nextName],
    ['status', existing.status, nextStatus],
    ['role', existing.role, nextRole],
    ['plan', existing.plan_tier, nextPlan],
    ['until', existing.plan_expires_at?.slice(0, 10) ?? '-', nextExpires?.slice(0, 10) ?? '-'],
    ['alerts', existing.max_active_watches, nextMaxWatches],
  ].filter(([, before, after]) => before !== after);
  if (changes.length) {
    await logActivity(env, adminUser, 'member_changed', nextName, changes.map(([what, before, after]) => `${what}: ${before} → ${after}`).join(' · '));
  }

  const updated = await env.DB.prepare(`${MEMBERS} WHERE u.id = ?`).bind(userId).first<MemberRow>();
  return json({ user: updated ? toMember(updated) : null });
}

export async function handleAdminCreateNotice(
  admin: PublicUser,
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  let body: {
    titleBn?: string;
    titleEn?: string;
    bodyBn?: string;
    bodyEn?: string;
    severity?: 'info' | 'warning' | 'critical';
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const titleBn = (body.titleBn ?? '').trim();
  const titleEn = (body.titleEn ?? titleBn).trim();
  const bodyBn = (body.bodyBn ?? '').trim();
  const bodyEn = (body.bodyEn ?? bodyBn).trim();
  const severity = body.severity === 'critical' || body.severity === 'info' ? body.severity : 'warning';

  if (!titleBn || !bodyBn) {
    return json({ error: 'VALIDATION_ERROR', message: 'Notice title and body are required.' }, 422);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO route_notices (id, title_bn, title_en, body_bn, body_en, severity, active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
  )
    .bind(id, titleBn, titleEn, bodyBn, bodyEn, severity, createdAt)
    .run();
  await logActivity(env, admin, 'notice_published', titleBn);
  ctx.waitUntil(broadcast(env, 'notice', { title: titleBn, body: bodyBn, tag: `notice-${id}` }));

  return json(
    {
      notice: { id, titleBn, titleEn, bodyBn, bodyEn, severity, active: true, createdAt },
    },
    201,
  );
}

export async function handleAdminToggleNotice(noticeId: string, admin: PublicUser, request: Request, env: Env): Promise<Response> {
  let body: { active?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  await env.DB.prepare('UPDATE route_notices SET active = ? WHERE id = ?')
    .bind(body.active ? 1 : 0, noticeId)
    .run();
  const notice = await env.DB.prepare('SELECT title_bn FROM route_notices WHERE id = ?').bind(noticeId).first<{ title_bn: string }>();
  if (notice) await logActivity(env, admin, 'notice_toggled', notice.title_bn, body.active ? 'on' : 'off');
  return json({ ok: true });
}
