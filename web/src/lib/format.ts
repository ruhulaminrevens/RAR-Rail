import type { BookingRuleMode } from '../../../shared/booking-window';
import { namesOfStation, namesOfStops, SEAT_CLASS_LABELS, STATION_BY_ID, STATIONS, TRAIN_BY_NUMBER, TRAINS } from '../../../shared/br-data';
import { formatClock } from '../../../shared/clock';
import { getLegTimes } from '../../../shared/rail-facts';
import type { CoachPosition, PlanTier, SeatClassCode, TrainDefinition, UserRole } from '../../../shared/types';
import type { Lang, Translate } from '../i18n';
import { ApiError } from './api';

export interface Option {
  value: string;
  label: string;
  /** Second, smaller line in a searchable list. */
  note?: string;
  /** Other names that find this option. */
  search?: string;
  /** Related words that find it too, below the real names, such as the stops of a train. */
  also?: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র', 'শনি'];
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function stationName(id: string, lang: Lang): string {
  const station = STATION_BY_ID[id];
  if (!station) return id;
  return (lang === 'bn' ? station.nameBn : station.nameEn).replace(/ \(.*\)/, '');
}

export function trainName(train: TrainDefinition, lang: Lang): string {
  return lang === 'bn' ? train.nameBn : train.nameEn;
}

export function trainLabel(number: string, lang: Lang): string {
  const train = TRAIN_BY_NUMBER[number];
  return train ? `${trainName(train, lang)} (${number})` : number;
}

export function weekday(index: number, lang: Lang): string {
  return (lang === 'bn' ? DAYS_BN : DAYS_EN)[index];
}

const DAYS_LONG = { bn: DAYS_BN.map((day) => `${day}বার`), en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };

/** The whole name of the weekday, where there is room for it. */
export const dayName = (iso: string, lang: Lang): string => DAYS_LONG[lang][new Date(`${iso}T00:00:00Z`).getUTCDay()];

export function formatDate(iso: string, lang?: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '–';
  const text = `${d} ${MONTHS[m - 1]} ${y}`;
  return lang ? `${text}, ${weekday(new Date(Date.UTC(y, m - 1, d)).getUTCDay(), lang)}` : text;
}

export function formatDuration(minutes: number, T: Translate): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return T(`${m} মি`, `${m}m`);
  return T(`${h} ঘ ${m} মি`, `${h}h ${m}m`);
}

/** Every train. With a journey given, the trains that make it come first, earliest departure on top. */
export function trainOptions(lang: Lang, from?: string, to?: string): Option[] {
  const onRoute: Array<{ option: Option; departure: string }> = [];
  const others: Option[] = [];
  for (const t of TRAINS) {
    const leg = from && to ? getLegTimes(t, from, to) : null;
    const ends = `${stationName(t.stops[0].stationId, lang)} → ${stationName(t.stops[t.stops.length - 1].stationId, lang)}`;
    const option: Option = {
      value: t.number,
      label: `${t.number} · ${trainName(t, lang)}`,
      note: leg ? `${ends} · ${stationName(from!, lang)} ${formatClock(leg.departure)}` : ends,
      search: `${t.nameEn} ${t.nameBn}`,
      also: namesOfStops(t.number),
    };
    if (leg) onRoute.push({ option, departure: leg.departure });
    else others.push(option);
  }
  onRoute.sort((a, b) => a.departure.localeCompare(b.departure));
  return [...onRoute.map((r) => r.option), ...others];
}

export const stationOptions = (lang: Lang): Option[] =>
  STATIONS.map((s) => ({
    value: s.id,
    label: lang === 'bn' ? `${s.nameBn} · ${s.nameEn}` : `${s.nameEn} · ${s.nameBn}`,
    search: namesOfStation(s.id),
  }));

/** Stops of one train in travel order, or every station while no train is chosen. Values that are not on the route stay visible instead of silently changing. */
export function stopOptions(train: TrainDefinition | undefined, lang: Lang, keep: string[] = [], withTime = false): Option[] {
  if (!train) return stationOptions(lang);
  const onRoute = train.stops.map((s) => ({
    value: s.stationId,
    search: namesOfStation(s.stationId),
    label: stationName(s.stationId, lang) + (withTime ? ` (${formatClock(s.departure ?? s.arrival)})` : ''),
  }));
  const extra = keep
    .filter((id, i) => keep.indexOf(id) === i && !train.stops.some((s) => s.stationId === id))
    .map((id) => ({ value: id, label: `${stationName(id, lang)} (${lang === 'bn' ? 'এই ট্রেন থামে না' : 'no stop'})` }));
  return [...onRoute, ...extra];
}

export const classOptions = (lang: Lang, codes = Object.keys(SEAT_CLASS_LABELS) as SeatClassCode[]): Option[] =>
  codes.map((code) => ({ value: code, label: SEAT_CLASS_LABELS[code][lang] }));

/** The class in one or two words, without the explanation in brackets. */
export const className = (code: SeatClassCode, lang: Lang): string => SEAT_CLASS_LABELS[code][lang].replace(/ \(.*\)/, '');

