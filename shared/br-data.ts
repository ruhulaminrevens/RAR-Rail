import type { CoachPosition, SeatClassCode, Station, TrainDefinition } from './types';

export const DATASET_REVISION = '2027.01-reviewed-v1';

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
  { id: 'santahar', code: 'STU', nameEn: 'Santahar', nameBn: 'সান্তাহার', portalName: 'Santahar', zone: 'west', aliases: ['সান্তাহার', 'bogura', 'নাওগাঁ', 'santahar'], isMajorHub: true },
  { id: 'akkelpur', code: 'AKP', nameEn: 'Akkelpur', nameBn: 'আক্কেলপুর', portalName: 'Akkelpur', zone: 'west', aliases: ['আক্কেলপুর'] },
  { id: 'joypurhat', code: 'JYP', nameEn: 'Joypurhat', nameBn: 'জয়পুরহাট', portalName: 'Joypurhat', zone: 'west', aliases: ['জয়পুরহাট'], isMajorHub: true },
  { id: 'parbatipur', code: 'PBT', nameEn: 'Parbatipur', nameBn: 'পার্বতীপুর', portalName: 'Parbatipur', zone: 'west', aliases: ['পার্বতীপুর'], isMajorHub: true },
  { id: 'dinajpur', code: 'DJP', nameEn: 'Dinajpur', nameBn: 'দিনাজপুর', portalName: 'Dinajpur', zone: 'west', aliases: ['দিনাজপুর'], isMajorHub: true },
  { id: 'panchagarh', code: 'PCG', nameEn: 'B M Sirajul Islam (Panchagarh)', nameBn: 'পঞ্চগড়', portalName: 'Panchagarh', zone: 'west', aliases: ['পঞ্চগড়', 'panchagarh'], isMajorHub: true },
  { id: 'bogura', code: 'BGR', nameEn: 'Bogura', nameBn: 'বগুড়া', portalName: 'Bogura', zone: 'west', aliases: ['বগুড়া', 'bogra'], isMajorHub: true },
  { id: 'rangpur', code: 'RGP', nameEn: 'Rangpur', nameBn: 'রংপুর', portalName: 'Rangpur', zone: 'west', aliases: ['রংপুর', 'rangpur'], isMajorHub: true },
  { id: 'khulna', code: 'KLN', nameEn: 'Khulna', nameBn: 'খুলনা', portalName: 'Khulna', zone: 'west', aliases: ['খুলনা', 'khulna'], isMajorHub: true },
  { id: 'jashore', code: 'JSR', nameEn: 'Jashore', nameBn: 'যশোর', portalName: 'Jashore', zone: 'west', aliases: ['যশোর', 'jessore'], isMajorHub: true },
  { id: 'bhanga', code: 'BHG', nameEn: 'Bhanga Junction', nameBn: 'ভাঙ্গা জংশন', portalName: 'Bhanga', zone: 'west', aliases: ['ভাঙ্গা', 'padma'], isMajorHub: true },
  { id: 'bhairab_bazar', code: 'BHB', nameEn: 'Bhairab Bazar', nameBn: 'ভৈরব বাজার', portalName: 'Bhairab_Bazar', zone: 'east', aliases: ['ভৈরব', 'bhairab'], isMajorHub: true },
  { id: 'brahmanbaria', code: 'BBR', nameEn: 'Brahmanbaria', nameBn: 'ব্রাহ্মণবাড়িয়া', portalName: 'Brahmanbaria', zone: 'east', aliases: ['ব্রাহ্মণবাড়িয়া'], isMajorHub: true },
  { id: 'akhaura', code: 'AKA', nameEn: 'Akhaura', nameBn: 'আখাউড়া', portalName: 'Akhaura', zone: 'east', aliases: ['আখাউড়া'], isMajorHub: true },
  { id: 'cumilla', code: 'CML', nameEn: 'Cumilla', nameBn: 'কুমিল্লা', portalName: 'Cumilla', zone: 'east', aliases: ['কুমিল্লা', 'comilla'], isMajorHub: true },
  { id: 'feni', code: 'FNI', nameEn: 'Feni', nameBn: 'ফেনী', portalName: 'Feni', zone: 'east', aliases: ['ফেনী', 'feni'], isMajorHub: true },
  { id: 'chattogram', code: 'CTG', nameEn: 'Chattogram', nameBn: 'চট্টগ্রাম', portalName: 'Chattogram', zone: 'east', aliases: ['চট্টগ্রাম', 'chittagong', 'ctg'], isMajorHub: true },
  { id: 'coxs_bazar', code: 'CXB', nameEn: "Cox's Bazar", nameBn: 'কক্সবাজার', portalName: 'Coxs_Bazar', zone: 'east', aliases: ['কক্সবাজার', 'cox'], isMajorHub: true },
  { id: 'sreemangal', code: 'SML', nameEn: 'Sreemangal', nameBn: 'শ্রীমঙ্গল', portalName: 'Sreemangal', zone: 'east', aliases: ['শ্রীমঙ্গল'], isMajorHub: true },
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

