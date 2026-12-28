/** "16:30" → { time: "4:30", half: "PM" }. The timetable keeps 24-hour times; people read 12-hour ones. */
export function splitClock(hhmm: string): { time: string; half: 'AM' | 'PM' } {
  const [h, m] = hhmm.split(':').map(Number);
  return { time: `${h % 12 || 12}:${String(m).padStart(2, '0')}`, half: h < 12 ? 'AM' : 'PM' };
}

/** "16:30" → "4:30 PM". Anything that is not a clock time comes back unchanged. */
export function formatClock(hhmm: string | null | undefined): string {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return hhmm || '–';
  const { time, half } = splitClock(hhmm);
  return `${time} ${half}`;
}
