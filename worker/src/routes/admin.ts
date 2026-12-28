import type { PlanTier, PublicUser, UserRole, UserStatus } from '../../../shared/types';
import { json, mapDbUser } from '../auth';
import type { Env } from '../env';
import { broadcast } from '../notify';

export async function handleAdminListUsers(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT 200').all();
  const users = (results as unknown as Array<Parameters<typeof mapDbUser>[0]>).map(mapDbUser);
  return json({ users });
}

export async function handleAdminUpdateUser(
  userId: string,
  adminUser: PublicUser,
  request: Request,
  env: Env,
): Promise<Response> {
  let body: {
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

  const existing = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
    .bind(userId)
    .first<Parameters<typeof mapDbUser>[0]>();
  if (!existing) return json({ error: 'NOT_FOUND' }, 404);

  const nextStatus = body.status ?? existing.status;
  const nextRole = body.role ?? existing.role;
  const nextPlan = body.planTier ?? existing.plan_tier;
  const nextExpires = body.planExpiresAt === undefined ? existing.plan_expires_at : body.planExpiresAt;
  const nextMaxWatches =
    typeof body.maxActiveWatches === 'number'
      ? Math.max(1, Math.min(100, Math.floor(body.maxActiveWatches)))
      : nextPlan === 'family_free' || nextPlan === 'pro'
        ? 25
        : 5;

  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE users
     SET status = ?, role = ?, plan_tier = ?, plan_expires_at = ?, max_active_watches = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(nextStatus, nextRole, nextPlan, nextExpires, nextMaxWatches, nowIso, userId)
    .run();

  const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
    .bind(userId)
    .first<Parameters<typeof mapDbUser>[0]>();

  return json({ user: updated ? mapDbUser(updated) : null });
}

export async function handleAdminCreateNotice(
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
  ctx.waitUntil(broadcast(env, 'notice', { title: titleBn, body: bodyBn, tag: `notice-${id}` }));

  return json(
    {
      notice: { id, titleBn, titleEn, bodyBn, bodyEn, severity, active: true, createdAt },
    },
    201,
  );
}

export async function handleAdminToggleNotice(noticeId: string, request: Request, env: Env): Promise<Response> {
  let body: { active?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  await env.DB.prepare('UPDATE route_notices SET active = ? WHERE id = ?')
    .bind(body.active ? 1 : 0, noticeId)
    .run();
  return json({ ok: true });
}
