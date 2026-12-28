import { describe, expect, it } from 'vitest';
import { answerRailQuery, normalizeBengaliDigits } from '../shared/nl-query';

describe('Deterministic Bangla/EN Rail Assistant (nl-query)', () => {
  // 2027-01-03 07:00 AM BST (Sunday)
  const fixedNow = new Date('2027-01-03T01:00:00.000Z');

  it('normalizes Bengali digits to ASCII digits', () => {
    expect(normalizeBengaliDigits('৭০৫ এবং ২০২৭-০১-১০')).toBe('705 এবং 2027-01-10');
  });

  it('answers coach position queries with Bengali train numbers and coach codes', () => {
    const res = answerRailQuery('৭০৫ এর CHA বগি কোথায়?', fixedNow);
    expect(res.intent).toBe('COACH_POSITION');
    expect(res.answerBn).toContain('একতা এক্সপ্রেস');
    expect(res.answerBn).toContain('CHA');
    expect(res.sameCoachVerified).toBe(false);
    expect(res.ticketConfirmed).toBe(false);
    expect(res.smsUri).toContain('16318');

    const resBnCoach = answerRailQuery('705 এর চ কোচ কোথায়?', fixedNow);
    expect(resBnCoach.intent).toBe('COACH_POSITION');
    expect(resBnCoach.answerEn).toContain('CHA');
  });

  it('answers ticket drop window queries using Jan 1 2027 7-day rule and relative dates', () => {
    const res = answerRailQuery('৭৫৩ টিকিট 2027-01-10 কখন খুলবে?', fixedNow);
    expect(res.intent).toBe('DROP_WINDOW');
    expect(res.answerBn).toContain('সিল্কসিটি এক্সপ্রেস');
    expect(res.answerBn).toContain('03 Jan 2027 · 08:00 AM BST');
    expect(res.portalUrl).toContain('eticket.railway.gov.bd/booking/train/search');
    expect(res.sameCoachVerified).toBe(false);
    expect(res.ticketConfirmed).toBe(false);

    // Relative weekday ("শুক্রবার" from Sunday 2027-01-03 -> Friday 2027-01-08)
    const fridayRes = answerRailQuery('আগামী শুক্রবার ঢাকা থেকে সান্তাহার টিকিট কখন খুলবে?', fixedNow);
    expect(fridayRes.intent).toBe('DROP_WINDOW');
    expect(fridayRes.answerEn).toContain('2027-01-08');
  });

  it('answers route search queries in Bangla and English with split hub suggestions', () => {
    const res = answerRailQuery('ঢাকা থেকে সান্তাহার ট্রেন আগামীকাল', fixedNow);
    expect(res.intent).toBe('ROUTE_SEARCH');
    expect(res.answerBn).toContain('ঢাকা');
    expect(res.answerBn).toContain('সান্তাহার');
    expect(res.portalUrl).toContain('04-Jan-2027');
    expect(res.suggestedAction?.tab).toBe('split');
  });

  it('answers station board queries for single stations', () => {
    const res = answerRailQuery('ঢাকা স্টেশন বোর্ড', fixedNow);
    expect(res.intent).toBe('STATION_BOARD');
    expect(res.answerBn).toContain('ঢাকা (কমলাপুর)');
    expect(res.suggestedAction?.tab).toBe('board');
  });

  it('returns helpful UNKNOWN fallback when query has no train or station', () => {
    const res = answerRailQuery('হ্যালো কেমন আছেন', fixedNow);
    expect(res.intent).toBe('UNKNOWN');
    expect(res.sameCoachVerified).toBe(false);
    expect(res.ticketConfirmed).toBe(false);
  });
});
