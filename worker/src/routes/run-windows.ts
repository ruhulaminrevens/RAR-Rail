import {
  COMMAND_TTL_MS,
  LINK_CODE_TTL_MS,
  MAX_WAIT_MS,
  type HeldNow,
  type RunItem,
  type RunWindow,
  type WindowState,
} from '../../../shared/run-windows';
import { MAX_IDS_AT_ONCE } from '../../../shared/family-launch';
import type { PublicUser } from '../../../shared/types';
import { getUserById, isPlanActive, json } from '../auth';
import { toBase64Url } from '../crypto';
import type { Env } from '../env';
import { loadPrefs, notifyUser } from '../notify';

const MAX_NUMBER = 50;
const MAX_BODY = 8000;
const UUID = /^[0-9a-f-]{36}$/;
const SECRET = /^[A-Za-z0-9_-]{43}$/;

// How soon a window asks again. Four windows left open all day stay far below the free daily limits.
const NEXT_WATCHED_MS = 2_000;
const NEXT_IDLE_MS = 20_000;
const NEXT_ASLEEP_MS = 60_000;
const WATCHED_MS = 45_000;
const ASLEEP_AFTER_MS = 12 * 60 * 60_000;
/** Extra time before a window that should have answered counts as closed. */
const LATE_MS = 12_000;

interface WindowRow {
  id: string;
  owner_id: string;
  number: number;
  code_until: number;
  token_hash: string | null;
  version: string | null;
  seen_at: number;
  next_ms: number;
  watched_at: number;
  state_json: string | null;
  command_id: string | null;
  command_json: string | null;
  command_until: number;
  release_at: number | null;
  taken_at: number | null;
  slot_id: string | null;
  held_json: string | null;
  stop_id: string | null;
}

const newSecret = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

async function hashOf(secret: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))));
}

function parse<T>(text: string | null): T | null {
  return text ? (JSON.parse(text) as T) : null;
}

function toWindow(row: WindowRow, now: number): RunWindow {
  return {
    number: row.number,
    linked: row.token_hash !== null,
    online: row.token_hash !== null && now - row.seen_at < row.next_ms + LATE_MS,
    version: row.version,
    state: parse<WindowState>(row.state_json),
    command:
      row.command_id && row.slot_id
        ? {
            id: row.command_id,
            slotId: row.slot_id,
            taken: row.taken_at !== null,
            expired: row.taken_at === null && row.command_until <= now,
            releaseAt: row.release_at,
          }
        : null,
    held: parse<HeldNow>(row.held_json),
  };
}

async function listWindows(user: PublicUser, env: Env): Promise<Response> {
  const now = Date.now();
  // Windows answer faster while somebody is looking
  await env.DB.prepare('UPDATE run_windows SET watched_at = ? WHERE owner_id = ? AND watched_at < ?')
    .bind(now, user.id, now - WATCHED_MS / 2)
    .run();
  const { results } = await env.DB.prepare('SELECT * FROM run_windows WHERE owner_id = ? ORDER BY number')
    .bind(user.id)
    .all<WindowRow>();
  return json({ windows: results.map((row) => toWindow(row, now)) });
}

function isRunItem(item: unknown): item is RunItem {
  const i = item as Partial<RunItem> | null;
  return Boolean(
    i &&
      Number.isInteger(i.number) &&
      typeof i.slotId === 'string' &&
      i.slotId.length <= 60 &&
      i.settings &&
      typeof i.settings === 'object' &&
      i.trip &&
      (['from', 'to', 'date', 'className'] as const).every((k) => typeof i.trip![k] === 'string'),
  );
}

