import type { CoachPosition, SeatClassCode, Station, TrainDefinition } from './types';

export const DATASET_REVISION = '2027.01-reviewed-v2';

export const SEAT_CLASS_LABELS: Record<SeatClassCode, { en: string; bn: string }> = {
  AC_B: { en: 'AC Berth', bn: 'এসি বার্থ' },
  AC_S: { en: 'AC Seat', bn: 'এসি সিট' },
  SNIGDHA: { en: 'Snigdha (AC Chair)', bn: 'স্নিগ্ধা (এসি চেয়ার)' },
  F_BERTH: { en: 'First Berth', bn: 'ফার্স্ট বার্থ' },
  F_SEAT: { en: 'First Seat', bn: 'ফার্স্ট সিট' },
  S_CHAIR: { en: 'Shovan Chair', bn: 'শোভন চেয়ার' },
  SHOVAN: { en: 'Shovan', bn: 'শোভন' },
  SHULOV: { en: 'Shulov', bn: 'সুলভ' },
};

export const STATIONS: Station[] = [
  { id: 'dhaka', code: 'DA', nameEn: 'Dhaka', nameBn: 'ঢাকা (কমলাপুর)', portalName: 'Dhaka', zone: 'east', aliases: ['komlapur', 'kamalapur', 'কমলাপুর', 'ঢাকা', 'dhaka'], isMajorHub: true },
  { id: 'biman_bandar', code: 'BMAN', nameEn: 'Biman Bandar', nameBn: 'বিমানবন্দর', portalName: 'Biman_Bandar', zone: 'east', aliases: ['airport', 'bimanbandar', 'বিমানবন্দর', 'এয়ারপোর্ট'], isMajorHub: true },
  { id: 'joydebpur', code: 'JDP', nameEn: 'Joydebpur', nameBn: 'জয়দেবপুর', portalName: 'Joydebpur', zone: 'east', aliases: ['gazipur', 'জয়দেবপুর', 'গাজীপুর'], isMajorHub: true },
  { id: 'tangail', code: 'TGL', nameEn: 'Tangail', nameBn: 'টাঙ্গাইল', portalName: 'Tangail', zone: 'west', aliases: ['টাঙ্গাইল', 'tangail'], isMajorHub: true },
  { id: 'ibrahimabad', code: 'IBD', nameEn: 'Ibrahimabad (Jamuna Bridge E)', nameBn: 'ইব্রাহীমাবাদ (যমুনা সেতু পূর্ব)', portalName: 'BBSetu_E', zone: 'west', aliases: ['bbsetu', 'jamuna', 'বঙ্গবন্ধু সেতু', 'ইব্রাহীমাবাদ'], isMajorHub: true },
  { id: 'sh_m_mansur_ali', code: 'SMMA', nameEn: 'SH M Mansur Ali', nameBn: 'শহীদ এম মনসুর আলী', portalName: 'SH M Mansur Ali', zone: 'west', aliases: ['sirajganj', 'সিরাজগঞ্জ', 'মনসুর আলী'] },
  { id: 'ullapara', code: 'ULP', nameEn: 'Ullapara', nameBn: 'উল্লাপাড়া', portalName: 'Ullapara', zone: 'west', aliases: ['উল্লাপাড়া', 'ullapara'], isMajorHub: true },
  { id: 'bhangura', code: 'BGU', nameEn: 'Bhangura', nameBn: 'ভাঙ্গুড়া', portalName: 'Bhangura', zone: 'west', aliases: ['ভাঙ্গুড়া'] },
  { id: 'chatmohar', code: 'CMO', nameEn: 'Chatmohar', nameBn: 'চাটমোহর', portalName: 'Chatmohar', zone: 'west', aliases: ['চাটমোহর', 'pabna'] },
  { id: 'ishwardi_bypass', code: 'ISD', nameEn: 'Ishwardi Bypass', nameBn: 'ঈশ্বরদী বাইপাস', portalName: 'Ishwardi Bypass', zone: 'west', aliases: ['ishurdi', 'ঈশ্বরদী'], isMajorHub: true },
  { id: 'abdulpur', code: 'ABD', nameEn: 'Abdulpur', nameBn: 'আব্দুলপুর', portalName: 'Abdulpur', zone: 'west', aliases: ['আব্দুলপুর'] },
  { id: 'natore', code: 'NTR', nameEn: 'Natore', nameBn: 'নাটোর', portalName: 'Natore', zone: 'west', aliases: ['নাটোর', 'natore'], isMajorHub: true },
  { id: 'rajshahi', code: 'RAJ', nameEn: 'Rajshahi', nameBn: 'রাজশাহী', portalName: 'Rajshahi', zone: 'west', aliases: ['রাজশাহী', 'rajshahi'], isMajorHub: true },
  { id: 'chapainawabganj', code: 'CNG', nameEn: 'Chapainawabganj', nameBn: 'চাঁপাইনবাবগঞ্জ', portalName: 'Chapainawabganj', zone: 'west', aliases: ['চাঁপাইনবাবগঞ্জ', 'chapai'] },
  { id: 'santahar', code: 'STU', nameEn: 'Santahar', nameBn: 'সান্তাহার', portalName: 'Santahar', zone: 'west', aliases: ['সান্তাহার', 'naogaon', 'নওগাঁ', 'santahar'], isMajorHub: true },
  { id: 'akkelpur', code: 'AKP', nameEn: 'Akkelpur', nameBn: 'আক্কেলপুর', portalName: 'Akkelpur', zone: 'west', aliases: ['আক্কেলপুর'] },
  { id: 'joypurhat', code: 'JYP', nameEn: 'Joypurhat', nameBn: 'জয়পুরহাট', portalName: 'Joypurhat', zone: 'west', aliases: ['জয়পুরহাট'], isMajorHub: true },
  { id: 'birampur', code: 'BMP', nameEn: 'Birampur', nameBn: 'বিরামপুর', portalName: 'Birampur', zone: 'west', aliases: ['বিরামপুর'] },
  { id: 'parbatipur', code: 'PBT', nameEn: 'Parbatipur', nameBn: 'পার্বতীপুর', portalName: 'Parbatipur', zone: 'west', aliases: ['পার্বতীপুর'], isMajorHub: true },
  { id: 'saidpur', code: 'SDP', nameEn: 'Saidpur', nameBn: 'সৈয়দপুর', portalName: 'Saidpur', zone: 'west', aliases: ['সৈয়দপুর', 'saidpur'], isMajorHub: true },
  { id: 'nilphamari', code: 'NPH', nameEn: 'Nilphamari', nameBn: 'নীলফামারী', portalName: 'Nilphamari', zone: 'west', aliases: ['নীলফামারী'] },
  { id: 'chilahati', code: 'CHT', nameEn: 'Chilahati', nameBn: 'চিলাহাটি', portalName: 'Chilahati', zone: 'west', aliases: ['চিলাহাটি'] },
  { id: 'dinajpur', code: 'DJP', nameEn: 'Dinajpur', nameBn: 'দিনাজপুর', portalName: 'Dinajpur', zone: 'west', aliases: ['দিনাজপুর'], isMajorHub: true },
  { id: 'thakurgaon_road', code: 'TGR', nameEn: 'Thakurgaon Road', nameBn: 'ঠাকুরগাঁও রোড', portalName: 'Thakurgaon_Road', zone: 'west', aliases: ['ঠাকুরগাঁও', 'thakurgaon'], isMajorHub: true },
  { id: 'panchagarh', code: 'PCG', nameEn: 'B M Sirajul Islam (Panchagarh)', nameBn: 'পঞ্চগড়', portalName: 'Panchagarh', zone: 'west', aliases: ['পঞ্চগড়', 'panchagarh'], isMajorHub: true },
  { id: 'bogura', code: 'BGR', nameEn: 'Bogura', nameBn: 'বগুড়া', portalName: 'Bogura', zone: 'west', aliases: ['বগুড়া', 'bogra'], isMajorHub: true },
  { id: 'gaibandha', code: 'GBD', nameEn: 'Gaibandha', nameBn: 'গাইবান্ধা', portalName: 'Gaibandha', zone: 'west', aliases: ['গাইবান্ধা'], isMajorHub: true },
  { id: 'kaunia', code: 'KNA', nameEn: 'Kaunia', nameBn: 'কাউনিয়া', portalName: 'Kaunia', zone: 'west', aliases: ['কাউনিয়া'], isMajorHub: true },
  { id: 'rangpur', code: 'RGP', nameEn: 'Rangpur', nameBn: 'রংপুর', portalName: 'Rangpur', zone: 'west', aliases: ['রংপুর', 'rangpur'], isMajorHub: true },
  { id: 'lalmonirhat', code: 'LMH', nameEn: 'Lalmonirhat', nameBn: 'লালমনিরহাট', portalName: 'Lalmonirhat', zone: 'west', aliases: ['লালমনিরহাট'], isMajorHub: true },
  { id: 'bhanga', code: 'BHG', nameEn: 'Bhanga Junction', nameBn: 'ভাঙ্গা জংশন', portalName: 'Bhanga', zone: 'west', aliases: ['ভাঙ্গা', 'padma'], isMajorHub: true },
  { id: 'kashiani', code: 'KSN', nameEn: 'Kashiani', nameBn: 'কাশিয়ানী', portalName: 'Kashiani', zone: 'west', aliases: ['কাশিয়ানী'] },
  { id: 'narail', code: 'NRL', nameEn: 'Narail', nameBn: 'নড়াইল', portalName: 'Narail', zone: 'west', aliases: ['নড়াইল'] },
  { id: 'chuadanga', code: 'CDG', nameEn: 'Chuadanga', nameBn: 'চুয়াডাঙ্গা', portalName: 'Chuadanga', zone: 'west', aliases: ['চুয়াডাঙ্গা'] },
  { id: 'jashore', code: 'JSR', nameEn: 'Jashore', nameBn: 'যশোর', portalName: 'Jashore', zone: 'west', aliases: ['যশোর', 'jessore'], isMajorHub: true },
  { id: 'khulna', code: 'KLN', nameEn: 'Khulna', nameBn: 'খুলনা', portalName: 'Khulna', zone: 'west', aliases: ['খুলনা', 'khulna'], isMajorHub: true },
  { id: 'bhairab_bazar', code: 'BHB', nameEn: 'Bhairab Bazar', nameBn: 'ভৈরব বাজার', portalName: 'Bhairab_Bazar', zone: 'east', aliases: ['ভৈরব', 'bhairab'], isMajorHub: true },
  { id: 'brahmanbaria', code: 'BBR', nameEn: 'Brahmanbaria', nameBn: 'ব্রাহ্মণবাড়িয়া', portalName: 'Brahmanbaria', zone: 'east', aliases: ['ব্রাহ্মণবাড়িয়া'], isMajorHub: true },
  { id: 'akhaura', code: 'AKA', nameEn: 'Akhaura', nameBn: 'আখাউড়া', portalName: 'Akhaura', zone: 'east', aliases: ['আখাউড়া'], isMajorHub: true },
  { id: 'cumilla', code: 'CML', nameEn: 'Cumilla', nameBn: 'কুমিল্লা', portalName: 'Cumilla', zone: 'east', aliases: ['কুমিল্লা', 'comilla'], isMajorHub: true },
  { id: 'feni', code: 'FNI', nameEn: 'Feni', nameBn: 'ফেনী', portalName: 'Feni', zone: 'east', aliases: ['ফেনী', 'feni'], isMajorHub: true },
  { id: 'chattogram', code: 'CTG', nameEn: 'Chattogram', nameBn: 'চট্টগ্রাম', portalName: 'Chattogram', zone: 'east', aliases: ['চট্টগ্রাম', 'chittagong', 'ctg'], isMajorHub: true },
  { id: 'coxs_bazar', code: 'CXB', nameEn: "Cox's Bazar", nameBn: 'কক্সবাজার', portalName: 'Coxs_Bazar', zone: 'east', aliases: ['কক্সবাজার', 'cox'], isMajorHub: true },
  { id: 'shaistaganj', code: 'STG', nameEn: 'Shaistaganj', nameBn: 'শায়েস্তাগঞ্জ', portalName: 'Shaistaganj', zone: 'east', aliases: ['শায়েস্তাগঞ্জ', 'habiganj'] },
  { id: 'sreemangal', code: 'SML', nameEn: 'Sreemangal', nameBn: 'শ্রীমঙ্গল', portalName: 'Sreemangal', zone: 'east', aliases: ['শ্রীমঙ্গল'], isMajorHub: true },
  { id: 'kulaura', code: 'KLA', nameEn: 'Kulaura', nameBn: 'কুলাউড়া', portalName: 'Kulaura', zone: 'east', aliases: ['কুলাউড়া'] },
  { id: 'sylhet', code: 'SYL', nameEn: 'Sylhet', nameBn: 'সিলেট', portalName: 'Sylhet', zone: 'east', aliases: ['সিলেট', 'sylhet'], isMajorHub: true },
];

