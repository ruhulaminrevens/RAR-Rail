import { MIN_NEW_PASSWORD, PHOTO_MAX_CHARS, type AccountInfo } from '../../../shared/account';
import type { PublicUser } from '../../../shared/types';
import { logActivity } from '../activity';
import { json, newSessionCookie } from '../auth';
import { hashPassword, verifyPassword } from '../crypto';
import type { Env } from '../env';
import { clearTries, endSessions, finishSetup, hasTwoFactor, startSetup, takeTry, turnOff, useCode } from '../two-factor';

const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

const fail = (status: number, error: string, message: string) => json({ error, message }, status);
const tooMany = () => fail(429, 'TOO_MANY_TRIES', 'Too many wrong tries. Wait 15 minutes.');
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

async function accountInfo(user: PublicUser, env: Env): Promise<AccountInfo> {
  const [twoFactor, codes, photo] = await Promise.all([
    hasTwoFactor(env, user.id),
    env.DB.prepare('SELECT COUNT(*) AS n FROM recovery_codes WHERE user_id = ?').bind(user.id).first<{ n: number }>(),
    env.DB.prepare('SELECT data_url FROM user_photos WHERE user_id = ?').bind(user.id).first<{ data_url: string }>(),
  ]);
  return { twoFactor, recoveryCodesLeft: codes?.n ?? 0, photo: photo?.data_url ?? null };
}

/** Null when the password is right, otherwise the answer to send. */
async function refusePassword(user: PublicUser, password: string, env: Env): Promise<Response | null> {
  if (!(await takeTry(env, user.id))) return tooMany();
  const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(user.id).first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(password, row.password_hash))) return fail(403, 'WRONG_PASSWORD', 'The password is not right.');
  await clearTries(env, user.id);
  return null;
}

async function refuseCode(user: PublicUser, code: string, env: Env): Promise<Response | null> {
  if (!(await takeTry(env, user.id))) return tooMany();
  if (!(await useCode(env, user.id, code))) return fail(403, 'INVALID_CODE', 'The code is not right.');
  await clearTries(env, user.id);
  return null;
}

async function saveProfile(user: PublicUser, body: Record<string, unknown>, env: Env): Promise<Response> {
  const now = new Date().toISOString();
  if (body.name !== undefined) {
    const name = text(body.name).trim();
    if (name.length < 2 || name.length > 60) return fail(422, 'VALIDATION_ERROR', 'A name has 2 to 60 characters.');
    await env.DB.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?').bind(name, now, user.id).run();
  }
  if (body.photo === null) {
    await env.DB.prepare('DELETE FROM user_photos WHERE user_id = ?').bind(user.id).run();
  } else if (body.photo !== undefined) {
    const photo = text(body.photo);
    if (photo.length > PHOTO_MAX_CHARS || !PHOTO.test(photo)) return fail(422, 'INVALID_PHOTO', 'This picture cannot be used.');
    await env.DB.prepare(
      `INSERT INTO user_photos (user_id, data_url, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET data_url = excluded.data_url, updated_at = excluded.updated_at`,
    )
      .bind(user.id, photo, now)
      .run();
  }
  return json({ ok: true });
}

async function changePassword(user: PublicUser, body: Record<string, unknown>, request: Request, env: Env): Promise<Response> {
  const next = text(body.next);
  if (next.length < MIN_NEW_PASSWORD || next.length > 200) {
    return fail(422, 'WEAK_PASSWORD', `The new password needs at least ${MIN_NEW_PASSWORD} characters.`);
  }
  const refused = await refusePassword(user, text(body.current), env);
  if (refused) return refused;
  await env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .bind(await hashPassword(next), new Date().toISOString(), user.id)
    .run();
  // Everyone else who is signed in to this account is out; this device gets a new session
  await endSessions(env, user.id);
  await logActivity(env, user, 'password_changed', user.name);
  return json({ ok: true }, 200, { 'set-cookie': await newSessionCookie(user.id, request, env) });
}

/** The signed-in member's own profile, password and two-step sign-in. */
export async function handleAccountRoute(user: PublicUser, request: Request, path: string, env: Env): Promise<Response> {
  const method = request.method;
  if (path === '/api/account' && method === 'GET') return json(await accountInfo(user, env));

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== 'object' || parsed === null) throw new Error();
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  if (path === '/api/account' && method === 'PATCH') return saveProfile(user, body, env);
  if (path === '/api/account/password' && method === 'POST') return changePassword(user, body, request, env);
  if (path === '/api/account/unlock' && method === 'POST') {
    return (await refusePassword(user, text(body.password), env)) ?? json({ ok: true });
  }

  if (path === '/api/account/2fa') {
    const on = await hasTwoFactor(env, user.id);
    if (method === 'POST') {
      if (on) return fail(409, 'ALREADY_ON', 'Two-step sign-in is already on.');
      return (await refusePassword(user, text(body.password), env)) ?? json(await startSetup(env, user.id, user.email));
    }
    if (method === 'PUT') {
      if (on) return fail(409, 'ALREADY_ON', 'Two-step sign-in is already on.');
      const refused = await refuseCode(user, text(body.code), env);
      if (refused) return refused;
      const recoveryCodes = await finishSetup(env, user.id);
      await logActivity(env, user, 'two_factor_on', user.name);
      return json({ recoveryCodes });
    }
    if (method === 'DELETE') {
      const refused = await refuseCode(user, text(body.code), env);
      if (refused) return refused;
      await turnOff(env, user.id);
      await logActivity(env, user, 'two_factor_off', user.name);
      return json({ ok: true });
    }
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
