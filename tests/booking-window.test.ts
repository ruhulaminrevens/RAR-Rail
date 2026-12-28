import { describe, expect, it } from 'vitest';
import {
  buildOfficial16318SmsUri,
  buildOfficialPortalUrl,
  calculateBookingWindow,
  formatPortalDoj,
} from '../shared/booking-window';
import { STATION_BY_ID, TRAINS } from '../shared/br-data';
import { PORTAL_STATIONS } from './helpers/portal-stations';

describe('Bangladesh Railway Booking Window Engine (Jan 1, 2027 7-Day Rule)', () => {
  it('applies 7-day advance window automatically from Jan 1, 2027 onward at 08:00 AM Dhaka (02:00 UTC)', () => {
    const now = new Date('2027-01-02T01:00:00.000Z'); // 07:00 AM BST on Jan 2, 2027
    const win = calculateBookingWindow('2027-01-09', 'west', now, 'auto_jan2027_7day');
    expect(win.advanceDays).toBe(7);
    expect(win.releaseHourDhaka).toBe(8);
    expect(win.opensAtIso).toBe('2027-01-02T02:00:00.000Z');
    expect(win.isOpenNow).toBe(false);
    expect(win.msUntilOpen).toBe(60 * 60 * 1000);
  });

  it('supports Eid shift release hours: 08:00 AM West Zone vs 02:00 PM East Zone', () => {
    const now = new Date('2027-03-10T01:00:00.000Z');
    const west = calculateBookingWindow('2027-03-20', 'west', now, 'eid_shift');
    const east = calculateBookingWindow('2027-03-20', 'east', now, 'eid_shift');
    expect(west.releaseHourDhaka).toBe(8);
    expect(west.opensAtIso).toBe('2027-03-10T02:00:00.000Z');
    expect(east.releaseHourDhaka).toBe(14);
    expect(east.opensAtIso).toBe('2027-03-10T08:00:00.000Z');
  });

  it('uses the names of the official search form for every station a train stops at', () => {
    const used = new Set(TRAINS.flatMap((train) => train.stops.map((stop) => STATION_BY_ID[stop.stationId].portalName)));
    expect([...used].filter((name) => !PORTAL_STATIONS.includes(name))).toEqual([]);

    const url = buildOfficialPortalUrl(STATION_BY_ID.coxs_bazar, STATION_BY_ID.dhaka, '2027-01-04', 'SNIGDHA');
    expect(new URL(url).searchParams.get('fromcity')).toBe("Cox's Bazar");
  });

  it('builds pre-filled official eticket.railway.gov.bd search URL', () => {
    const url = buildOfficialPortalUrl(STATION_BY_ID.dhaka, STATION_BY_ID.santahar, '2027-01-05', 'SNIGDHA');
    expect(formatPortalDoj('2027-01-05')).toBe('05-Jan-2027');
    expect(url).toContain('https://eticket.railway.gov.bd/booking/train/search?');
    expect(url).toContain('fromcity=Dhaka');
    expect(url).toContain('tocity=Santahar');
    expect(url).toContain('doj=05-Jan-2027');
    expect(url).toContain('class=SNIGDHA');
  });

  it('builds official 16318 TTMS SMS URI', () => {
    expect(buildOfficial16318SmsUri('753')).toBe('sms:16318?body=TR%20753');
  });
});
