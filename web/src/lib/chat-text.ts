import { formatClock } from '../../../shared/clock';

/*
 * The chat is always Bangla mixed with the usual English words, also when the rest of the app is in English.
 * That is how the family writes, so its texts do not go through T().
 */
export const CHAT_EXAMPLES = ['705 এর CHA বগি কোথায়?', '753 এর টিকিট কখন খুলবে?', 'ঢাকা স্টেশন বোর্ড'];

/** The time in Dhaka, and the greeting that goes with it. */
export function greetingAt(now: Date): { greeting: string; clock: string } {
  const hhmm = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit' });
  const hour = Number(hhmm.slice(0, 2));
  let greeting = 'শুভ রাত্রি';
  if (hour >= 5 && hour < 12) greeting = 'শুভ সকাল';
  else if (hour >= 12 && hour < 16) greeting = 'শুভ দুপুর';
  else if (hour >= 16 && hour < 18) greeting = 'শুভ বিকেল';
  else if (hour >= 18 && hour < 20) greeting = 'শুভ সন্ধ্যা';
  return { greeting, clock: formatClock(hhmm) };
}
