import { STATIONS, TRAIN_BY_NUMBER } from './br-data';
import type { SeatClassCode } from './types';

export interface ParsedBrTicket {
  trainNumber: string | null;
  trainName: string | null;
  fromStationId: string | null;
  toStationId: string | null;
  journeyDate: string | null;
  departureTime: string | null;
  classCode: SeatClassCode | null;
  coach: string | null;
  seats: string | null;
  pnr: string | null;
  fareBdt: number | null;
  passengerCount: number;
  confidence: 'high' | 'medium' | 'low';
  warnings: string[];
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

const VALID_CLASSES: SeatClassCode[] = [
  'AC_B',
  'AC_S',
  'SNIGDHA',
  'F_BERTH',
  'F_SEAT',
  'F_CHAIR',
  'S_CHAIR',
  'SHOVAN',
  'SHULOV',
];

function matchStationByText(raw: string): string | null {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ');
  if (!clean) return null;

  for (const st of STATIONS) {
    if (
      st.nameEn.toLowerCase() === clean ||
      st.portalName.toLowerCase().replace(/_/g, ' ') === clean ||
      st.code.toLowerCase() === clean ||
      st.nameBn === raw.trim() ||
      st.aliases.some((a) => a.toLowerCase() === clean)
    ) {
      return st.id;
    }
  }
  // The longest name wins, so "Rajshahi Court" is not read as Rajshahi
  let best: { id: string; length: number } | null = null;
  for (const st of STATIONS) {
    for (const name of [st.nameEn.toLowerCase(), st.portalName.toLowerCase().replace(/_/g, ' ')]) {
      if (clean.includes(name) && name.length > (best?.length ?? 0)) best = { id: st.id, length: name.length };
    }
  }
  return best?.id ?? null;
}

function parseDateToIso(text: string): string | null {
  // Format 1: 05-Jan-2027 or 5 Jan 2027
  const dmyWord = text.match(/\b(\d{1,2})[-\s/](Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[-\s/](\d{4})\b/i);
  if (dmyWord) {
    const day = dmyWord[1].padStart(2, '0');
    const mon = MONTH_MAP[dmyWord[2].slice(0, 3).toLowerCase()];
    if (mon) return `${dmyWord[3]}-${mon}-${day}`;
  }
  // Format 2: YYYY-MM-DD
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  // Format 3: DD/MM/YYYY or DD-MM-YYYY
  const dmyNum = text.match(/\b(\d{2})[/-](\d{2})[/-](20\d{2})\b/);
  if (dmyNum) return `${dmyNum[3]}-${dmyNum[2]}-${dmyNum[1]}`;

  return null;
}

/**
 * Pure text parser for official Bangladesh Railway (eticket.railway.gov.bd / Shohoz) e-Ticket PDFs.
 * Runs 100% client-side — ticket PDFs and PNRs never leave the user's device.
 */
export function parseBrTicketText(rawText: string): ParsedBrTicket {
  const text = rawText.replace(/\r/g, '\n');
  const flat = text.replace(/\s+/g, ' ').trim();
  const warnings: string[] = [];

  // 1. Train Number & Name
  let trainNumber: string | null = null;
  let trainName: string | null = null;

  const trainBracket = flat.match(/(?:Train\s*(?:Name|No)?\s*[:\-]?\s*)?([A-Z][A-Z\s']+?)\s*[\(\[-]\s*(\d{3,4})\s*[\)\]]?/i);
  if (trainBracket) {
    const num = trainBracket[2];
    if (TRAIN_BY_NUMBER[num]) {
      trainNumber = num;
      trainName = TRAIN_BY_NUMBER[num].nameEn;
    } else {
      trainNumber = num;
      trainName = trainBracket[1].trim();
    }
  } else {
    const numOnly = flat.match(/\bTrain\s*(?:No|Number)?\s*[:\-]?\s*(\d{3,4})\b/i);
    if (numOnly) {
      trainNumber = numOnly[1];
      trainName = TRAIN_BY_NUMBER[trainNumber]?.nameEn ?? null;
    }
  }

  // 2. From & To Stations
  let fromStationId: string | null = null;
  let toStationId: string | null = null;

  const fromMatch = text.match(/(?:From\s*Station|Boarding\s*Station|From)\s*[:\-]\s*([A-Za-z\s_\-()]+)/i);
  const toMatch = text.match(/(?:To\s*Station|Destination|To)\s*[:\-]\s*([A-Za-z\s_\-()]+)/i);
  if (fromMatch) fromStationId = matchStationByText(fromMatch[1].split(/\n|To\s*Station|Journey/i)[0]);
  if (toMatch) toStationId = matchStationByText(toMatch[1].split(/\n|Journey|Date|Train/i)[0]);

  if (!fromStationId && !toStationId) {
    const arrowRoute = flat.match(/([A-Za-z_ ]{3,24})\s*(?:->|→|to)\s*([A-Za-z_ ]{3,24})/i);
    if (arrowRoute) {
      fromStationId = matchStationByText(arrowRoute[1]);
      toStationId = matchStationByText(arrowRoute[2]);
    }
  }

  // 3. Journey Date & Departure Time
  const dateCtx =
    text.match(/(?:Journey\s*Date(?:\s*&\s*Time)?|Date\s*of\s*Journey|DOJ)\s*[:\-]?\s*([^\n]{6,35})/i)?.[1] ?? flat;
  const journeyDate = parseDateToIso(dateCtx) ?? parseDateToIso(flat);

  const timeMatch =
    dateCtx.match(/\b(\d{1,2}:\d{2})(?:\s*(AM|PM))?\b/i) ??
    flat.match(/(?:Departure(?:\s*Time)?|Dep)\s*[:\-]?\s*(\d{1,2}:\d{2})(?:\s*(AM|PM))?/i);
  let departureTime: string | null = null;
  if (timeMatch) {
    let [h, m] = timeMatch[1].split(':').map(Number);
    const ap = timeMatch[2]?.toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    departureTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  // 4. Seat Class (check multi-word "Shovan Chair" before single-word "SHOVAN")
  let classCode: SeatClassCode | null = null;
  if (/shovan\s*chair/i.test(flat)) {
    classCode = 'S_CHAIR';
  } else {
    for (const cls of VALID_CLASSES) {
      if (new RegExp(`\\b${cls}\\b`, 'i').test(flat)) {
        classCode = cls;
        break;
      }
    }
  }

  // 5. Coach & Seat Numbers (e.g. "CHA-12, CHA-13, CHA-14" or "Coach: CHA Seats: 12, 13")
  let coach: string | null = null;
  let seats: string | null = null;
  let passengerCount = 1;

  const hyphenSeats = [...flat.matchAll(/\b([A-Z]{2,4})-(\d{1,3}[A-Z]?)\b/g)].filter(
    (m) => !['BDT', 'PNR', 'NID', 'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'].includes(m[1]),
  );

  if (hyphenSeats.length > 0) {
    coach = hyphenSeats[0][1];
    const seatNums = Array.from(new Set(hyphenSeats.map((m) => m[2])));
    seats = seatNums.join(', ');
    passengerCount = Math.max(1, seatNums.length);
  } else {
    const coachMatch = flat.match(/\bCoach(?:\s*Name)?\s*[:\-]\s*([A-Z]{2,5})\b/i);
    const seatListMatch = flat.match(/\bSeats?(?:\s*No)?\s*[:\-]\s*([0-9A-Z,\s-]{1,40})/i);
    if (coachMatch) coach = coachMatch[1].toUpperCase();
    if (seatListMatch) {
      const cleaned = seatListMatch[1]
        .split(/Fare|Total|PNR|Class|Issue/i)[0]
        .trim()
        .replace(/,\s*$/, '');
      if (cleaned) {
        seats = cleaned;
        const tokens = cleaned.split(/[,\s]+/).filter((t) => /^\d+[A-Z]?$/i.test(t));
        if (tokens.length > 0) passengerCount = tokens.length;
      }
    }
  }

  // 6. PNR
  const pnrMatch = flat.match(/\bPNR(?:\s*(?:No|Number))?\s*[:\-#]?\s*([A-Z0-9]{6,14})\b/i);
  const pnr = pnrMatch ? pnrMatch[1].toUpperCase() : null;

  // 7. Total Fare (BDT)
  const fareMatch =
    flat.match(/(?:Total\s*Fare|Total\s*Amount|Grand\s*Total)\s*[:\-]?\s*(?:BDT|TK|৳)?\s*([\d,]+(?:\.\d{1,2})?)/i) ??
    flat.match(/(?:BDT|৳)\s*([\d,]+(?:\.\d{1,2})?)/i);
  const fareBdt = fareMatch ? Math.round(Number(fareMatch[1].replace(/,/g, ''))) : null;

  // Confidence scoring
  const foundScore = [trainNumber, fromStationId, toStationId, journeyDate, coach, pnr].filter(Boolean).length;
  if (!trainNumber) warnings.push('Could not auto-detect train number — verify manually.');
  if (!fromStationId || !toStationId) warnings.push('Verify From/To station selection before saving.');
  if (!pnr) warnings.push('PNR not detected automatically.');

  const confidence: ParsedBrTicket['confidence'] =
    foundScore >= 5 ? 'high' : foundScore >= 3 ? 'medium' : 'low';

  return {
    trainNumber,
    trainName,
    fromStationId,
    toStationId,
    journeyDate,
    departureTime,
    classCode,
    coach,
    seats,
    pnr,
    fareBdt,
    passengerCount,
    confidence,
    warnings,
  };
}
