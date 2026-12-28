import { describe, expect, it } from 'vitest';
import { answerRailQuery } from '../shared/nl-query';
import { CHAT_EXAMPLES, greetingAt } from '../web/src/lib/chat-text';

describe('RAR AI chat screen', () => {
  it('greets by the time in Dhaka, not the time of the phone', () => {
    expect(greetingAt(new Date('2026-12-28T01:05:00Z'))).toEqual({ greeting: 'শুভ সকাল', clock: '7:05 AM' });
    expect(greetingAt(new Date('2026-12-28T09:28:00Z'))).toEqual({ greeting: 'শুভ দুপুর', clock: '3:28 PM' });
    expect(greetingAt(new Date('2026-12-28T12:30:00Z'))).toEqual({ greeting: 'শুভ সন্ধ্যা', clock: '6:30 PM' });
    expect(greetingAt(new Date('2026-12-28T18:10:00Z'))).toEqual({ greeting: 'শুভ রাত্রি', clock: '12:10 AM' });
  });

  it('suggests only questions the app can also answer without the AI', () => {
    for (const question of CHAT_EXAMPLES) expect(answerRailQuery(question).intent).not.toBe('UNKNOWN');
  });
});
