import { describe, expect, it } from 'vitest';
import { formatClock } from '../shared/clock';

describe('formatClock', () => {
  it('shows midnight, noon and evening as 12-hour times', () => {
    expect(['00:10', '06:45', '12:00', '16:30', '23:59'].map(formatClock)).toEqual([
      '12:10 AM',
      '6:45 AM',
      '12:00 PM',
      '4:30 PM',
      '11:59 PM',
    ]);
  });
  it('keeps a missing or unusual value readable', () => {
    expect([formatClock(null), formatClock(''), formatClock('later')]).toEqual(['–', '–', 'later']);
  });
});
