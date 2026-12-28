import { describe, expect, it } from 'vitest';
import { findTrainsBetween, STATIONS, TRAINS } from '../shared/br-data';
import { buildTelegramCommandReply } from '../shared/telegram-commands';

describe('Telegram Bot Commands & Expanded Bidirectional Dataset', () => {
  const fixedNow = new Date('2027-01-03T01:00:00.000Z'); // 07:00 AM BST

  it('replies to /start with Chat ID and Mini App WebApp button', () => {
    const res = buildTelegramCommandReply('/start', '99887766', 'https://rail.freebangla.com', fixedNow);
    expect(res.text).toContain('99887766');
    expect(res.text).toContain('/drop');
    expect(JSON.stringify(res.replyMarkup)).toContain('https://rail.freebangla.com');
  });

  it('replies to /drop with Jan 1 2027 7-day drop info and 1-tap official portal button', () => {
    const res = buildTelegramCommandReply('/drop 705 2027-01-10', '99887766', 'https://rail.freebangla.com', fixedNow, true);
    expect(res.text).toContain('একতা এক্সপ্রেস');
    expect(res.text).toContain('03 Jan 2027 · 08:00 AM BST');
    expect(JSON.stringify(res.replyMarkup)).toContain('eticket.railway.gov.bd/booking/train/search');
  });

  it('replies to /coach with platform position from Engine', () => {
    const res = buildTelegramCommandReply('/coach 705 CHA', '99887766', 'https://rail.freebangla.com', fixedNow, true);
    expect(res.text).toContain('CHA');
    expect(res.text).toContain('প্ল্যাটফর্মের মাঝামাঝি');
  });

  it('replies to /board with matching station departures', () => {
    const res = buildTelegramCommandReply('/board dhaka', '99887766', 'https://rail.freebangla.com', fixedNow, true);
    expect(res.text).toContain('ঢাকা (কমলাপুর)');
  });

  it('answers train commands only for approved members, but always gives the Chat ID', () => {
    for (const cmd of ['/drop 705', '/coach 705 CHA', '/board dhaka']) {
      const res = buildTelegramCommandReply(cmd, '99887766', 'https://rail.freebangla.com', fixedNow);
      expect(res.text).toContain('শুধু অনুমোদিত সদস্যদের জন্য');
      expect(res.replyMarkup).toBeUndefined();
    }
    expect(buildTelegramCommandReply('/id', '99887766').text).toContain('99887766');
  });

  it('provides bidirectional Up & Down trains across all major nationwide Bangladesh Railway corridors', () => {
    expect(STATIONS.length).toBeGreaterThanOrEqual(80);
    expect(TRAINS.length).toBeGreaterThanOrEqual(70);

    const corridors: Array<[string, string]> = [
      ['dhaka', 'santahar'],
      ['santahar', 'dhaka'],
      ['dhaka', 'rajshahi'],
      ['rajshahi', 'dhaka'],
      ['dhaka', 'chattogram'],
      ['chattogram', 'dhaka'],
      ['dhaka', 'sylhet'],
      ['sylhet', 'dhaka'],
      ['dhaka', 'khulna'],
      ['khulna', 'dhaka'],
      ['dhaka', 'coxs_bazar'],
      ['coxs_bazar', 'dhaka'],
      ['dhaka', 'mymensingh'],
      ['mymensingh', 'dhaka'],
      ['dhaka', 'benapole'],
      ['benapole', 'dhaka'],
      ['dhaka', 'noakhali'],
      ['noakhali', 'dhaka'],
      ['chattogram', 'chandpur'],
      ['chandpur', 'chattogram'],
      ['dhaka', 'kurigram'],
      ['kurigram', 'dhaka'],
      ['chattogram', 'sylhet'],
      ['sylhet', 'chattogram'],
    ];

    for (const [fromId, toId] of corridors) {
      expect(findTrainsBetween(fromId, toId).length, `No trains for ${fromId}->${toId}`).toBeGreaterThan(0);
    }
  });
});