export const TRAINS: TrainDefinition[] = [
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
      { seq: 13, stationId: 'panchagarh', arrival: '20:10', departure: null, dayOffset: 0, distanceKm: 520 },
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
    priorityHubIds: ['ibrahimabad', 'natore', 'santahar', 'bogura'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '09:10', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '09:33', departure: '09:38', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'ibrahimabad', arrival: '11:15', departure: '11:18', dayOffset: 0, distanceKm: 120 },
      { seq: 4, stationId: 'natore', arrival: '13:05', departure: '13:08', dayOffset: 0, distanceKm: 236 },
      { seq: 5, stationId: 'santahar', arrival: '13:52', departure: '13:58', dayOffset: 0, distanceKm: 279 },
      { seq: 6, stationId: 'bogura', arrival: '14:46', departure: '14:52', dayOffset: 0, distanceKm: 325 },
      { seq: 7, stationId: 'rangpur', arrival: '18:00', departure: null, dayOffset: 0, distanceKm: 445 },
    ],
  },
  {
    number: '701',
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
      { seq: 1, stationId: 'chattogram', arrival: null, departure: '07:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '11:32', departure: '11:37', dayOffset: 0, distanceKm: 303 },
      { seq: 3, stationId: 'dhaka', arrival: '12:00', departure: null, dayOffset: 0, distanceKm: 321 },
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
    number: '741',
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
      { seq: 1, stationId: 'chattogram', arrival: null, departure: '23:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'feni', arrival: '00:25', departure: '00:28', dayOffset: 1, distanceKm: 90 },
      { seq: 3, stationId: 'cumilla', arrival: '01:18', departure: '01:21', dayOffset: 1, distanceKm: 145 },
      { seq: 4, stationId: 'akhaura', arrival: '02:10', departure: '02:15', dayOffset: 1, distanceKm: 196 },
      { seq: 5, stationId: 'brahmanbaria', arrival: '02:34', departure: '02:37', dayOffset: 1, distanceKm: 214 },
      { seq: 6, stationId: 'bhairab_bazar', arrival: '02:56', departure: '03:00', dayOffset: 1, distanceKm: 235 },
      { seq: 7, stationId: 'biman_bandar', arrival: '04:42', departure: '04:47', dayOffset: 1, distanceKm: 303 },
      { seq: 8, stationId: 'dhaka', arrival: '05:15', departure: null, dayOffset: 1, distanceKm: 321 },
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
    number: '709',
    nameEn: 'Parabat Express',
    nameBn: 'পারাবত এক্সপ্রেস',
    zone: 'east',
    offDay: 2, // Tuesday
    classes: ['AC_B', 'AC_S', 'SNIGDHA', 'S_CHAIR'],
    rakeType: 'PT INKA Meter Gauge',
    priorityHubIds: ['bhairab_bazar', 'brahmanbaria', 'akhaura', 'sreemangal'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_EAST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '06:30', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'biman_bandar', arrival: '06:53', departure: '06:58', dayOffset: 0, distanceKm: 18 },
      { seq: 3, stationId: 'bhairab_bazar', arrival: '08:15', departure: '08:18', dayOffset: 0, distanceKm: 86 },
      { seq: 4, stationId: 'brahmanbaria', arrival: '08:38', departure: '08:41', dayOffset: 0, distanceKm: 107 },
      { seq: 5, stationId: 'akhaura', arrival: '09:05', departure: '09:10', dayOffset: 0, distanceKm: 125 },
      { seq: 6, stationId: 'sreemangal', arrival: '11:12', departure: '11:17', dayOffset: 0, distanceKm: 238 },
      { seq: 7, stationId: 'sylhet', arrival: '13:00', departure: null, dayOffset: 0, distanceKm: 319 },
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
    priorityHubIds: ['bhanga', 'jashore'],
    indicativeBasePerKm: INDICATIVE_RATES,
    coaches: STANDARD_WEST_RAKE,
    stops: [
      { seq: 1, stationId: 'dhaka', arrival: null, departure: '08:00', dayOffset: 0, distanceKm: 0 },
      { seq: 2, stationId: 'bhanga', arrival: '09:18', departure: '09:22', dayOffset: 0, distanceKm: 77 },
      { seq: 3, stationId: 'jashore', arrival: '11:10', departure: '11:15', dayOffset: 0, distanceKm: 178 },
      { seq: 4, stationId: 'khulna', arrival: '12:25', departure: null, dayOffset: 0, distanceKm: 238 },
    ],
  },
];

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
  // Minimum intercity fare floor + round to nearest 5 BDT
  return Math.max(45, Math.round((dist * rate) / 5) * 5);
}
