import type { BookingWindowInfo, RailwayZone, SeatClassCode, Station } from './types';

export const BOOKING_RULES = ['auto_jan2027_7day', 'force_7day', 'eid_shift', 'force_10day'] as const;
export type BookingRuleMode = (typeof BOOKING_RULES)[number];

export const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const JAN_1_2027_DHAKA_START_MS = Date.UTC(2027, 0, 1, 0, 0, 0) - DHAKA_OFFSET_MS;

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Format YYYY-MM-DD in Asia/Dhaka */
export function getDhakaTodayIso(now: Date = new Date()): string {
  const dhaka = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const y = dhaka.getUTCFullYear();
  const m = String(dhaka.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dhaka.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Calculates the exact Bangladesh Railway ticket drop timestamp in UTC + Asia/Dhaka display.
 * - From 1 January 2027 onward: Bangladesh Railway intercity advance booking window is 7 days (cut from 10 days).
 * - Regular days: 08:00 AM Asia/Dhaka.
 * - Eid / Festival shift mode: West Zone 08:00 AM, East Zone 02:00 PM (14:00) Asia/Dhaka.
 */
export function calculateBookingWindow(
  journeyDateIso: string,
  zone: RailwayZone,
  now: Date = new Date(),
  mode: BookingRuleMode = 'auto_jan2027_7day',
): BookingWindowInfo {
  const [jy, jm, jd] = journeyDateIso.split('-').map(Number);
  const journeyMidnightDhakaUtcMs = Date.UTC(jy, jm - 1, jd, 0, 0, 0) - DHAKA_OFFSET_MS;

  let advanceDays = 7;
  let releaseHourDhaka = 8;
  let ruleLabelEn = '7-Day Advance Rule (Effective Jan 1, 2027)';
  let ruleLabelBn = '7 দিনের অগ্রিম নিয়ম (1 জানুয়ারি 2027 থেকে কার্যকর)';

  if (mode === 'force_10day') {
    advanceDays = 10;
    ruleLabelEn = '10-Day Advance Rule (Legacy)';
    ruleLabelBn = '10 দিনের অগ্রিম নিয়ম (পুরোনো)';
  } else if (mode === 'eid_shift') {
    advanceDays = 10;
    releaseHourDhaka = zone === 'west' ? 8 : 14;
    ruleLabelEn =
      zone === 'west'
        ? 'Eid Shift · West Zone (08:00 AM Dhaka)'
        : 'Eid Shift · East Zone (02:00 PM Dhaka)';
    ruleLabelBn =
      zone === 'west'
        ? 'ঈদ শিফট · পশ্চিমাঞ্চল (সকাল 8:00টা)'
        : 'ঈদ শিফট · পূর্বাঞ্চল (দুপুর 2:00টা)';
  } else if (mode === 'auto_jan2027_7day') {
    // Check whether the booking open moment falls before Jan 1, 2027 Dhaka time
    const effectiveNowMs = now.getTime();
    if (effectiveNowMs < JAN_1_2027_DHAKA_START_MS && journeyMidnightDhakaUtcMs < Date.UTC(2027, 0, 8, 0, 0, 0) - DHAKA_OFFSET_MS) {
      advanceDays = 10;
      ruleLabelEn = '10-Day Advance Rule (Switches to 7 Days on Jan 1, 2027)';
      ruleLabelBn = '10 দিনের নিয়ম (1 জানুয়ারি 2027 থেকে 7 দিন হবে)';
    }
  }

  const openDateIso = addDaysToIsoDate(journeyDateIso, -advanceDays);
  const [oy, om, od] = openDateIso.split('-').map(Number);
  const opensAtUtcMs = Date.UTC(oy, om - 1, od, releaseHourDhaka, 0, 0) - DHAKA_OFFSET_MS;
  const opensAtDate = new Date(opensAtUtcMs);

  const msUntilOpen = Math.max(0, opensAtUtcMs - now.getTime());
  const isPastJourney = now.getTime() > journeyMidnightDhakaUtcMs + 24 * 60 * 60 * 1000;
  const isOpenNow = !isPastJourney && now.getTime() >= opensAtUtcMs;

  const ampm = releaseHourDhaka >= 12 ? 'PM' : 'AM';
  const hour12 = releaseHourDhaka % 12 === 0 ? 12 : releaseHourDhaka % 12;
  const opensAtDhakaLabel = `${od} ${MONTHS_SHORT[om - 1]} ${oy} · ${hour12}:00 ${ampm}`;

  return {
    journeyDate: journeyDateIso,
    zone,
    advanceDays,
    ruleLabelEn,
    ruleLabelBn,
    opensAtIso: opensAtDate.toISOString(),
    opensAtDhakaLabel,
    releaseHourDhaka,
    isOpenNow,
    isPastJourney,
    msUntilOpen,
  };
}

export function formatCountdownParts(ms: number): {
  days: number;
  hours: string;
  minutes: string;
  seconds: string;
} {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    days,
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

/**
 * Formats YYYY-MM-DD as DD-MMM-YYYY (e.g. 05-Jan-2027) expected by eticket.railway.gov.bd
 */
export function formatPortalDoj(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${String(d).padStart(2, '0')}-${MONTHS_SHORT[m - 1]}-${y}`;
}

/**
 * Builds an official pre-filled Bangladesh Railway e-ticket search deep link.
 * User completes login, seat selection, OTP & official payment directly on eticket.railway.gov.bd.
 */
export function buildOfficialPortalUrl(
  fromStation: Station,
  toStation: Station,
  journeyDateIso: string,
  classCode: SeatClassCode,
): string {
  const params = new URLSearchParams({
    fromcity: fromStation.portalName,
    tocity: toStation.portalName,
    doj: formatPortalDoj(journeyDateIso),
    class: classCode,
  });
  return `https://eticket.railway.gov.bd/booking/train/search?${params.toString()}`;
}

/**
 * Builds 1-Tap Official Bangladesh Railway 16318 TTMS SMS URI (`TR <TrainNo>`).
 */
export function buildOfficial16318SmsUri(trainNumber: string): string {
  const cleanNum = trainNumber.replace(/[^0-9]/g, '');
  return `sms:16318?body=${encodeURIComponent(`TR ${cleanNum}`)}`;
}

/**
 * Opens BD Train Tracking (Gatishil Ventures) Play Store / App link for 1-tap crowdsourced live map fallback.
 */
export const BD_TRAIN_TRACKING_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.gatishil.bdtrainguide';
