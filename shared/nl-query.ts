import { formatClock } from './clock';
import {
  addDaysToIsoDate,
  buildOfficial16318SmsUri,
  buildOfficialPortalUrl,
  calculateBookingWindow,
  getDhakaTodayIso,
} from './booking-window';
import {
  DATASET_REVISION,
  findTrainsBetween,
  STATION_BY_ID,
  STATIONS,
  TRAIN_BY_NUMBER,
  TRAINS,
} from './br-data';
import { getStationBoardEntries, locateCoachOnPlatform } from './station-board';
import type { SeatClassCode, Station } from './types';

export type RailIntent = 'COACH_POSITION' | 'DROP_WINDOW' | 'STATION_BOARD' | 'ROUTE_SEARCH' | 'UNKNOWN';

export interface RailAssistantAnswer {
  intent: RailIntent;
  answerBn: string;
  answerEn: string;
  portalUrl?: string;
  smsUri?: string;
  suggestedAction?: {
    tab: 'home' | 'split' | 'board';
    trainNumber?: string;
    fromStationId?: string;
    toStationId?: string;
  };
  asOf: string;
  datasetRevision: string;
  sameCoachVerified: false;
  ticketConfirmed: false;
}

const BN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const BN_COACH_MAP: Array<[RegExp, string]> = [
  [/\b(?:chha|ছ)\b/i, 'CHHA'],
  [/\b(?:cha|চ)\b/i, 'CHA'],
  [/\b(?:gha|ঘ)\b/i, 'GHA'],
  [/\b(?:kha|খ)\b/i, 'KHA'],
  [/\b(?:jha|ঝ)\b/i, 'JHA'],
  [/\b(?:umo|ঙ)\b/i, 'UMO'],
  [/\b(?:tha|ঠ)\b/i, 'THA'],
  [/\b(?:ka|ক)\b/i, 'KA'],
  [/\b(?:ga|গ)\b/i, 'GA'],
  [/\b(?:ja|জ)\b/i, 'JA'],
  [/\b(?:ta|ট)\b/i, 'TA'],
];

export function normalizeBengaliDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => BN_DIGITS[ch] ?? ch);
}

export function detectDateFromQuery(normalized: string, now: Date): string {
  const iso = normalized.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const today = getDhakaTodayIso(now);
  if (/আগামীকাল|কাল|tomorrow/i.test(normalized)) {
    return addDaysToIsoDate(today, 1);
  }
  if (/পরশু|day after/i.test(normalized)) {
    return addDaysToIsoDate(today, 2);
  }
  if (/আজ|today/i.test(normalized)) {
    return today;
  }

  // Relative weekday (e.g. "শুক্রবার" / "friday")
  const weekdays: Array<[RegExp, number]> = [
    [/রবিবার|রবি|sunday/i, 0],
    [/সোমবার|সোম|monday/i, 1],
    [/মঙ্গলবার|মঙ্গল|tuesday/i, 2],
    [/বুধবার|বুধ|wednesday/i, 3],
    [/বৃহস্পতিবার|বৃহস্পতি|thursday/i, 4],
    [/শুক্রবার|শুক্র|friday/i, 5],
    [/শনিবার|শনি|saturday/i, 6],
  ];
  const [y, m, d] = today.split('-').map(Number);
  const currentDow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  for (const [re, targetDow] of weekdays) {
    if (re.test(normalized)) {
      let diff = (targetDow - currentDow + 7) % 7;
      if (diff === 0) diff = 7;
      return addDaysToIsoDate(today, diff);
    }
  }
  return addDaysToIsoDate(today, 7);
}

const LETTER = /[\p{L}\p{M}]/u;

/** Where a name starts a word, or -1. Endings are allowed ("ঢাকার", "সান্তাহারে"), so "hili" is not found inside another name. */
function wordStart(text: string, term: string, latin: boolean): number {
  for (let at = text.indexOf(term); at !== -1; at = text.indexOf(term, at + 1)) {
    const before = text[at - 1];
    const after = text[at + term.length];
    if ((!before || !LETTER.test(before)) && (!latin || !after || !/[a-z]/.test(after))) return at;
  }
  return -1;
}