/** Routes of the signed-in owner, under /api/windows. */
export async function handleWindowsRoute(user: PublicUser, request: Request, path: string, env: Env): Promise<Response> {
  const method = request.method;
  if (path === '/api/windows' && method === 'GET') return listWindows(user, env);

  const numberMatch = path.match(/^\/api\/windows\/(\d{1,2})$/);
  if (numberMatch && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM run_windows WHERE owner_id = ? AND number = ?').bind(user.id, Number(numberMatch[1])).run();
    return json({ ok: true });
  }
  if (method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json({ error: 'INVALID_JSON' }, 400);
  const now = Date.now();

  if (path === '/api/windows') {
    const number = body.number;
    if (typeof number !== 'number' || !Number.isInteger(number) || number < 1 || number > MAX_NUMBER) {
      return json({ error: 'VALIDATION_ERROR' }, 422);
    }
    const code = newSecret();
    // A window that is linked already keeps working until the new link is confirmed
    await env.DB.prepare(
      `INSERT INTO run_windows (id, owner_id, number, code_hash, code_until, watched_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (owner_id, number) DO UPDATE SET code_hash = excluded.code_hash, code_until = excluded.code_until`,
    )
      .bind(crypto.randomUUID(), user.id, number, await hashOf(code), now + LINK_CODE_TTL_MS, now)
      .run();
    return json({ code });
  }

  if (path === '/api/windows/run') {
    const items = Array.isArray(body.items) ? body.items : [];
    const releaseAt = typeof body.releaseAt === 'number' ? body.releaseAt : null;
    const valid =
      items.length > 0 &&
      items.length <= MAX_IDS_AT_ONCE &&
      items.every(isRunItem) &&
      new Set(items.map((i) => i.number)).size === items.length &&
      items.every((i) => JSON.stringify(i).length <= 3000) &&
      (releaseAt === null || (releaseAt > now && releaseAt - now <= MAX_WAIT_MS));
    if (!valid) return json({ error: 'VALIDATION_ERROR' }, 422);
    await env.DB.batch(
      (items as RunItem[]).map((item, index) =>
        env.DB.prepare(
          `UPDATE run_windows SET command_id = ?, command_json = ?, command_until = ?, release_at = ?, slot_id = ?,
             taken_at = NULL, held_json = NULL, stop_id = NULL
           WHERE owner_id = ? AND number = ? AND token_hash IS NOT NULL`,
        ).bind(
          crypto.randomUUID(),
          JSON.stringify({ trip: item.trip, settings: item.settings, place: [index, items.length] }),
          (releaseAt ?? now) + COMMAND_TTL_MS,
          releaseAt,
          item.slotId,
          user.id,
          item.number,
        ),
      ),
    );
    return listWindows(user, env);
  }

  if (path === '/api/windows/stop') {
    // A Run that no window has picked up yet is taken back; one that is going gets a stop
    await env.DB.prepare(
      `UPDATE run_windows SET stop_id = CASE WHEN taken_at IS NULL THEN NULL ELSE ? END,
         command_id = CASE WHEN taken_at IS NULL THEN NULL ELSE command_id END
       WHERE owner_id = ? AND command_id IS NOT NULL`,
    )
      .bind(crypto.randomUUID(), user.id)
      .run();
    return listWindows(user, env);
  }
  return json({ error: 'NOT_FOUND' }, 404);
}

// The extension calls from the railway site without cookies; the secret in the body is the only key.
const open = (data: unknown, status = 200): Response => json(data, status, { 'access-control-allow-origin': '*' });

function readHeld(value: unknown): HeldNow | null {
  const held = value as Partial<HeldNow> | null;
  if (!held || typeof held.coach !== 'string' || !/^[A-Z][A-Z0-9_-]{0,11}$/.test(held.coach) || !Array.isArray(held.seats)) return null;
  const seats = held.seats.filter((s) => typeof s === 'string' && /^[A-Z][A-Z0-9_]{0,11}-\d{1,3}$/.test(s)).slice(0, 4);
  return seats.length ? { coach: held.coach, seats } : null;
}

function readState(value: unknown): WindowState | null {
  const s = value as Partial<Record<keyof WindowState, unknown>> | null;
  if (!s || typeof s.phase !== 'string' || !/^[a-z_]{1,30}$/.test(s.phase)) return null;
  return {
    phase: s.phase,
    busy: s.busy === true,
    error: s.error === true,
    visible: s.visible === true,
    message: typeof s.message === 'string' ? s.message.slice(0, 300) : '',
    run: typeof s.run === 'string' && UUID.test(s.run) ? s.run : null,
    held: readHeld(s.held),
  };
}

async function linkWindow(body: Record<string, unknown>, env: Env): Promise<Response> {
  const code = typeof body.code === 'string' && SECRET.test(body.code) ? body.code : null;
  const row = code
    ? await env.DB.prepare('SELECT * FROM run_windows WHERE code_hash = ? AND code_until > ? LIMIT 1')
        .bind(await hashOf(code), Date.now())
        .first<WindowRow>()
    : null;
  const owner = row && (await getUserById(env, row.owner_id));
  if (!row || !owner || !isPlanActive(owner)) return open({ error: 'LINK_EXPIRED' }, 404);
  // The extension first shows whose app this is and asks
  if (body.confirm !== true) return open({ number: row.number, owner: owner.name });
  const token = newSecret();
  const used = await env.DB.prepare(
    `UPDATE run_windows SET token_hash = ?, code_hash = NULL, code_until = 0, state_json = NULL, command_id = NULL, held_json = NULL, stop_id = NULL
     WHERE id = ? AND code_hash = ?`,
  )
    .bind(await hashOf(token), row.id, await hashOf(code!))
    .run();
  if (!used.meta.changes) return open({ error: 'LINK_EXPIRED' }, 404);
  return open({ number: row.number, owner: owner.name, token });
}

/** Routes of the extension, under /api/window. They are reached without a session. */
export async function handleWindowClientRoute(request: Request, path: string, env: Env, ctx: ExecutionContext): Promise<Response> {
  const text = request.method === 'POST' ? await request.text() : '';
  let body: Record<string, unknown> | null = null;
  try {
    if (text.length <= MAX_BODY) body = JSON.parse(text) as Record<string, unknown> | null;
  } catch {
    // answered below
  }
  if (!body || typeof body !== 'object') return open({ error: 'INVALID_JSON' }, 400);
  if (path === '/api/window/link') return linkWindow(body, env);

  const token = typeof body.token === 'string' && SECRET.test(body.token) ? body.token : null;
  const row = token
    ? await env.DB.prepare('SELECT * FROM run_windows WHERE token_hash = ? LIMIT 1').bind(await hashOf(token)).first<WindowRow>()
    : null;
  if (!row) return open({ error: 'NOT_LINKED' }, 401);
  const now = Date.now();

  if (path === '/api/window/leave') {
    await env.DB.prepare('DELETE FROM run_windows WHERE id = ?').bind(row.id).run();
    return open({ ok: true });
  }

  const owner = await getUserById(env, row.owner_id);
  if (!owner || !isPlanActive(owner)) return open({ error: 'ACCESS_INACTIVE' }, 403);

  // Only the first tab that asks for a command gets it, and only once
  if (path === '/api/window/take') {
    const id = typeof body.id === 'string' ? body.id : '';
    const run = await env.DB.prepare(
      'UPDATE run_windows SET taken_at = ? WHERE id = ? AND command_id = ? AND taken_at IS NULL AND command_until > ?',
    )
      .bind(now, row.id, id, now)
      .run();
    if (run.meta.changes) return open({ taken: true });
    const stop = await env.DB.prepare('UPDATE run_windows SET stop_id = NULL WHERE id = ? AND stop_id = ?').bind(row.id, id).run();
    return open({ taken: stop.meta.changes > 0 });
  }

  if (path !== '/api/window/sync') return open({ error: 'NOT_FOUND' }, 404);
  const state = readState(body.state);
  const version = typeof body.version === 'string' && /^\d+(\.\d+){1,3}$/.test(body.version) ? body.version : null;
  const watched = now - row.watched_at < WATCHED_MS;
  const next = watched ? NEXT_WATCHED_MS : now - row.watched_at > ASLEEP_AFTER_MS && !row.command_id ? NEXT_ASLEEP_MS : NEXT_IDLE_MS;
  const stateJson = state && JSON.stringify(state);
  // An unchanged window that answered a moment ago needs no write
  if (stateJson !== row.state_json || next !== row.next_ms || version !== row.version || now - row.seen_at > LATE_MS / 2) {
    await env.DB.prepare('UPDATE run_windows SET seen_at = ?, next_ms = ?, version = ?, state_json = ? WHERE id = ?')
      .bind(now, next, version, stateJson, row.id)
      .run();
  }

  if (state?.held && state.run && state.run === row.command_id) {
    const heldJson = JSON.stringify(state.held);
    if (heldJson !== row.held_json) {
      const first = await env.DB.prepare('UPDATE run_windows SET held_json = ? WHERE id = ? AND held_json IS NULL').bind(heldJson, row.id).run();
      if (first.meta.changes) ctx.waitUntil(tellOwner(env, owner, row.number, state.held));
      else await env.DB.prepare('UPDATE run_windows SET held_json = ? WHERE id = ?').bind(heldJson, row.id).run();
    }
  }

  const pending = row.command_id && row.taken_at === null && row.command_until > now;
  return open({
    next,
    number: row.number,
    stop: row.stop_id,
    command: pending ? { id: row.command_id, releaseAt: row.release_at, ...parse<object>(row.command_json) } : null,
  });
}

async function tellOwner(env: Env, owner: PublicUser, number: number, held: HeldNow): Promise<void> {
  await notifyUser(env, { id: owner.id, telegram_chat_id: owner.telegramChatId, prefs_json: JSON.stringify(await loadPrefs(env, owner.id)) }, 'seats', {
    title: `ফ্যামিলি ID ${number}: ${held.seats.length}টি সিট ধরা হয়েছে`,
    body: `${held.seats.join(', ')} · বগি ${held.coach}। এখনই ওই window-তে OTP আর payment শেষ করুন, নাহলে সিট ছুটে যাবে।`,
    path: '/?page=group',
    tag: `held-${number}`,
  });
}
