import { MAX_CHAT_MESSAGES, MAX_QUESTION_CHARS, type ChatMessage } from '../../../shared/ai-chat';
import type { PublicUser } from '../../../shared/types';
import { json } from '../auth';
import type { Env } from '../env';
import { answerWithRailAi } from '../rail-ai';

/** Keeps the last few turns, starting with a question. Returns null when there is no question to answer. */
export function cleanMessages(input: unknown): ChatMessage[] | null {
  if (!Array.isArray(input)) return null;
  const messages = input
    .slice(-MAX_CHAT_MESSAGES)
    .filter(
      (m): m is ChatMessage =>
        Boolean(m) && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && Boolean(m.content.trim()),
    )
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, m.role === 'user' ? MAX_QUESTION_CHARS : 1500) }));
  while (messages[0]?.role === 'assistant') messages.shift();
  return messages[messages.length - 1]?.role === 'user' ? messages : null;
}

export async function handleRailChat(user: PublicUser, request: Request, env: Env): Promise<Response> {
  let body: { messages?: unknown; lang?: string } | null;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }
  const messages = cleanMessages(body?.messages);
  if (!messages) return json({ error: 'EMPTY_QUERY' }, 422);
  return json(await answerWithRailAi(env, user.id, messages, body?.lang === 'en' ? 'en' : 'bn'));
}