const termsOf = (station: Station) => ({
  station,
  terms: [station.nameEn, station.nameBn, station.portalName.replace(/_/g, ' '), ...station.aliases]
    .map((s) => s.replace(/\s*\(.*?\)/g, '').trim().toLowerCase())
    .filter((s) => s.length >= 3),
});
let stationTerms = STATIONS.map(termsOf);
/** The daily timetable check can add stations. */
function getStationTerms(): typeof stationTerms {
  if (stationTerms.length !== STATIONS.length) stationTerms = STATIONS.map(termsOf);
  return stationTerms;
}

const namesTrain = (text: string): boolean => /express|এক্সপ্রেস|commuter|কমিউটার/i.test(text);

export function extractStationsInOrder(normalized: string): Station[] {
  let text = normalized.normalize('NFC').toLowerCase();
  // "Padma Express" and "জামালপুর এক্সপ্রেস" are trains, not the stations of that name
  if (namesTrain(text)) {
    for (const name of new Set(TRAINS.flatMap((t) => [t.nameEn.toLowerCase(), t.nameBn.normalize('NFC')]))) {
      text = text.replaceAll(name, ' '.repeat(name.length));
    }
  }
  const hits: Array<{ idx: number; len: number; station: Station }> = [];
  for (const { station, terms } of getStationTerms()) {
    for (const term of terms) {
      const idx = wordStart(text, term.normalize('NFC'), /^[a-z]/.test(term));
      if (idx !== -1) hits.push({ idx, len: term.length, station });
    }
  }
  // Longest name first, so "Ishwardi Bypass" is not also read as Ishwardi
  hits.sort((a, b) => b.len - a.len);
  const kept: typeof hits = [];
  for (const h of hits) {
    if (!kept.some((k) => k.station.id === h.station.id || (h.idx < k.idx + k.len && k.idx < h.idx + h.len))) kept.push(h);
  }
  return kept.sort((a, b) => a.idx - b.idx).map((h) => h.station);
}

export function extractTrainFromQuery(normalized: string) {
  const numMatch = normalized.match(/\b(\d{3})\b/);
  if (numMatch && TRAIN_BY_NUMBER[numMatch[1]]) {
    return TRAIN_BY_NUMBER[numMatch[1]];
  }
  const lower = normalized.toLowerCase();
  const full = TRAINS.find((tr) => lower.includes(tr.nameEn.toLowerCase()) || normalized.includes(tr.nameBn));
  if (full) return full;
  const allTerms = getStationTerms();
  for (const tr of TRAINS) {
    const shortEn = tr.nameEn.toLowerCase().replace(/\s*express\s*/i, '').trim();
    const shortBn = tr.nameBn.replace(/\s*এক্সপ্রেস\s*/g, '').trim();
    // "Dhaka to Jamalpur" asks about the station, not about Jamalpur Express
    if (allTerms.some(({ terms }) => terms.includes(shortEn) || terms.includes(shortBn))) continue;
    if ((shortEn.length >= 4 && lower.includes(shortEn)) || (shortBn.length >= 3 && normalized.includes(shortBn))) {
      return tr;
    }
  }
  return null;
}

export function extractSeatClass(normalized: string): SeatClassCode {
  if (/ac_b|ac berth|এসি বার্থ/i.test(normalized)) return 'AC_B';
  if (/ac_s|ac seat|এসি সিট/i.test(normalized)) return 'AC_S';
  if (/s_chair|shovan chair|শোভন চেয়ার/i.test(normalized)) return 'S_CHAIR';
  if (/shulov|সুলভ/i.test(normalized)) return 'SHULOV';
  return 'SNIGDHA';
}

/**
 * Deterministic zero-cost Bangla/English Rail Assistant.
 * Runs 100% offline in browser AND backs POST /api/v1/ai/ask in Cloudflare Worker.
 */
