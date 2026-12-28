import type { ActivityAction, ActivityEntry } from '../../shared/account';
import type { Env } from './env';

const KEEP_MS = 90 * 24 * 60 * 60 * 1000;

export async function logActivity(
  env: Env,
  actor: { id: string; name: string },
  action: ActivityAction,
  subject = '',
  detail = '',
): Promise<void> {
  const now = Date.now();
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO activity_log (id, at, actor_id, actor_name, action, subject, detail) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(
        crypto.randomUUID(),
        new Date(now).toISOString(),
        actor.id,
        actor.name,
        action,
        subject,
        detail,
      ),
      env.DB.prepare('DELETE FROM activity_log WHERE at < ?').bind(new Date(now - KEEP_MS).toISOString()),
    ]);
  } catch (err) {
    // The work itself is done; a missing line in the log must not report it as failed
    console.error('Activity log:', err instanceof Error ? err.message : 'unknown');
  }
}

export async function readActivity(env: Env, before: string | null, limit: number): Promise<{ entries: ActivityEntry[]; more: boolean }> {
  const { results } = await env.DB.prepare(
    'SELECT id, at, actor_name AS actor, action, subject, detail FROM activity_log WHERE at < ? ORDER BY at DESC LIMIT ?',
  )
    .bind(before ?? '9999', limit + 1)
    .all<ActivityEntry>();
  return { entries: results.slice(0, limit), more: results.length > limit };
}