export function roleName(role: UserRole, T: Translate): string {
  return { admin: T('অ্যাডমিন', 'Admin'), family: T('পরিবার', 'Family'), user: T('সদস্য', 'Member') }[role];
}

export function planName(plan: PlanTier): string {
  return { family_free: 'Family Free', free: 'Free', pro: 'Pro' }[plan];
}

const NOT_SEATS = ['ENGINE', 'POWER', 'DINING', 'GUARD'];

export function seatCoaches(train: TrainDefinition): CoachPosition[] {
  return train.coaches.filter((c) => !NOT_SEATS.includes(c.classCode));
}

/** Keeps the coach if this train has it, otherwise the first coach of the class, otherwise the first seat coach. */
export function pickCoach(train: TrainDefinition, wanted: string, cls?: string): string {
  const coaches = seatCoaches(train);
  return (coaches.find((c) => c.code === wanted) ?? coaches.find((c) => c.classCode === cls) ?? coaches[0])?.code ?? wanted;
}

export const coachOptions = (train: TrainDefinition | undefined): Option[] =>
  (train ? seatCoaches(train) : []).map((c) => ({ value: c.code, label: `${c.code} · ${c.classCode}`, search: c.labelBn }));

/** Minutes after midnight, also past the first day, as a clock time. */
export function clockAt(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return formatClock(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
}

/** A wait that counts down: seconds in the last hour, hours and minutes before that. */
export function countdown(ms: number, T: Translate): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return seconds < 3600 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : formatDuration(Math.floor(seconds / 60), T);
}

export function delayText(minutes: number, T: Translate): string {
  return minutes >= 5 ? T(`${formatDuration(minutes, T)} দেরি`, `${formatDuration(minutes, T)} late`) : T('সময়মতো', 'On time');
}

export function timeAgo(iso: string, T: Translate): string {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return T('এইমাত্র', 'just now');
  if (minutes < 1440) return T(`${formatDuration(minutes, T)} আগে`, `${formatDuration(minutes, T)} ago`);
  return T(`${Math.floor(minutes / 1440)} দিন আগে`, `${Math.floor(minutes / 1440)}d ago`);
}

export function shareOnWhatsApp(text: string): void {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

const ERRORS_BN: Record<string, string> = {
  INVALID_CREDENTIALS: 'ইমেইল বা পাসওয়ার্ড ঠিক নেই।',
  WRONG_PASSWORD: 'Password ঠিক নেই।',
  WEAK_PASSWORD: 'নতুন password কমপক্ষে 10 অক্ষরের দিন।',
  INVALID_CODE: 'Code ঠিক নেই, বা আগেই ব্যবহার হয়েছে। নতুন code এলে সেটা দিন।',
  TOO_MANY_TRIES: 'অনেকবার ভুল হয়েছে। 15 মিনিট পরে আবার চেষ্টা করুন।',
  INVALID_PHOTO: 'এই ছবি নেওয়া যায়নি। অন্য ছবি দিন।',
  EMAIL_EXISTS: 'এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করুন।',
  WATCH_QUOTA_REACHED: 'এলার্টের সীমা পূর্ণ। পুরোনো একটি মুছে আবার চেষ্টা করুন।',
  INVALID_CHAT_ID: 'Telegram Chat ID শুধু সংখ্যা হবে। বটে /id লিখলে পাবেন।',
  INVALID_ROUTE: 'এই ট্রেন এই রুটে চলে না। ট্রেন বা স্টেশন বদলান।',
  DUPLICATE_TRX_ID: 'এই TrxID আগেই জমা দেওয়া হয়েছে।',
  BILLING_DISABLED: 'Pro প্ল্যান এখন বন্ধ আছে।',
  VALIDATION_ERROR: 'কিছু তথ্য ঠিক নেই। দেখে আবার চেষ্টা করুন।',
  OFF_ROUTE: 'আপনার location এই ট্রেনের পথের কাছে নয়।',
  NOT_RUNNING: 'সময়সূচি অনুযায়ী ট্রেনটি এখন আপনার জায়গায় থাকার কথা নয়।',
  NOT_ON_TRAIN: 'আগে “আমি এই ট্রেনে আছি” চালু করুন।',
  TOO_MANY_MESSAGES: 'একটু পরে আবার লিখুন।',
  UNAUTHENTICATED: 'লগইনের মেয়াদ শেষ। আবার লগইন করুন।',
};

export function errorText(err: unknown, T: Translate): string {
  if (err instanceof ApiError) {
    return T(ERRORS_BN[err.code] ?? 'কাজটি হয়নি। একটু পর আবার চেষ্টা করুন।', err.message);
  }
  return T('সার্ভারে সংযোগ পাওয়া যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not reach the server. Check your connection.');
}

export function ruleName(rule: BookingRuleMode, T: Translate): string {
  return {
    auto_jan2027_7day: 'Auto',
    force_7day: T('7 দিন আগে, 8 AM', '7 days, 8 AM'),
    eid_shift: T('ঈদ: পশ্চিম 8 AM, পূর্ব 2 PM', 'Eid: West 8 AM, East 2 PM'),
    force_10day: T('পুরোনো 10 দিন', 'Old 10 days'),
  }[rule];
}