export const STATION_BY_ID: Record<string, Station> = Object.fromEntries(
  STATIONS.map((s) => [s.id, s]),
);

const STANDARD_WEST_RAKE: CoachPosition[] = [
  { code: 'LOCO', labelBn: 'ইঞ্জিন', classCode: 'ENGINE', seats: 0 },
  { code: 'KA', labelBn: 'ক (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'KHA', labelBn: 'খ (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'GA', labelBn: 'গ (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'GHA', labelBn: 'ঘ (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'UMO', labelBn: 'ঙ (ডাইনিং/গার্ড)', classCode: 'DINING', seats: 30 },
  { code: 'CHA', labelBn: 'চ (স্নিগ্ধা)', classCode: 'SNIGDHA', seats: 55 },
  { code: 'CHHA', labelBn: 'ছ (স্নিগ্ধা)', classCode: 'SNIGDHA', seats: 55 },
  { code: 'JA', labelBn: 'জ (এসি সিট)', classCode: 'AC_S', seats: 48 },
  { code: 'JHA', labelBn: 'ঝ (এসি বার্থ)', classCode: 'AC_B', seats: 36 },
  { code: 'TA', labelBn: 'ট (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'THA', labelBn: 'ঠ (পাওয়ার কার)', classCode: 'POWER', seats: 0 },
];

const STANDARD_EAST_RAKE: CoachPosition[] = [
  { code: 'LOCO', labelBn: 'ইঞ্জিন', classCode: 'ENGINE', seats: 0 },
  { code: 'KA', labelBn: 'ক (স্নিগ্ধা)', classCode: 'SNIGDHA', seats: 55 },
  { code: 'KHA', labelBn: 'খ (স্নিগ্ধা)', classCode: 'SNIGDHA', seats: 55 },
  { code: 'GA', labelBn: 'গ (স্নিগ্ধা)', classCode: 'SNIGDHA', seats: 55 },
  { code: 'GHA', labelBn: 'ঘ (এসি সিট)', classCode: 'AC_S', seats: 48 },
  { code: 'UMO', labelBn: 'ঙ (ডাইনিং)', classCode: 'DINING', seats: 24 },
  { code: 'CHA', labelBn: 'চ (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'CHHA', labelBn: 'ছ (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'JA', labelBn: 'জ (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'JHA', labelBn: 'ঝ (শোভন চেয়ার)', classCode: 'S_CHAIR', seats: 60 },
  { code: 'THA', labelBn: 'ঠ (পাওয়ার কার)', classCode: 'POWER', seats: 0 },
];

const INDICATIVE_RATES: Record<SeatClassCode, number> = {
  AC_B: 3.9,
  AC_S: 2.7,
  SNIGDHA: 2.35,
  F_BERTH: 2.5,
  F_SEAT: 1.7,
  S_CHAIR: 1.22,
  SHOVAN: 1.0,
  SHULOV: 0.72,
};

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatMinutes(totalMin: number): { hhmm: string; dayOffset: number } {
  const dayOffset = Math.floor(totalMin / 1440);
  const mod = ((totalMin % 1440) + 1440) % 1440;
  const h = String(Math.floor(mod / 60)).padStart(2, '0');
  const m = String(mod % 60).padStart(2, '0');
  return { hhmm: `${h}:${m}`, dayOffset };
}

/**
 * Generates a symmetric return direction train from a primary train's stop distances and run durations.
 */
function buildReturnTrain(
  base: TrainDefinition,
  returnNumber: string,
  departureHhMm: string,
  returnOffDay: number | null = base.offDay,
): TrainDefinition {
  const totalDist = base.stops[base.stops.length - 1].distanceKm;
  const baseStartMin = parseMinutes(base.stops[0].departure ?? '08:00');
  const baseLastStop = base.stops[base.stops.length - 1];
  const baseEndMin = parseMinutes(baseLastStop.arrival ?? '12:00') + baseLastStop.dayOffset * 1440;
  const totalDuration = Math.max(60, baseEndMin - baseStartMin);

  const reversed = [...base.stops].reverse();
  const startMin = parseMinutes(departureHhMm);

  const stops = reversed.map((s, idx) => {
    const distFromReturnOrigin = totalDist - s.distanceKm;
    const ratio = totalDist > 0 ? distFromReturnOrigin / totalDist : idx / Math.max(1, reversed.length - 1);
    const arrMin = Math.round(startMin + ratio * totalDuration);
    const arrFmt = formatMinutes(arrMin);
    const depFmt = formatMinutes(arrMin + (idx === 0 ? 0 : 3));

    return {
      seq: idx + 1,
      stationId: s.stationId,
      arrival: idx === 0 ? null : arrFmt.hhmm,
      departure: idx === reversed.length - 1 ? null : idx === 0 ? departureHhMm : depFmt.hhmm,
      dayOffset: idx === 0 ? 0 : arrFmt.dayOffset,
      distanceKm: distFromReturnOrigin,
    };
  });

  return {
    ...base,
    number: returnNumber,
    offDay: returnOffDay,
    stops,
  };
}

const PRIMARY_TRAINS: TrainDefinition[] = [
  {
    number: '705',
    nameEn: 'Ekota Express',
    nameBn: 'একতা এক্সপ্রেস',
    zone: 'west',
    offDay: null,
    classes: ['AC_B', 'AC_S', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA (Indonesian Broad Gauge)',
    priorityHubIds: ['tangail', 'ullapara', 'natore', 'santahar', 'joypurhat', 'parbatipur'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '10:15', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '10:38', departure: '10:43', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'joydebpur', arrival: '11:06', departure: '11:10', dayOffset: 0, distanceKm: 34 },
      { seq: 4, stationId: 'tangail', arrival: '12:03', departure: '12:05', dayOffset: 0, distanceKm: 98 },
      { seq: 5, stationId: 'ibrahimabad', arrival: '12:26', departure: '12:28', dayOffset: 0, distanceKm: 120 },
      { seq: 6, stationId: 'sh_m_mansur_ali', arrival: '12:44', departure: '12:46', dayOffset: 0, distanceKm: 138 },
      { seq: 7, stationId: 'ullapara', arrival: '13:02', departure: '13:05', dayOffset: 0, distanceKm: 158 },
      { seq: 8, stationId: 'natore', arrival: '14:18', departure: '14:21', dayOffset: 0, distanceKm: 236 },
      { seq: 9, stationId: 'santahar', arrival: '15:05', departure: '15:10', dayOffset: 0, distanceKm: 279 },
      { seq: 10, stationId: 'joypurhat', arrival: '15:46', departure: '15:49', dayOffset: 0, distanceKm: 318 },
      { seq: 11, stationId: 'parbatipur', arrival: '16:50', departure: '17:05', dayOffset: 0, distanceKm: 378 },
      { seq: 12, stationId: 'dinajpur', arrival: '17:45', departure: '17:52', dayOffset: 0, distanceKm: 412 },
      { seq: 13, stationId: 'thakurgaon_road', arrival: '18:55', departure: '19:00', dayOffset: 0, distanceKm: 472 },
      { seq: 14, stationId: 'panchagarh', arrival: '20:10', departure: null, dayOffset: 0, distanceKm: 520 },
    ],
  },
  {
    number: '757',
    nameEn: 'Drutojan Express',
    nameBn: 'দ্রুতযান এক্সপ্রেস',
    zone: 'west',
    offDay: null,
    classes: ['AC_B', 'AC_S', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA (Indonesian Broad Gauge)',
    priorityHubIds: ['tangail', 'ullapara', 'natore', 'santahar', 'parbatipur'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '20:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '20:23', departure: '20:28', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'joydebpur', arrival: '20:51', departure: '20:54', dayOffset: 0, distanceKm: 34 },
      { seq: 4, stationId: 'tangail', arrival: '21:48', departure: '21:50', dayOffset: 0, distanceKm: 98 },
      { seq: 5, stationId: 'ibrahimabad', arrival: '22:12', departure: '22:14', dayOffset: 0, distanceKm: 120 },
      { seq: 6, stationId: 'ullapara', arrival: '22:48', departure: '22:51', dayOffset: 0, distanceKm: 158 },
      { seq: 7, stationId: 'natore', arrival: '00:10', departure: '00:13', dayOffset: 1, distanceKm: 236 },
      { seq: 8, stationId: 'santahar', arrival: '00:55', departure: '01:00', dayOffset: 1, distanceKm: 279 },
      { seq: 9, stationId: 'joypurhat', arrival: '01:36', departure: '01:39', dayOffset: 1, distanceKm: 318 },
      { seq: 10, stationId: 'parbatipur', arrival: '02:40', departure: '02:55', dayOffset: 1, distanceKm: 378 },
      { seq: 11, stationId: 'dinajpur', arrival: '03:32', departure: '03:40', dayOffset: 1, distanceKm: 412 },
      { seq: 12, stationId: 'panchagarh', arrival: '06:10', departure: null, dayOffset: 1, distanceKm: 520 },
    ],
  },
  {
    number: '793',
    nameEn: 'Panchagarh Express',
    nameBn: 'পঞ্চগড় এক্সপ্রেস',
    zone: 'west',
    offDay: null,
    classes: ['AC_B', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Express Broad Gauge',
    priorityHubIds: ['natore', 'santahar', 'parbatipur', 'dinajpur'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '23:30', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '23:53', departure: '23:58', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'natore', arrival: '03:35', departure: '03:38', dayOffset: 1, distanceKm: 236 },
      { seq: 4, stationId: 'santahar', arrival: '04:20', departure: '04:25', dayOffset: 1, distanceKm: 279 },
      { seq: 5, stationId: 'parbatipur', arrival: '05:50', departure: '06:00', dayOffset: 1, distanceKm: 378 },
      { seq: 6, stationId: 'dinajpur', arrival: '06:42', departure: '06:48', dayOffset: 1, distanceKm: 412 },
      { seq: 7, stationId: 'thakurgaon_road', arrival: '07:45', departure: '07:50', dayOffset: 1, distanceKm: 472 },
      { seq: 8, stationId: 'panchagarh', arrival: '08:50', departure: null, dayOffset: 1, distanceKm: 520 },
    ],
  },
  {
    number: '753',
    nameEn: 'Silkcity Express',
    nameBn: 'সিল্কসিটি এক্সপ্রেস',
    zone: 'west',
    offDay: 0, // Sunday
    classes: ['AC_S', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'LHB Red-Green Rake',
    priorityHubIds: ['tangail', 'ullapara', 'ishwardi_bypass'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '14:30', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '14:53', departure: '14:58', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'joydebpur', arrival: '15:21', departure: '15:24', dayOffset: 0, distanceKm: 34 },
      { seq: 4, stationId: 'tangail', arrival: '16:18', departure: '16:20', dayOffset: 0, distanceKm: 98 },
      { seq: 5, stationId: 'ibrahimabad', arrival: '16:40', departure: '16:42', dayOffset: 0, distanceKm: 120 },
      { seq: 6, stationId: 'ullapara', arrival: '17:16', departure: '17:19', dayOffset: 0, distanceKm: 158 },
      { seq: 7, stationId: 'chatmohar', arrival: '17:52', departure: '17:54', dayOffset: 0, distanceKm: 192 },
      { seq: 8, stationId: 'ishwardi_bypass', arrival: '18:22', departure: '18:25', dayOffset: 0, distanceKm: 215 },
      { seq: 9, stationId: 'abdulpur', arrival: '18:45', departure: '18:47', dayOffset: 0, distanceKm: 230 },
      { seq: 10, stationId: 'rajshahi', arrival: '19:40', departure: null, dayOffset: 0, distanceKm: 274 },
    ],
  },
  {
    number: '791',
    nameEn: 'Bonolota Express',
    nameBn: 'বনলতা এক্সপ্রেস',
    zone: 'west',
    offDay: 5, // Friday
    classes: ['SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Non-Stop Intercity',
    priorityHubIds: ['biman_bandar', 'rajshahi'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '13:30', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '13:53', departure: '13:58', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'rajshahi', arrival: '18:05', departure: '18:20', dayOffset: 0, distanceKm: 274 },
      { seq: 4, stationId: 'chapainawabganj', arrival: '19:15', departure: null, dayOffset: 0, distanceKm: 324 },
    ],
  },
  {
    number: '769',
    nameEn: 'Dhumketu Express',
    nameBn: 'ধূমকেতু এক্সপ্রেস',
    zone: 'west',
    offDay: 4, // Thursday
    classes: ['AC_B', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'LHB Broad Gauge',
    priorityHubIds: ['tangail', 'ullapara', 'ishwardi_bypass'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '06:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '06:23', departure: '06:28', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'joydebpur', arrival: '06:51', departure: '06:54', dayOffset: 0, distanceKm: 34 },
      { seq: 4, stationId: 'tangail', arrival: '07:45', departure: '07:47', dayOffset: 0, distanceKm: 98 },
      { seq: 5, stationId: 'ullapara', arrival: '08:40', departure: '08:43', dayOffset: 0, distanceKm: 158 },
      { seq: 6, stationId: 'ishwardi_bypass', arrival: '09:45', departure: '09:48', dayOffset: 0, distanceKm: 215 },
      { seq: 7, stationId: 'rajshahi', arrival: '11:40', departure: null, dayOffset: 0, distanceKm: 274 },
    ],
  },
  {
    number: '759',
    nameEn: 'Padma Express',
    nameBn: 'পদ্মা এক্সপ্রেস',
    zone: 'west',
    offDay: 2, // Tuesday
    classes: ['AC_B', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'LHB Broad Gauge',
    priorityHubIds: ['tangail', 'ullapara', 'ishwardi_bypass'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '22:45', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '23:08', departure: '23:13', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'joydebpur', arrival: '23:36', departure: '23:39', dayOffset: 0, distanceKm: 34 },
      { seq: 4, stationId: 'tangail', arrival: '00:32', departure: '00:34', dayOffset: 1, distanceKm: 98 },
      { seq: 5, stationId: 'ullapara', arrival: '01:28', departure: '01:31', dayOffset: 1, distanceKm: 158 },
      { seq: 6, stationId: 'ishwardi_bypass', arrival: '02:35', departure: '02:38', dayOffset: 1, distanceKm: 215 },
      { seq: 7, stationId: 'rajshahi', arrival: '04:00', departure: null, dayOffset: 1, distanceKm: 274 },
    ],
  },
  {
    number: '771',
    nameEn: 'Rangpur Express',
    nameBn: 'রংপুর এক্সপ্রেস',
    zone: 'west',
    offDay: 1, // Monday
    classes: ['AC_B', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Broad Gauge',
    priorityHubIds: ['ibrahimabad', 'natore', 'santahar', 'bogura', 'gaibandha'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '09:10', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '09:33', departure: '09:38', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'ibrahimabad', arrival: '11:15', departure: '11:18', dayOffset: 0, distanceKm: 120 },
      { seq: 4, stationId: 'natore', arrival: '13:05', departure: '13:08', dayOffset: 0, distanceKm: 236 },
      { seq: 5, stationId: 'santahar', arrival: '13:52', departure: '13:58', dayOffset: 0, distanceKm: 279 },
      { seq: 6, stationId: 'bogura', arrival: '14:46', departure: '14:52', dayOffset: 0, distanceKm: 325 },
      { seq: 7, stationId: 'gaibandha', arrival: '16:10', departure: '16:15', dayOffset: 0, distanceKm: 382 },
      { seq: 8, stationId: 'kaunia', arrival: '17:20', departure: '17:25', dayOffset: 0, distanceKm: 428 },
      { seq: 9, stationId: 'rangpur', arrival: '18:00', departure: null, dayOffset: 0, distanceKm: 445 },
    ],
  },
  {
    number: '765',
    nameEn: 'Nilsagar Express',
    nameBn: 'নীলসাগর এক্সপ্রেস',
    zone: 'west',
    offDay: 3, // Wednesday
    classes: ['AC_B', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Broad Gauge',
    priorityHubIds: ['tangail', 'natore', 'santahar', 'parbatipur', 'saidpur'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '06:45', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '07:08', departure: '07:13', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'joydebpur', arrival: '07:36', departure: '07:40', dayOffset: 0, distanceKm: 34 },
      { seq: 4, stationId: 'tangail', arrival: '08:30', departure: '08:33', dayOffset: 0, distanceKm: 98 },
      { seq: 5, stationId: 'natore', arrival: '10:42', departure: '10:45', dayOffset: 0, distanceKm: 236 },
      { seq: 6, stationId: 'santahar', arrival: '11:30', departure: '11:35', dayOffset: 0, distanceKm: 279 },
      { seq: 7, stationId: 'joypurhat', arrival: '12:12', departure: '12:15', dayOffset: 0, distanceKm: 318 },
      { seq: 8, stationId: 'parbatipur', arrival: '13:15', departure: '13:25', dayOffset: 0, distanceKm: 378 },
      { seq: 9, stationId: 'saidpur', arrival: '13:50', departure: '13:55', dayOffset: 0, distanceKm: 400 },
      { seq: 10, stationId: 'nilphamari', arrival: '14:22', departure: '14:25', dayOffset: 0, distanceKm: 422 },
      { seq: 11, stationId: 'chilahati', arrival: '15:10', departure: null, dayOffset: 0, distanceKm: 465 },
    ],
  },
  {
    number: '751',
    nameEn: 'Lalmoni Express',
    nameBn: 'লালমনি এক্সপ্রেস',
    zone: 'west',
    offDay: 5, // Friday
    classes: ['AC_B', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Broad Gauge',
    priorityHubIds: ['tangail', 'ullapara', 'natore', 'santahar', 'bogura'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '21:45', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '22:08', departure: '22:13', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'tangail', arrival: '23:30', departure: '23:33', dayOffset: 0, distanceKm: 98 },
      { seq: 4, stationId: 'ullapara', arrival: '00:28', departure: '00:31', dayOffset: 1, distanceKm: 158 },
      { seq: 5, stationId: 'natore', arrival: '01:55', departure: '01:58', dayOffset: 1, distanceKm: 236 },
      { seq: 6, stationId: 'santahar', arrival: '02:45', departure: '02:50', dayOffset: 1, distanceKm: 279 },
      { seq: 7, stationId: 'bogura', arrival: '03:40', departure: '03:46', dayOffset: 1, distanceKm: 325 },
      { seq: 8, stationId: 'gaibandha', arrival: '05:05', departure: '05:10', dayOffset: 1, distanceKm: 382 },
      { seq: 9, stationId: 'kaunia', arrival: '06:15', departure: '06:20', dayOffset: 1, distanceKm: 428 },
      { seq: 10, stationId: 'lalmonirhat', arrival: '07:10', departure: null, dayOffset: 1, distanceKm: 452 },
    ],
  },
  {
    number: '726',
    nameEn: 'Sundarban Express',
    nameBn: 'সুন্দরবন এক্সপ্রেস',
    zone: 'west',
    offDay: 3, // Wednesday
    classes: ['AC_B', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'Padma Bridge Broad Gauge',
    priorityHubIds: ['bhanga', 'chuadanga', 'jashore'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '08:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'bhanga', arrival: '09:18', departure: '09:22', dayOffset: 0, distanceKm: 77 },
      { seq: 3, stationId: 'chuadanga', arrival: '11:30', departure: '11:34', dayOffset: 0, distanceKm: 196 },
      { seq: 4, stationId: 'jashore', arrival: '12:40', departure: '12:45', dayOffset: 0, distanceKm: 260 },
      { seq: 5, stationId: 'khulna', arrival: '13:55', departure: null, dayOffset: 0, distanceKm: 315 },
    ],
  },
  {
    number: '826',
    nameEn: 'Jahanabad Express',
    nameBn: 'জাহানাবাদ এক্সপ্রেস',
    zone: 'west',
    offDay: 1, // Monday
    classes: ['SNIGDHA', 'S_CHAIR'],
    rakeType: 'Padma Bridge Fast Broad Gauge',
    priorityHubIds: ['bhanga', 'kashiani', 'narail'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '20:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'bhanga', arrival: '21:12', departure: '21:15', dayOffset: 0, distanceKm: 77 },
      { seq: 3, stationId: 'kashiani', arrival: '21:55', departure: '21:58', dayOffset: 0, distanceKm: 118 },
      { seq: 4, stationId: 'narail', arrival: '22:32', departure: '22:35', dayOffset: 0, distanceKm: 155 },
      { seq: 5, stationId: 'khulna', arrival: '23:45', departure: null, dayOffset: 0, distanceKm: 212 },
    ],
  },
  {
    number: '702',
    nameEn: 'Suborna Express',
    nameBn: 'সুবর্ণ এক্সপ্রেস',
    zone: 'east',
    offDay: 1, // Monday
    classes: ['SNIGDHA', 'S_CHAIR'],
    rakeType: 'Korean / CRRC Non-Stop Intercity',
    priorityHubIds: ['biman_bandar'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '16:30', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '16:53', departure: '16:58', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'chattogram', arrival: '21:25', departure: null, dayOffset: 0, distanceKm: 321 },
    ],
  },
  {
    number: '788',
    nameEn: 'Sonar Bangla Express',
    nameBn: 'সোনার বাংলা এক্সপ্রেস',
    zone: 'east',
    offDay: 3, // Wednesday
    classes: ['AC_S', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Non-Stop Intercity',
    priorityHubIds: ['biman_bandar'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '07:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '07:23', departure: '07:28', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'chattogram', arrival: '11:55', departure: null, dayOffset: 0, distanceKm: 321 },
    ],
  },
  {
    number: '742',
    nameEn: 'Turna Express',
    nameBn: 'তূর্ণা এক্সপ্রেস',
    zone: 'east',
    offDay: null,
    classes: ['AC_B', 'AC_S', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Meter Gauge',
    priorityHubIds: ['bhairab_bazar', 'brahmanbaria', 'akhaura', 'cumilla', 'feni'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '23:15', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '23:38', departure: '23:43', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'bhairab_bazar', arrival: '01:12', departure: '01:15', dayOffset: 1, distanceKm: 86 },
      { seq: 4, stationId: 'brahmanbaria', arrival: '01:36', departure: '01:39', dayOffset: 1, distanceKm: 107 },
      { seq: 5, stationId: 'akhaura', arrival: '01:58', departure: '02:03', dayOffset: 1, distanceKm: 125 },
      { seq: 6, stationId: 'cumilla', arrival: '02:50', departure: '02:53', dayOffset: 1, distanceKm: 176 },
      { seq: 7, stationId: 'feni', arrival: '03:42', departure: '03:45', dayOffset: 1, distanceKm: 231 },
      { seq: 8, stationId: 'chattogram', arrival: '05:15', departure: null, dayOffset: 1, distanceKm: 321 },
    ],
  },
  {
    number: '704',
    nameEn: 'Mohanagar Provati',
    nameBn: 'মহানগর প্রভাতী',
    zone: 'east',
    offDay: null,
    classes: ['AC_S', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'Korean Meter Gauge',
    priorityHubIds: ['bhairab_bazar', 'brahmanbaria', 'akhaura', 'cumilla', 'feni'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '07:45', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '08:08', departure: '08:13', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'bhairab_bazar', arrival: '09:28', departure: '09:31', dayOffset: 0, distanceKm: 86 },
      { seq: 4, stationId: 'brahmanbaria', arrival: '09:50', departure: '09:53', dayOffset: 0, distanceKm: 107 },
      { seq: 5, stationId: 'akhaura', arrival: '10:15', departure: '10:20', dayOffset: 0, distanceKm: 125 },
      { seq: 6, stationId: 'cumilla', arrival: '11:08', departure: '11:11', dayOffset: 0, distanceKm: 176 },
      { seq: 7, stationId: 'feni', arrival: '11:58', departure: '12:01', dayOffset: 0, distanceKm: 231 },
      { seq: 8, stationId: 'chattogram', arrival: '13:35', departure: null, dayOffset: 0, distanceKm: 321 },
    ],
  },
  {
    number: '814',
    nameEn: "Cox's Bazar Express",
    nameBn: 'কক্সবাজার এক্সপ্রেস',
    zone: 'east',
    offDay: 2, // Tuesday
    classes: ['AC_B', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'Korean Modern Intercity',
    priorityHubIds: ['biman_bandar', 'chattogram'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '23:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '23:23', departure: '23:28', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'chattogram', arrival: '03:40', departure: '04:00', dayOffset: 1, distanceKm: 321 },
      { seq: 4, stationId: 'coxs_bazar', arrival: '07:20', departure: null, dayOffset: 1, distanceKm: 472 },
    ],
  },
  {
    number: '816',
    nameEn: 'Parjatak Express',
    nameBn: 'পর্যটক এক্সপ্রেস',
    zone: 'east',
    offDay: 3, // Wednesday
    classes: ['SNIGDHA', 'S_CHAIR'],
    rakeType: 'Korean Modern Day Intercity',
    priorityHubIds: ['biman_bandar', 'chattogram'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '06:15', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '06:38', departure: '06:43', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'chattogram', arrival: '11:20', departure: '11:40', dayOffset: 0, distanceKm: 321 },
      { seq: 4, stationId: 'coxs_bazar', arrival: '14:40', departure: null, dayOffset: 0, distanceKm: 472 },
    ],
  },
  {
    number: '709',
    nameEn: 'Parabat Express',
    nameBn: 'পারাবত এক্সপ্রেস',
    zone: 'east',
    offDay: 2, // Tuesday
    classes: ['AC_B', 'AC_S', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Meter Gauge',
    priorityHubIds: ['bhairab_bazar', 'brahmanbaria', 'akhaura', 'shaistaganj', 'sreemangal'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '06:30', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '06:53', departure: '06:58', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'bhairab_bazar', arrival: '08:15', departure: '08:18', dayOffset: 0, distanceKm: 86 },
      { seq: 4, stationId: 'brahmanbaria', arrival: '08:38', departure: '08:41', dayOffset: 0, distanceKm: 107 },
      { seq: 5, stationId: 'akhaura', arrival: '09:05', departure: '09:10', dayOffset: 0, distanceKm: 125 },
      { seq: 6, stationId: 'shaistaganj', arrival: '10:25', departure: '10:28', dayOffset: 0, distanceKm: 192 },
      { seq: 7, stationId: 'sreemangal', arrival: '11:12', departure: '11:17', dayOffset: 0, distanceKm: 238 },
      { seq: 8, stationId: 'kulaura', arrival: '12:00', departure: '12:03', dayOffset: 0, distanceKm: 274 },
      { seq: 9, stationId: 'sylhet', arrival: '13:00', departure: null, dayOffset: 0, distanceKm: 319 },
    ],
  },
  {
    number: '773',
    nameEn: 'Kalni Express',
    nameBn: 'কালনী এক্সপ্রেস',
    zone: 'east',
    offDay: 5, // Friday
    classes: ['SNIGDHA', 'S_CHAIR'],
    rakeType: 'Meter Gauge Express',
    priorityHubIds: ['bhairab_bazar', 'akhaura', 'sreemangal', 'kulaura'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '14:55', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '15:18', departure: '15:23', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'bhairab_bazar', arrival: '16:35', departure: '16:38', dayOffset: 0, distanceKm: 86 },
      { seq: 4, stationId: 'akhaura', arrival: '17:20', departure: '17:25', dayOffset: 0, distanceKm: 125 },
      { seq: 5, stationId: 'sreemangal', arrival: '19:22', departure: '19:27', dayOffset: 0, distanceKm: 238 },
      { seq: 6, stationId: 'kulaura', arrival: '20:10', departure: '20:13', dayOffset: 0, distanceKm: 274 },
      { seq: 7, stationId: 'sylhet', arrival: '21:30', departure: null, dayOffset: 0, distanceKm: 319 },
    ],
  },
];

const byNum = Object.fromEntries(PRIMARY_TRAINS.map((t) => [t.number, t]));

// Build symmetric return direction pairs so Swap (⇄) works for every major corridor!
const RETURN_TRAINS: TrainDefinition[] = [
  buildReturnTrain(byNum['705'], '706', '21:10', null), // Ekota Down (Panchagarh -> Dhaka)
  buildReturnTrain(byNum['757'], '758', '07:20', null), // Drutojan Down (Panchagarh -> Dhaka)
  buildReturnTrain(byNum['793'], '794', '12:10', null), // Panchagarh Down
  buildReturnTrain(byNum['753'], '754', '07:40', 0),    // Silkcity Down (Rajshahi -> Dhaka)
  buildReturnTrain(byNum['791'], '792', '06:00', 5),    // Bonolota Down (Chapainawabganj -> Dhaka)
  buildReturnTrain(byNum['769'], '770', '23:20', 3),    // Dhumketu Down
  buildReturnTrain(byNum['759'], '760', '16:00', 2),    // Padma Down
  buildReturnTrain(byNum['771'], '772', '20:10', 0),    // Rangpur Down (Rangpur -> Dhaka)
  buildReturnTrain(byNum['765'], '766', '20:00', 3),    // Nilsagar Down (Chilahati -> Dhaka)
  buildReturnTrain(byNum['751'], '752', '09:50', 5),    // Lalmoni Down (Lalmonirhat -> Dhaka)
  buildReturnTrain(byNum['726'], '725', '21:45', 2),    // Sundarban Up (Khulna -> Dhaka)
  buildReturnTrain(byNum['826'], '825', '06:00', 1),    // Jahanabad Up (Khulna -> Dhaka)
  buildReturnTrain(byNum['702'], '701', '07:00', 1),    // Suborna Up (Chattogram -> Dhaka)
  buildReturnTrain(byNum['788'], '787', '17:00', 2),    // Sonar Bangla Up (Chattogram -> Dhaka)
  buildReturnTrain(byNum['742'], '741', '23:00', null), // Turna Up (Chattogram -> Dhaka)
  buildReturnTrain(byNum['704'], '703', '15:00', null), // Mohanagar Godhuli (Chattogram -> Dhaka)
  buildReturnTrain(byNum['814'], '813', '12:30', 1),    // Cox's Bazar Up (Cox's Bazar -> Dhaka)
  buildReturnTrain(byNum['816'], '815', '19:45', 3),    // Parjatak Up (Cox's Bazar -> Dhaka)
  buildReturnTrain(byNum['709'], '710', '15:45', 2),    // Parabat Down (Sylhet -> Dhaka)
  buildReturnTrain(byNum['773'], '774', '06:15', 5),    // Kalni Down (Sylhet -> Dhaka)
];

export const TRAINS: TrainDefinition[] = [...PRIMARY_TRAINS, ...RETURN_TRAINS];

export const TRAIN_BY_NUMBER: Record<string, TrainDefinition> = Object.fromEntries(
  TRAINS.map((t) => [t.number, t]),
);

export function searchStations(query: string): Station[] {
  const q = query.trim().toLowerCase();
  if (!q) return STATIONS;
  return STATIONS.filter(
    (s) =>
      s.nameEn.toLowerCase().includes(q) ||
      s.nameBn.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.aliases.some((a) => a.toLowerCase().includes(q)),
  );
}

export function findTrainsBetween(fromStationId: string, toStationId: string): TrainDefinition[] {
  return TRAINS.filter((train) => {
    const fromIdx = train.stops.findIndex((s) => s.stationId === fromStationId);
    const toIdx = train.stops.findIndex((s) => s.stationId === toStationId);
    return fromIdx !== -1 && toIdx !== -1 && fromIdx < toIdx;
  });
}

export function estimateIndicativeFare(
  train: TrainDefinition,
  fromSeq: number,
  toSeq: number,
  classCode: SeatClassCode,
): number {
  const from = train.stops.find((s) => s.seq === fromSeq);
  const to = train.stops.find((s) => s.seq === toSeq);
  if (!from || !to || to.distanceKm <= from.distanceKm) return 0;
  const dist = to.distanceKm - from.distanceKm;
  const rate = train.indicativeBasePerKm[classCode] ?? 1.2;
  return Math.max(45, Math.round((dist * rate) / 5) * 5);
}
