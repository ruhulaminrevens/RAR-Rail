import { describe, expect, it } from 'vitest';
import { readExtensionLink, withExtensionSettings } from '../shared/extension-link';

const NOW = Date.parse('2026-12-28T10:00:00Z');
const link = (name: string, data: unknown) => `#${name}=${encodeURIComponent(JSON.stringify(data))}`;
const journey = { v: 1, at: NOW - 60_000, from: 'Dhaka', to: 'Santahar', date: '2027-01-05' };
const held = { ...journey, train: '705', cls: 'SNIGDHA', coach: 'GHA', seats: ['GHA-7', 'GHA-8'] };

describe('extension hand-over', () => {
  it('puts the settings behind the # so the portal server never gets them', () => {
    const url = new URL(
      withExtensionSettings('https://eticket.railway.gov.bd/booking/train/search?fromcity=Dhaka', { train: '705' } as never, NOW),
    );
    expect(url.search).toBe('?fromcity=Dhaka');
    expect(JSON.parse(decodeURIComponent(url.hash.slice('#rar='.length)))).toEqual({ v: 1, at: NOW, train: '705' });
  });

  it('reads held seats', () => {
    expect(readExtensionLink(link('result', held), NOW)).toMatchObject({
      kind: 'result',
      train: '705',
      classCode: 'SNIGDHA',
      coach: 'GHA',
      seats: ['GHA-7', 'GHA-8'],
      fromId: 'dhaka',
      toId: 'santahar',
    });
  });

  it.each([
    ['unknown train', { ...held, train: '99999' }],
    ['wrong direction', { ...held, from: 'Santahar', to: 'Dhaka' }],
    ['unknown station', { ...held, from: 'Nowhere' }],
    ['no valid seat', { ...held, seats: ['<b>'] }],
    ['two days old', { ...held, at: NOW - 48 * 3_600_000 }],
    ['from the future', { ...held, at: NOW + 3_600_000 }],
    ['other version', { ...held, v: 2 }],
  ])('refuses held seats: %s', (_name, data) => {
    expect(readExtensionLink(link('result', data), NOW)).toBeNull();
  });

  it('reads seat counts and leaves out rows this app does not know', () => {
    const rows = [['705', 'SNIGDHA', 4], ['705', 'NOPE', 3], ['1', 'SNIGDHA', 3], ['705', 'S_CHAIR', -1], 'x'];
    expect(readExtensionLink(link('seats', { ...journey, rows }), NOW)).toMatchObject({
      kind: 'seats',
      rows: [{ train: '705', classCode: 'SNIGDHA', count: 4 }],
    });
    expect(readExtensionLink(link('seats', { ...journey, at: NOW - 16 * 60_000, rows }), NOW)).toBeNull();
  });

  it('ignores other fragments and broken data', () => {
    for (const hash of ['', '#tgWebAppData=x', '#result=%7Bbroken', '#result=%', `#seats=${'x'.repeat(7000)}`, link('result', null)]) {
      expect(readExtensionLink(hash, NOW)).toBeNull();
    }
  });
});