export function answerRailQuery(rawQuery: string, now: Date = new Date()): RailAssistantAnswer {
  const asOf = now.toISOString();
  const normalized = normalizeBengaliDigits(rawQuery.trim());
  const train = extractTrainFromQuery(normalized);
  const stations = extractStationsInOrder(normalized);
  const dateIso = detectDateFromQuery(normalized, now);
  const seatClass = extractSeatClass(normalized);

  // 1. Coach position intent ("৭০৫ এর CHA বগি কোথায়?" / "coach position")
  if (/বগি|কোচ|coach|platform|প্ল্যাটফর্ম/i.test(normalized) && train) {
    let coachCode = 'CHA';
    for (const [re, code] of BN_COACH_MAP) {
      if (re.test(normalized)) {
        coachCode = code;
        break;
      }
    }
    const pos = locateCoachOnPlatform(train, coachCode);
    if (pos) {
      return {
        intent: 'COACH_POSITION',
        answerBn: `${train.nameBn} (${train.number})-এর ${pos.coach.code} (${pos.coach.labelBn}) বগি ইঞ্জিন থেকে #${pos.positionFromEngine} নম্বরে (${pos.platformZoneBn}, মোট ${pos.totalCoaches} ইউনিট)। প্ল্যাটফর্মে ইঞ্জিনের দিক দেখে দাঁড়াবেন।`,
        answerEn: `On ${train.nameEn} (${train.number}), coach ${pos.coach.code} is #${pos.positionFromEngine} behind Engine (${pos.platformZoneEn}, ${pos.totalCoaches} units total). Verify locomotive direction on platform.`,
        smsUri: buildOfficial16318SmsUri(train.number),
        suggestedAction: { tab: 'board', trainNumber: train.number },
        asOf,
        datasetRevision: DATASET_REVISION,
        sameCoachVerified: false,
        ticketConfirmed: false,
      };
    }
  }

  // 2. Ticket drop window intent ("কখন খুলবে" / "drop" / "advance" / "টিকিট ছাড়বে")
  if (/কখন|খুলবে|ছাড়বে|drop|window|advance|স্নাইপার|৭ দিন/i.test(normalized) && (train || stations.length >= 2)) {
    const matchedTrain = train ?? (stations.length >= 2 ? findTrainsBetween(stations[0].id, stations[1].id)[0] : null);
    const zone = matchedTrain?.zone ?? stations[1]?.zone ?? 'west';
    const win = calculateBookingWindow(dateIso, zone, now);
    const fromSt = stations[0] ?? (matchedTrain ? STATION_BY_ID[matchedTrain.stops[0].stationId] : STATION_BY_ID.dhaka);
    const toSt =
      stations[1] ??
      (matchedTrain ? STATION_BY_ID[matchedTrain.stops[matchedTrain.stops.length - 1].stationId] : STATION_BY_ID.santahar);
    const portalUrl = fromSt && toSt ? buildOfficialPortalUrl(fromSt, toSt, dateIso, seatClass) : undefined;

    return {
      intent: 'DROP_WINDOW',
      answerBn: `${dateIso} তারিখের যাত্রার (${matchedTrain ? `${matchedTrain.nameBn} ${matchedTrain.number}` : `${fromSt.nameBn} → ${toSt.nameBn}`}) টিকিট খুলবে: ${win.opensAtDhakaLabel} (${win.ruleLabelBn})। অবস্থা: ${win.isOpenNow ? 'এখন খোলা আছে!' : 'অপেক্ষমাণ'}।`,
      answerEn: `Tickets for ${dateIso} (${matchedTrain ? `${matchedTrain.nameEn} ${matchedTrain.number}` : `${fromSt.nameEn} → ${toSt.nameEn}`}) open at ${win.opensAtDhakaLabel} (${win.ruleLabelEn}). Status: ${win.isOpenNow ? 'OPEN NOW' : 'Upcoming'}.`,
      portalUrl,
      smsUri: matchedTrain ? buildOfficial16318SmsUri(matchedTrain.number) : undefined,
      suggestedAction: { tab: 'home', trainNumber: matchedTrain?.number, fromStationId: fromSt.id, toStationId: toSt.id },
      asOf,
      datasetRevision: DATASET_REVISION,
      sameCoachVerified: false,
      ticketConfirmed: false,
    };
  }

  // 3. Station board intent ("বোর্ড" / "board" / "কোন ট্রেন") with 1 station
  if (/বোর্ড|board|স্টেশনে|আগমন|প্রস্থান/i.test(normalized) && stations.length >= 1) {
    const st = stations[0];
    const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    const mins = dhaka.getUTCHours() * 60 + dhaka.getUTCMinutes();
    const dow = dhaka.getUTCDay();
    const entries = getStationBoardEntries(st.id, mins, dow, 180).slice(0, 5);
    const summaryBn =
      entries.length > 0
        ? entries.map((e) => `${e.trainNameBn} (${e.trainNumber}) ${formatClock(e.departure ?? e.arrival)}`).join(' · ')
        : 'আগামী 3 ঘণ্টায় নির্ধারিত আন্তঃনগর ট্রেন নেই';
    const summaryEn =
      entries.length > 0
        ? entries.map((e) => `${e.trainNameEn} (${e.trainNumber}) ${formatClock(e.departure ?? e.arrival)}`).join(' · ')
        : 'No scheduled intercity trains within ±3h';

    return {
      intent: 'STATION_BOARD',
      answerBn: `${st.nameBn} স্টেশন বোর্ড (±3 ঘণ্টা): ${summaryBn}।`,
      answerEn: `${st.nameEn} Station Board (±3h): ${summaryEn}.`,
      suggestedAction: { tab: 'board' },
      asOf,
      datasetRevision: DATASET_REVISION,
      sameCoachVerified: false,
      ticketConfirmed: false,
    };
  }

  // 4. Route search intent (2 stations detected!)
  if (stations.length >= 2) {
    const [fromSt, toSt] = stations;
    const trains = findTrainsBetween(fromSt.id, toSt.id);
    const portalUrl = buildOfficialPortalUrl(fromSt, toSt, dateIso, seatClass);
    if (trains.length > 0) {
      const topListBn = trains
        .slice(0, 4)
        .map((tr) => {
          const dep = tr.stops.find((s) => s.stationId === fromSt.id)?.departure ?? '';
          return `${tr.nameBn} (${tr.number}) ${formatClock(dep)}`;
        })
        .join(', ');
      const topListEn = trains
        .slice(0, 4)
        .map((tr) => {
          const dep = tr.stops.find((s) => s.stationId === fromSt.id)?.departure ?? '';
          return `${tr.nameEn} (${tr.number}) ${formatClock(dep)}`;
        })
        .join(', ');
      const hubs = trains[0].priorityHubIds
        .slice(0, 3)
        .map((id) => STATION_BY_ID[id]?.nameBn ?? id)
        .join(', ');

      return {
        intent: 'ROUTE_SEARCH',
        answerBn: `${fromSt.nameBn} → ${toSt.nameBn} রুটে ${trains.length}টি ট্রেন আছে: ${topListBn}। সরাসরি সিট না পেলে প্রধান স্প্লিট হাব (${hubs}) যাচাই করুন। (একসঙ্গে বসা পোর্টালে যাচাই করতে হবে।)`,
        answerEn: `Found ${trains.length} trains for ${fromSt.nameEn} → ${toSt.nameEn}: ${topListEn}. Check priority split hubs (${hubs}) if direct seats are full. Verify coach/seat availability on the official portal.`,
        portalUrl,
        smsUri: buildOfficial16318SmsUri(trains[0].number),
        suggestedAction: { tab: 'split', trainNumber: trains[0].number, fromStationId: fromSt.id, toStationId: toSt.id },
        asOf,
        datasetRevision: DATASET_REVISION,
        sameCoachVerified: false,
        ticketConfirmed: false,
      };
    }

    return {
      intent: 'ROUTE_SEARCH',
      answerBn: `${fromSt.nameBn} → ${toSt.nameBn} রুটে সরাসরি আন্তঃনগর ট্রেন পাওয়া যায়নি। কাছাকাছি বড় জংশন দিয়ে খুঁজে দেখুন বা অফিশিয়াল পোর্টালে যাচাই করুন।`,
      answerEn: `No direct intercity train found in offline schedule for ${fromSt.nameEn} → ${toSt.nameEn}. Try a nearby major junction or verify on the official portal.`,
      portalUrl,
      asOf,
      datasetRevision: DATASET_REVISION,
      sameCoachVerified: false,
      ticketConfirmed: false,
    };
  }

  return {
    intent: 'UNKNOWN',
    answerBn:
      'উদাহরণ হিসেবে জিজ্ঞাসা করুন: "ঢাকা থেকে সান্তাহার ট্রেন", "705 এর CHA বগি কোথায়?", "753 টিকিট কখন খুলবে?", অথবা "ঢাকা স্টেশন বোর্ড"।',
    answerEn:
      'Try asking: "Dhaka to Santahar trains", "Where is coach CHA on 705?", "When do tickets open for 753?", or "Dhaka station board".',
    asOf,
    datasetRevision: DATASET_REVISION,
    sameCoachVerified: false,
    ticketConfirmed: false,
  };
}
