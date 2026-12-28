import { PORTAL_FARES } from './fares';
import { minutesUntil, type PortalTrain, type TrainUpdate } from './portal-timetable';
import { searchOptions } from './search';
import { MORE_STATIONS, TIMETABLE } from './timetable';
import type { CoachPosition, RailwayZone, SeatClassCode, Station, TrainDefinition, TrainStop } from './types';

export const DATASET_REVISION = '2026.12-portal-v7';

export const SEAT_CLASS_LABELS: Record<SeatClassCode, { en: string; bn: string }> = {
  AC_B: { en: 'AC Berth', bn: 'এসি বার্থ' },
  AC_S: { en: 'AC Seat', bn: 'এসি সিট' },
  SNIGDHA: { en: 'Snigdha (AC Chair)', bn: 'স্নিগ্ধা (এসি চেয়ার)' },
  F_BERTH: { en: 'First Berth', bn: 'ফার্স্ট বার্থ' },
  F_SEAT: { en: 'First Seat', bn: 'ফার্স্ট সিট' },
  F_CHAIR: { en: 'First Chair', bn: 'ফার্স্ট চেয়ার' },
  S_CHAIR: { en: 'Shovan Chair', bn: 'শোভন চেয়ার' },
  SHOVAN: { en: 'Shovan', bn: 'শোভন' },
  SHULOV: { en: 'Shulov', bn: 'সুলভ' },
};

const MAIN_STATIONS: Station[] = [
  // Dhaka & Central Hub
  { id: 'dhaka', code: 'DA', nameEn: 'Dhaka', nameBn: 'ঢাকা (কমলাপুর)', portalName: 'Dhaka', zone: 'east', aliases: ['komlapur', 'kamalapur', 'কমলাপুর', 'ঢাকা', 'dhaka'], isMajorHub: true },
  { id: 'biman_bandar', code: 'BMAN', nameEn: 'Biman Bandar', nameBn: 'বিমানবন্দর', portalName: 'Biman_Bandar', zone: 'east', aliases: ['airport', 'bimanbandar', 'বিমানবন্দর', 'এয়ারপোর্ট'], isMajorHub: true },
  { id: 'joydebpur', code: 'JDP', nameEn: 'Joydebpur', nameBn: 'জয়দেবপুর', portalName: 'Joydebpur', zone: 'east', aliases: ['gazipur', 'জয়দেবপুর', 'গাজীপুর'], isMajorHub: true },
  { id: 'narsingdi', code: 'NRD', nameEn: 'Narsingdi', nameBn: 'নরসিংদী', portalName: 'Narsingdi', zone: 'east', aliases: ['নরসিংদী', 'narsingdi'], isMajorHub: true },
  { id: 'mawa', code: 'MWA', nameEn: 'Mawa', nameBn: 'মাওয়া', portalName: 'Mawa', zone: 'west', aliases: ['মাওয়া', 'mawa'] },

  // North Bengal / West Zone Mainline
  { id: 'tangail', code: 'TGL', nameEn: 'Tangail', nameBn: 'টাঙ্গাইল', portalName: 'Tangail', zone: 'west', aliases: ['টাঙ্গাইল', 'tangail'], isMajorHub: true },
  { id: 'ibrahimabad', code: 'IBD', nameEn: 'Ibrahimabad (Jamuna Bridge E)', nameBn: 'ইব্রাহীমাবাদ (যমুনা সেতু পূর্ব)', portalName: 'Ibrahimabad', zone: 'west', aliases: ['bbsetu e', 'bbsetu', 'jamuna', 'বঙ্গবন্ধু সেতু', 'ইব্রাহীমাবাদ'], isMajorHub: true },
  { id: 'sh_m_mansur_ali', code: 'SMMA', nameEn: 'Sadanandapur', nameBn: 'সদানন্দপুর', portalName: 'Sadanandapur', zone: 'west', aliases: ['sh m mansur ali', 'sirajganj', 'সিরাজগঞ্জ', 'মনসুর আলী', 'শহীদ এম মনসুর আলী'] },
  { id: 'ullapara', code: 'ULP', nameEn: 'Ullapara', nameBn: 'উল্লাপাড়া', portalName: 'Ullapara', zone: 'west', aliases: ['উল্লাপাড়া', 'ullapara'], isMajorHub: true },
  { id: 'chatmohar', code: 'CMO', nameEn: 'Chatmohar', nameBn: 'চাটমোহর', portalName: 'Chatmohar', zone: 'west', aliases: ['চাটমোহর'] },
  { id: 'ishwardi', code: 'IRD', nameEn: 'Ishwardi', nameBn: 'ঈশ্বরদী জংশন', portalName: 'Ishwardi', zone: 'west', aliases: ['ঈশ্বরদী জংশন', 'ishwardi'], isMajorHub: true },
  { id: 'ishwardi_bypass', code: 'ISD', nameEn: 'Ishwardi Bypass', nameBn: 'ঈশ্বরদী বাইপাস', portalName: 'Ishwardi Bypass', zone: 'west', aliases: ['ishurdi', 'ঈশ্বরদী'], isMajorHub: true },
  { id: 'abdulpur', code: 'ABD', nameEn: 'Abdulpur', nameBn: 'আব্দুলপুর', portalName: 'Abdulpur', zone: 'west', aliases: ['আব্দুলপুর'] },
  { id: 'natore', code: 'NTR', nameEn: 'Natore', nameBn: 'নাটোর', portalName: 'Natore', zone: 'west', aliases: ['নাটোর', 'natore'], isMajorHub: true },
  { id: 'rajshahi', code: 'RAJ', nameEn: 'Rajshahi', nameBn: 'রাজশাহী', portalName: 'Rajshahi', zone: 'west', aliases: ['রাজশাহী', 'rajshahi'], isMajorHub: true },
  { id: 'chapainawabganj', code: 'CNG', nameEn: 'Chapainawabganj', nameBn: 'চাঁপাইনবাবগঞ্জ', portalName: 'Chapainawabganj', zone: 'west', aliases: ['চাঁপাইনবাবগঞ্জ', 'chapai'] },
  { id: 'santahar', code: 'STU', nameEn: 'Santahar', nameBn: 'সান্তাহার', portalName: 'Santahar', zone: 'west', aliases: ['সান্তাহার', 'naogaon', 'নওগাঁ', 'santahar'], isMajorHub: true },
  { id: 'akkelpur', code: 'AKP', nameEn: 'Akkelpur', nameBn: 'আক্কেলপুর', portalName: 'Akkelpur', zone: 'west', aliases: ['আক্কেলপুর'] },
  { id: 'joypurhat', code: 'JYP', nameEn: 'Joypurhat', nameBn: 'জয়পুরহাট', portalName: 'Joypurhat', zone: 'west', aliases: ['জয়পুরহাট'], isMajorHub: true },
  { id: 'birampur', code: 'BMP', nameEn: 'Birampur', nameBn: 'বিরামপুর', portalName: 'Birampur', zone: 'west', aliases: ['বিরামপুর'] },
  { id: 'fulbari', code: 'FLB', nameEn: 'Fulbari', nameBn: 'ফুলবাড়ী', portalName: 'Fulbari', zone: 'west', aliases: ['ফুলবাড়ী'] },
  { id: 'parbatipur', code: 'PBT', nameEn: 'Parbatipur', nameBn: 'পার্বতীপুর', portalName: 'Parbatipur', zone: 'west', aliases: ['পার্বতীপুর'], isMajorHub: true },
  { id: 'saidpur', code: 'SDP', nameEn: 'Saidpur', nameBn: 'সৈয়দপুর', portalName: 'Saidpur', zone: 'west', aliases: ['সৈয়দপুর', 'saidpur'], isMajorHub: true },
  { id: 'nilphamari', code: 'NPH', nameEn: 'Nilphamari', nameBn: 'নীলফামারী', portalName: 'Nilphamari', zone: 'west', aliases: ['নীলফামারী'] },
  { id: 'domar', code: 'DMR', nameEn: 'Domar', nameBn: 'ডোমার', portalName: 'Domar', zone: 'west', aliases: ['ডোমার'] },
  { id: 'chilahati', code: 'CHT', nameEn: 'Chilahati', nameBn: 'চিলাহাটি', portalName: 'Chilahati', zone: 'west', aliases: ['চিলাহাটি'] },
  { id: 'dinajpur', code: 'DJP', nameEn: 'Dinajpur', nameBn: 'দিনাজপুর', portalName: 'Dinajpur', zone: 'west', aliases: ['দিনাজপুর'], isMajorHub: true },
  { id: 'pirganj', code: 'PRG', nameEn: 'Pirganj', nameBn: 'পীরগঞ্জ', portalName: 'Pirganj', zone: 'west', aliases: ['পীরগঞ্জ'] },
  { id: 'thakurgaon_road', code: 'TGR', nameEn: 'Thakurgaon Road', nameBn: 'ঠাকুরগাঁও রোড', portalName: 'Thakurgaon_Road', zone: 'west', aliases: ['ঠাকুরগাঁও', 'thakurgaon'], isMajorHub: true },
  { id: 'panchagarh', code: 'PCG', nameEn: 'B M Sirajul Islam (Panchagarh)', nameBn: 'পঞ্চগড়', portalName: 'Panchagarh', zone: 'west', aliases: ['পঞ্চগড়', 'panchagarh'], isMajorHub: true },
  { id: 'bogura', code: 'BGR', nameEn: 'Bogura', nameBn: 'বগুড়া', portalName: 'Bogura', zone: 'west', aliases: ['বগুড়া', 'bogra'], isMajorHub: true },
  { id: 'bonarpara', code: 'BNP', nameEn: 'Bonarpara', nameBn: 'বোনারপাড়া', portalName: 'Bonar_Para', zone: 'west', aliases: ['বোনারপাড়া'] },
  { id: 'gaibandha', code: 'GBD', nameEn: 'Gaibandha', nameBn: 'গাইবান্ধা', portalName: 'Gaibandha', zone: 'west', aliases: ['গাইবান্ধা'], isMajorHub: true },
  { id: 'kaunia', code: 'KNA', nameEn: 'Kaunia', nameBn: 'কাউনিয়া', portalName: 'Kaunia', zone: 'west', aliases: ['কাউনিয়া'], isMajorHub: true },
  { id: 'rangpur', code: 'RGP', nameEn: 'Rangpur', nameBn: 'রংপুর', portalName: 'Rangpur', zone: 'west', aliases: ['রংপুর', 'rangpur'], isMajorHub: true },
  { id: 'kurigram', code: 'KRG', nameEn: 'Kurigram', nameBn: 'কুড়িগ্রাম', portalName: 'Kurigram', zone: 'west', aliases: ['কুড়িগ্রাম', 'kurigram'], isMajorHub: true },
  { id: 'lalmonirhat', code: 'LMH', nameEn: 'Lalmonirhat', nameBn: 'লালমনিরহাট', portalName: 'Lalmonirhat', zone: 'west', aliases: ['লালমনিরহাট'], isMajorHub: true },
  { id: 'patgram', code: 'PTG', nameEn: 'Patgram', nameBn: 'পাটগ্রাম', portalName: 'Patgram', zone: 'west', aliases: ['পাটগ্রাম'] },
  { id: 'burimari', code: 'BRM', nameEn: 'Burimari', nameBn: 'বুড়িমারী', portalName: 'Burimari', zone: 'west', aliases: ['বুড়িমারী', 'burimari'] },

  // South-West / Padma Bridge / Khulna / Benapole / Kushtia
  { id: 'bhanga', code: 'BHG', nameEn: 'Bhanga', nameBn: 'ভাঙ্গা', portalName: 'Bhanga', zone: 'west', aliases: [], isMajorHub: true },
  { id: 'faridpur', code: 'FDP', nameEn: 'Faridpur', nameBn: 'ফরিদপুর', portalName: 'Faridpur', zone: 'west', aliases: ['ফরিদপুর', 'faridpur'], isMajorHub: true },
  { id: 'rajbari', code: 'RJB', nameEn: 'Rajbari', nameBn: 'রাজবাড়ী', portalName: 'Rajbari', zone: 'west', aliases: ['রাজবাড়ী', 'rajbari'], isMajorHub: true },
  { id: 'pangsha', code: 'PGS', nameEn: 'Pangsha', nameBn: 'পাংশা', portalName: 'Pangsha', zone: 'west', aliases: ['পাংশা'] },
  { id: 'kushtia_court', code: 'KTC', nameEn: 'Kushtia Court', nameBn: 'কুষ্টিয়া কোর্ট', portalName: 'Kushtia_Court', zone: 'west', aliases: ['কুষ্টিয়া', 'kushtia'], isMajorHub: true },
  { id: 'poradaha', code: 'PRD', nameEn: 'Poradaha', nameBn: 'পোড়াদহ', portalName: 'Poradaha', zone: 'west', aliases: ['পোড়াদহ'], isMajorHub: true },
  { id: 'bheramara', code: 'BMR', nameEn: 'Bheramara', nameBn: 'ভেড়ামারা', portalName: 'Bheramara', zone: 'west', aliases: ['ভেড়ামারা'] },
  { id: 'alamdanga', code: 'ALD', nameEn: 'Alamdanga', nameBn: 'আলমডাঙ্গা', portalName: 'Alamdanga', zone: 'west', aliases: ['আলমডাঙ্গা'] },
  { id: 'kashiani', code: 'KSN', nameEn: 'Kashiani', nameBn: 'কাশিয়ানী', portalName: 'Kashiani', zone: 'west', aliases: ['কাশিয়ানী'] },
  { id: 'narail', code: 'NRL', nameEn: 'Narail', nameBn: 'নড়াইল', portalName: 'Narail', zone: 'west', aliases: ['নড়াইল'] },
  { id: 'chuadanga', code: 'CDG', nameEn: 'Chuadanga', nameBn: 'চুয়াডাঙ্গা', portalName: 'Chuadanga', zone: 'west', aliases: ['চুয়াডাঙ্গা'], isMajorHub: true },
  { id: 'darshana_halt', code: 'DRH', nameEn: 'Darshana Halt', nameBn: 'দর্শনা হল্ট', portalName: 'Darshana_Halt', zone: 'west', aliases: ['দর্শনা'] },
  { id: 'kotchandpur', code: 'KCP', nameEn: 'Kotchandpur', nameBn: 'কোটচাঁদপুর', portalName: 'Kotchandpur', zone: 'west', aliases: ['কোটচাঁদপুর'] },
  { id: 'jashore', code: 'JSR', nameEn: 'Jashore', nameBn: 'যশোর', portalName: 'Jashore', zone: 'west', aliases: ['যশোর', 'jessore'], isMajorHub: true },
  { id: 'benapole', code: 'BPL', nameEn: 'Benapole', nameBn: 'বেনাপোল', portalName: 'Benapole', zone: 'west', aliases: ['বেনাপোল', 'benapole'], isMajorHub: true },
  { id: 'noapara', code: 'NPR', nameEn: 'Noapara', nameBn: 'নওয়াপাড়া', portalName: 'Noapara', zone: 'west', aliases: ['নওয়াপাড়া'] },
  { id: 'khulna', code: 'KLN', nameEn: 'Khulna', nameBn: 'খুলনা', portalName: 'Khulna', zone: 'west', aliases: ['খুলনা', 'khulna'], isMajorHub: true },

  // Mymensingh / Jamalpur / Netrokona / Kishoreganj
  { id: 'sreepur', code: 'SRP', nameEn: 'Sreepur', nameBn: 'শ্রীপুর', portalName: 'Sreepur', zone: 'east', aliases: ['শ্রীপুর'] },
  { id: 'gafargaon', code: 'GFG', nameEn: 'Gafargaon', nameBn: 'গফরগাঁও', portalName: 'Gafargaon', zone: 'east', aliases: ['গফরগাঁও'], isMajorHub: true },
  { id: 'mymensingh', code: 'MYN', nameEn: 'Mymensingh', nameBn: 'ময়মনসিংহ', portalName: 'Mymensingh', zone: 'east', aliases: ['ময়মনসিংহ', 'mymensingh'], isMajorHub: true },
  { id: 'gouripur', code: 'GRP', nameEn: 'Gouripur', nameBn: 'গৌরীপুর', portalName: 'Gouripur_Myn', zone: 'east', aliases: ['গৌরীপুর'] },
  { id: 'netrokona', code: 'NTK', nameEn: 'Netrokona', nameBn: 'নেত্রকোনা', portalName: 'Netrakona', zone: 'east', aliases: ['নেত্রকোনা', 'netrokona'], isMajorHub: true },
  { id: 'mohanganj', code: 'MHG', nameEn: 'Mohanganj', nameBn: 'মোহনগঞ্জ', portalName: 'Mohanganj', zone: 'east', aliases: ['মোহনগঞ্জ', 'mohanganj'] },
  { id: 'jamalpur_town', code: 'JMP', nameEn: 'Jamalpur Town', nameBn: 'জামালপুর টাউন', portalName: 'Jamalpur_Town', zone: 'east', aliases: ['জামালপুর', 'jamalpur'], isMajorHub: true },
  { id: 'sarishabari', code: 'SRB', nameEn: 'Sarishabari', nameBn: 'সরিষাবাড়ী', portalName: 'Sarishabari', zone: 'east', aliases: ['সরিষাবাড়ী'] },
  { id: 'tarakandi', code: 'TKD', nameEn: 'Tarakandi', nameBn: 'তারাকান্দি', portalName: 'Tarakandi', zone: 'east', aliases: ['তারাকান্দি'] },
  { id: 'islampur_bazar', code: 'IMB', nameEn: 'Islampur Bazar', nameBn: 'ইসলামপুর বাজার', portalName: 'Islampur_Bazar', zone: 'east', aliases: ['ইসলামপুর'] },
  { id: 'dewanganj_bazar', code: 'DWG', nameEn: 'Dewanganj Bazar', nameBn: 'দেওয়ানগঞ্জ বাজার', portalName: 'Dewanganj_Bazar', zone: 'east', aliases: ['দেওয়ানগঞ্জ', 'dewanganj'] },
  { id: 'kishoreganj', code: 'KSG', nameEn: 'Kishoreganj', nameBn: 'কিশোরগঞ্জ', portalName: 'Kishorganj', zone: 'east', aliases: ['কিশোরগঞ্জ', 'kishoreganj'], isMajorHub: true },
  { id: 'bajitpur', code: 'BJP', nameEn: 'Bajitpur', nameBn: 'বাজিতপুর', portalName: 'Bajitpur', zone: 'east', aliases: ['বাজিতপুর'] },

  // East Zone: Chattogram / Cox's Bazar / Noakhali / Chandpur / Sylhet
  { id: 'bhairab_bazar', code: 'BHB', nameEn: 'Bhairab Bazar', nameBn: 'ভৈরব বাজার', portalName: 'Bhairab_Bazar', zone: 'east', aliases: ['ভৈরব', 'bhairab'], isMajorHub: true },
  { id: 'ashuganj', code: 'ASG', nameEn: 'Ashuganj', nameBn: 'আশুগঞ্জ', portalName: 'Ashuganj', zone: 'east', aliases: ['আশুগঞ্জ'] },
  { id: 'brahmanbaria', code: 'BBR', nameEn: 'Brahmanbaria', nameBn: 'ব্রাহ্মণবাড়িয়া', portalName: 'Brahmanbaria', zone: 'east', aliases: ['ব্রাহ্মণবাড়িয়া'], isMajorHub: true },
  { id: 'akhaura', code: 'AKA', nameEn: 'Akhaura', nameBn: 'আখাউড়া', portalName: 'Akhaura', zone: 'east', aliases: ['আখাউড়া'], isMajorHub: true },
  { id: 'cumilla', code: 'CML', nameEn: 'Cumilla', nameBn: 'কুমিল্লা', portalName: 'Cumilla', zone: 'east', aliases: ['কুমিল্লা', 'comilla'], isMajorHub: true },
  { id: 'laksam', code: 'LKS', nameEn: 'Laksam', nameBn: 'লাকসাম', portalName: 'Laksam', zone: 'east', aliases: ['লাকসাম', 'laksam'], isMajorHub: true },
  { id: 'chandpur', code: 'CDP', nameEn: 'Chandpur', nameBn: 'চাঁদপুর', portalName: 'Chandpur', zone: 'east', aliases: ['চাঁদপুর', 'chandpur'], isMajorHub: true },
  { id: 'chowmuhani', code: 'CMH', nameEn: 'Chowmuhani', nameBn: 'চৌমুহনী', portalName: 'Choumuhani', zone: 'east', aliases: ['চৌমুহনী'] },
  { id: 'maijdee_court', code: 'MJC', nameEn: 'Maijdee Court', nameBn: 'মাইজদী কোর্ট', portalName: 'Maijdi Court', zone: 'east', aliases: ['maijdee court', 'মাইজদী'] },
  { id: 'noakhali', code: 'NKL', nameEn: 'Noakhali', nameBn: 'নোয়াখালী', portalName: 'Noakhali', zone: 'east', aliases: ['নোয়াখালী', 'noakhali'], isMajorHub: true },
  { id: 'feni', code: 'FNI', nameEn: 'Feni', nameBn: 'ফেনী', portalName: 'Feni', zone: 'east', aliases: ['ফেনী', 'feni'], isMajorHub: true },
  { id: 'chattogram', code: 'CTG', nameEn: 'Chattogram', nameBn: 'চট্টগ্রাম', portalName: 'Chattogram', zone: 'east', aliases: ['চট্টগ্রাম', 'chittagong', 'ctg', 'চিটাগাং'], isMajorHub: true },
  { id: 'coxs_bazar', code: 'CXB', nameEn: "Cox's Bazar", nameBn: 'কক্সবাজার', portalName: "Cox's Bazar", zone: 'east', aliases: ['coxs bazar', 'কক্সবাজার', 'cox'], isMajorHub: true },
  { id: 'shaistaganj', code: 'STG', nameEn: 'Shaistaganj', nameBn: 'শায়েস্তাগঞ্জ', portalName: 'Shaistaganj', zone: 'east', aliases: ['শায়েস্তাগঞ্জ', 'habiganj', 'হবিগঞ্জ'] },
  { id: 'sreemangal', code: 'SML', nameEn: 'Sreemangal', nameBn: 'শ্রীমঙ্গল', portalName: 'Sreemangal', zone: 'east', aliases: ['শ্রীমঙ্গল'], isMajorHub: true },
  { id: 'kulaura', code: 'KLA', nameEn: 'Kulaura', nameBn: 'কুলাউড়া', portalName: 'Kulaura', zone: 'east', aliases: ['কুলাউড়া'] },
  { id: 'sylhet', code: 'SYL', nameEn: 'Sylhet', nameBn: 'সিলেট', portalName: 'Sylhet', zone: 'east', aliases: ['সিলেট', 'sylhet'], isMajorHub: true },
];

export const STATIONS: Station[] = [
  ...MAIN_STATIONS,
  ...MORE_STATIONS.trim()
    .split('\n')
    .map((line): Station => {
      const [id, portalName, nameEn, nameBn, zone, aliases] = line.split('|');
      return { id, code: '', nameEn, nameBn, portalName, zone: zone as RailwayZone, aliases: aliases ? aliases.split(',') : [] };
    }),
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

/** Approximate ৳ per km, for comparison only. */
const INDICATIVE_RATES: Record<SeatClassCode, number> = {
  AC_B: 3.9,
  AC_S: 2.7,
  SNIGDHA: 2.35,
  F_BERTH: 2.5,
  F_SEAT: 1.7,
  F_CHAIR: 1.7,
  S_CHAIR: 1.22,
  SHOVAN: 1.0,
  SHULOV: 0.72,
};

/**
 * Trips between the Dhaka side and the west cross a river bridge and cost more per km than the base rates.
 * S_CHAIR, SNIGDHA and AC_S come from the official Dhaka–Santahar fares (280 km in the timetable); the rest scale like S_CHAIR.
 */
const BRIDGE_FACTOR: Record<SeatClassCode, number> = {
  AC_B: 1.4,
  AC_S: 1087 / 280 / 2.7,
  SNIGDHA: 909 / 280 / 2.35,
  F_BERTH: 1.4,
  F_SEAT: 1.4,
  F_CHAIR: 1.4,
  S_CHAIR: 475 / 280 / 1.22,
  SHOVAN: 1.4,
  SHULOV: 1.4,
};
const DHAKA_SIDE = new Set(['dhaka', 'biman_bandar', 'joydebpur', 'tangail', 'ibrahimabad']);

/**
 * numbers | English | Bangla | zone | classes | rake | break stations to try first
 * The classes here only count for trains the portal sold no ticket for on the days it was read; see fares.ts.
 */
const TRAIN_INFO = `
705,706|Ekota Express|একতা এক্সপ্রেস|west|AC_B,AC_S,SNIGDHA,S_CHAIR|PT INKA (Indonesian Broad Gauge)|tangail,ullapara,natore,santahar,joypurhat,parbatipur
757,758|Drutojan Express|দ্রুতযান এক্সপ্রেস|west|AC_B,AC_S,SNIGDHA,S_CHAIR|PT INKA (Indonesian Broad Gauge)|tangail,ullapara,natore,santahar,parbatipur
793,794|Panchagarh Express|পঞ্চগড় এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|PT INKA Express Broad Gauge|natore,santahar,parbatipur,dinajpur
753,754|Silkcity Express|সিল্কসিটি এক্সপ্রেস|west|AC_S,SNIGDHA,S_CHAIR|LHB Red-Green Rake|tangail,ullapara,ishwardi_bypass
791,792|Bonolota Express|বনলতা এক্সপ্রেস|west|SNIGDHA,S_CHAIR|PT INKA Non-Stop Intercity|biman_bandar,rajshahi
769,770|Dhumketu Express|ধূমকেতু এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|LHB Broad Gauge|tangail,ullapara,ishwardi_bypass
759,760|Padma Express|পদ্মা এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|LHB Broad Gauge|tangail,ullapara,ishwardi_bypass
771,772|Rangpur Express|রংপুর এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|PT INKA Broad Gauge|ibrahimabad,natore,santahar,bogura,gaibandha
797,798|Kurigram Express|কুড়িগ্রাম এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|PT INKA Broad Gauge|natore,santahar,parbatipur,rangpur,kaunia
809,810|Burimari Express|বুড়িমারী এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|PT INKA Broad Gauge|natore,santahar,bogura,gaibandha,lalmonirhat
765,766|Nilsagar Express|নীলসাগর এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|PT INKA Broad Gauge|tangail,natore,santahar,parbatipur,saidpur
805,806|Chilahati Express|চিলাহাটি এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|LHB Broad Gauge|natore,santahar,joypurhat,parbatipur,saidpur
751,752|Lalmoni Express|লালমনি এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|PT INKA Broad Gauge|tangail,ullapara,natore,santahar,bogura
731,732|Barendra Express|বরেন্দ্র এক্সপ্রেস|west|SNIGDHA,S_CHAIR|West Regional Broad Gauge|natore,santahar,joypurhat,parbatipur,saidpur
726,725|Sundarban Express|সুন্দরবন এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|Padma Bridge Broad Gauge|bhanga,faridpur,rajbari,kushtia_court,chuadanga,jashore
826,825|Jahanabad Express|জাহানাবাদ এক্সপ্রেস|west|SNIGDHA,S_CHAIR|Padma Bridge Fast Broad Gauge|bhanga_junction,kashiani,narail
796,795|Benapole Express|বেনাপোল এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|Padma Bridge PT INKA|bhanga,faridpur,rajbari,kushtia_court,jashore
764,763|Chitra Express|চিত্রা এক্সপ্রেস|west|AC_B,SNIGDHA,S_CHAIR|Jamuna Bridge Broad Gauge|tangail,ullapara,ishwardi,bheramara,chuadanga,jashore
756,755|Madhumati Express|মধুমতি এক্সপ্রেস|west|SNIGDHA,S_CHAIR|Padma-Rajshahi Broad Gauge|bhanga,faridpur,rajbari,kushtia_court,ishwardi
715,716|Kopotaksha Express|কপোতাক্ষ এক্সপ্রেস|west|SNIGDHA,S_CHAIR|Khulna-Rajshahi Broad Gauge|jashore,chuadanga,poradaha,bheramara,ishwardi
707,708|Teesta Express|তিস্তা এক্সপ্রেস|east|AC_S,SNIGDHA,S_CHAIR|PT INKA Meter Gauge|joydebpur,gafargaon,mymensingh,jamalpur_town
743,744|Brahmaputra Express|ব্রহ্মপুত্র এক্সপ্রেস|east|SNIGDHA,S_CHAIR|Meter Gauge Intercity|joydebpur,gafargaon,mymensingh,jamalpur_town
735,736|Agnibina Express|অগ্নিবীণা এক্সপ্রেস|east|SNIGDHA,S_CHAIR|Meter Gauge Intercity|gafargaon,mymensingh,jamalpur_town,sarishabari
777,778|Haor Express|হাওর এক্সপ্রেস|east|AC_B,SNIGDHA,S_CHAIR|Meter Gauge Night Intercity|joydebpur,gafargaon,mymensingh,netrokona
781,782|Kishoreganj Express|কিশোরগঞ্জ এক্সপ্রেস|east|SNIGDHA,S_CHAIR|Meter Gauge Day Intercity|narsingdi,bhairab_bazar,bajitpur
702,701|Suborna Express|সুবর্ণ এক্সপ্রেস|east|SNIGDHA,S_CHAIR|Korean / CRRC Non-Stop Intercity|biman_bandar
788,787|Sonar Bangla Express|সোনার বাংলা এক্সপ্রেস|east|AC_S,SNIGDHA,S_CHAIR|PT INKA Non-Stop Intercity|biman_bandar
742,741|Turna Express|তূর্ণা এক্সপ্রেস|east|AC_B,AC_S,SNIGDHA,S_CHAIR|PT INKA Meter Gauge|bhairab_bazar,brahmanbaria,akhaura,cumilla,laksam,feni
704|Mohanagar Provati|মহানগর প্রভাতী|east|AC_S,SNIGDHA,S_CHAIR|Korean Meter Gauge|bhairab_bazar,brahmanbaria,akhaura,cumilla,laksam,feni
814|Cox's Bazar Express|কক্সবাজার এক্সপ্রেস|east|AC_B,SNIGDHA,S_CHAIR|Korean Modern Intercity|biman_bandar,chattogram
816|Parjatak Express|পর্যটক এক্সপ্রেস|east|AC_S,SNIGDHA,S_CHAIR|Korean Modern Day Intercity|biman_bandar,chattogram
712,711|Upakul Express|উপকূল এক্সপ্রেস|east|SNIGDHA,S_CHAIR|Noakhali Meter Gauge Intercity|narsingdi,bhairab_bazar,brahmanbaria,akhaura,cumilla,laksam
729,730|Meghna Express|মেঘনা এক্সপ্রেস|east|SNIGDHA,S_CHAIR|Chattogram-Chandpur Meter Gauge|feni,laksam
709,710|Parabat Express|পারাবত এক্সপ্রেস|east|AC_B,AC_S,SNIGDHA,S_CHAIR|PT INKA Meter Gauge|bhairab_bazar,brahmanbaria,akhaura,shaistaganj,sreemangal
773,774|Kalni Express|কালনী এক্সপ্রেস|east|SNIGDHA,S_CHAIR|Meter Gauge Express|bhairab_bazar,akhaura,sreemangal,kulaura
739,740|Upaban Express|উপবন এক্সপ্রেস|east|AC_B,SNIGDHA,S_CHAIR|Meter Gauge Night Intercity|narsingdi,bhairab_bazar,shaistaganj,sreemangal,kulaura
719,720|Paharika Express|পাহাড়িকা এক্সপ্রেস|east|AC_S,SNIGDHA,S_CHAIR|Chattogram-Sylhet Day Intercity|feni,laksam,cumilla,akhaura,shaistaganj,sreemangal
723,724|Udayan Express|উদয়ন এক্সপ্রেস|east|AC_B,SNIGDHA,S_CHAIR|Chattogram-Sylhet Night Intercity|feni,laksam,cumilla,akhaura,shaistaganj,sreemangal
703|Mohanagar Godhuli|মহানগর গোধূলি|east|AC_S,SNIGDHA,S_CHAIR|Korean Meter Gauge|bhairab_bazar,brahmanbaria,akhaura,cumilla,laksam,feni
813|Cox's Bazar Express|কক্সবাজার এক্সপ্রেস|east|AC_S,SNIGDHA,S_CHAIR|Korean Modern Intercity|biman_bandar,chattogram
815|Parjatak Express|পর্যটক এক্সপ্রেস|east|AC_B,SNIGDHA,S_CHAIR|Korean Modern Day Intercity|biman_bandar,chattogram
41,42|Kanchan Commuter|কাঞ্চন কমিউটার|west|SHOVAN||
57,58,77,78|Rajshahi Commuter|রাজশাহী কমিউটার|west|F_SEAT,S_CHAIR,SHOVAN||
61,62|Lalmoni Commuter|লালমনি কমিউটার|west|SHOVAN||
65,66|Burimari Commuter|বুড়িমারী কমিউটার|west|SHOVAN||
110|Chapainawabganj Shuttle|চাঁপাইনবাবগঞ্জ শাটল|west|SHOVAN||
125,126|Punarbhaba Commuter|পুনর্ভবা কমিউটার|west|SHOVAN||
127,128|Mallika Commuter|মল্লিকা কমিউটার|west|SHOVAN||
101,102,105,106|Rajbari Commuter|রাজবাড়ী কমিউটার|west|SHOVAN||
103,104|Bhatiapara Commuter|ভাটিয়াপাড়া কমিউটার|west|SHOVAN||
137,138,139,140,141|Goalanda Commuter|গোয়ালন্দ কমিউটার|west|SHOVAN||
135,136|Ovijatri Commuter|অভিযাত্রী কমিউটার|west|SHOVAN||
713,714|Korotoa Express|করতোয়া এক্সপ্রেস|west|S_CHAIR,SNIGDHA||
717,718|Jayentika Express|জয়ন্তিকা এক্সপ্রেস|east|AC_S,SNIGDHA,S_CHAIR||
721,722|Mohanagar Express|মহানগর এক্সপ্রেস|east|AC_B,SNIGDHA,S_CHAIR||
727,728|Rupsha Express|রূপসা এক্সপ্রেস|west|AC_S,SNIGDHA,F_SEAT,S_CHAIR||
733,734|Titumir Express|তিতুমীর এক্সপ্রেস|west|AC_B,AC_S,S_CHAIR||
737,738|Egarosindhur Provati|এগারসিন্ধুর প্রভাতী|east|SNIGDHA,F_SEAT,S_CHAIR,SHOVAN||
745,746|Jamuna Express|যমুনা এক্সপ্রেস|east|S_CHAIR,SNIGDHA||
747,748|Simanta Express|সীমান্ত এক্সপ্রেস|west|AC_B,AC_S,SNIGDHA,S_CHAIR||
749,750|Egarosindhur Godhuli|এগারসিন্ধুর গোধূলি|east|S_CHAIR,SNIGDHA||
761,762|Sagardari Express|সাগরদাঁড়ি এক্সপ্রেস|west|AC_S,S_CHAIR||
767,768|Dolonchapa Express|দোলনচাঁপা এক্সপ্রেস|west|S_CHAIR,SNIGDHA||
775,776|Sirajganj Express|সিরাজগঞ্জ এক্সপ্রেস|west|F_SEAT,S_CHAIR,SHOVAN||
779,780|Dhalarchar Express|ঢালারচর এক্সপ্রেস|west|S_CHAIR,SNIGDHA||
783,784|Tungipara Express|টুঙ্গীপাড়া এক্সপ্রেস|west|S_CHAIR,SNIGDHA||
785,786|Bijoy Express|বিজয় এক্সপ্রেস|east|S_CHAIR,SNIGDHA||
789,790|Mohanganj Express|মোহনগঞ্জ এক্সপ্রেস|east|S_CHAIR,SNIGDHA||
799,800|Jamalpur Express|জামালপুর এক্সপ্রেস|east|S_CHAIR,SNIGDHA||
801,802|Chattala Express|চট্টলা এক্সপ্রেস|east|F_SEAT,S_CHAIR,SHOVAN||
803,804|Banglabandha Express|বাংলাবান্ধা এক্সপ্রেস|west|S_CHAIR,SNIGDHA||
807|Pabna Godhuli Express|পাবনা গোধূলি এক্সপ্রেস|west|S_CHAIR,SNIGDHA||
827,828|Ruposhi Bangla Express|রূপসী বাংলা এক্সপ্রেস|west|S_CHAIR,SNIGDHA||
808|Pabna Provati Express|পাবনা প্রভাতী এক্সপ্রেস|west|S_CHAIR,SNIGDHA||
821,824|Shaikat Express|সৈকত এক্সপ্রেস|east|S_CHAIR,SNIGDHA||
822,823|Probal Express|প্রবাল এক্সপ্রেস|east|S_CHAIR,SNIGDHA||`;

const rows = (table: string): string[][] =>
  table
    .trim()
    .split('\n')
    .map((line) => line.split('|'));
const list = (cell: string): string[] => (cell ? cell.split(',') : []);
const clock = (hhmm: string): string | null => (hhmm === '-' ? null : `${hhmm.slice(0, 2)}:${hhmm.slice(2)}`);

/** Stops written as "station arrival departure km". The day goes up each time the clock goes past midnight. */
function readStops(cell: string): TrainStop[] {
  let day = 0;
  let last = '';
  const laterThan = (time: string) => {
    if (time === '-') return;
    if (time < last) day += 1;
    last = time;
  };
  return list(cell).map((entry, i) => {
    const [stationId, arrival, departure, km] = entry.split(' ');
    laterThan(arrival);
    const dayOffset = day;
    laterThan(departure);
    return { seq: i + 1, stationId, arrival: clock(arrival), departure: clock(departure), dayOffset, distanceKm: Number(km) };
  });
}

/** Train number to route to class to fare, as read from the portal. */
const FARES_BY_TRAIN = new Map<string, Record<string, Partial<Record<SeatClassCode, number>>>>();
for (const [route, numbers, fareCell] of rows(PORTAL_FARES)) {
  const fares = Object.fromEntries(list(fareCell).map((f) => [f.split(' ')[0], Number(f.split(' ')[1])]));
  for (const number of list(numbers)) FARES_BY_TRAIN.set(number, { ...FARES_BY_TRAIN.get(number), [route]: fares });
}

/** Every class the portal sold on this train, in the usual order; undefined when it sold none. */
function classesOnPortal(number: string): SeatClassCode[] | undefined {
  const sold = Object.values(FARES_BY_TRAIN.get(number) ?? {}).flatMap(Object.keys);
  return sold.length ? (Object.keys(SEAT_CLASS_LABELS) as SeatClassCode[]).filter((c) => sold.includes(c)) : undefined;
}

const INFO_OF = new Map(rows(TRAIN_INFO).flatMap((info) => list(info[0]).map((number) => [number, info] as const)));

function makeTrain(number: string, info: string[], offDay: number | null, stops: TrainStop[]): TrainDefinition {
  const [, nameEn, nameBn, zoneCell, classCell, rake, hubs] = info;
  const zone = zoneCell as RailwayZone;
  const classes = classesOnPortal(number) ?? (list(classCell) as SeatClassCode[]);
  const between = stops.slice(1, -1).map((s) => s.stationId);
  const commuter = Number(number) < 700;
  const standard = zone === 'west' ? STANDARD_WEST_RAKE : STANDARD_EAST_RAKE;
  return {
    number,
    nameEn,
    nameBn,
    zone,
    offDay,
    classes,
    rakeType: rake || (commuter ? 'Commuter' : 'Intercity'),
    priorityHubIds: hubs ? list(hubs).filter((id) => between.includes(id)) : between.filter((id) => STATION_BY_ID[id].isMajorHub).slice(0, 6),
    stops,
    // The order of a commuter train's coaches is not known, so none is shown
    coaches: commuter ? [] : standard.filter((c) => !(c.classCode in SEAT_CLASS_LABELS) || classes.includes(c.classCode as SeatClassCode)),
    indicativeBasePerKm: INDICATIVE_RATES,
  };
}

/** Commuter trains after the intercity ones. */
const inOrder = (trains: TrainDefinition[]): TrainDefinition[] => [
  ...trains.filter((t) => t.coaches.length),
  ...trains.filter((t) => !t.coaches.length),
];

const BUILT_IN: ReadonlyMap<string, TrainDefinition> = new Map(
  rows(TIMETABLE).map(([number, offDay, stopsCell]) => {
    const info = INFO_OF.get(number);
    if (!info) throw new Error(`No details for train ${number}`);
    return [number, makeTrain(number, info, offDay === '-' ? null : Number(offDay), readStops(stopsCell))];
  }),
);

/** Every train that runs. applyTimetable changes this list and TRAIN_BY_NUMBER in place. */
export const TRAINS: TrainDefinition[] = inOrder([...BUILT_IN.values()]);

export const TRAIN_BY_NUMBER: Record<string, TrainDefinition> = Object.fromEntries(
  TRAINS.map((t) => [t.number, t]),
);

/** All names of a station, so a search in either language finds it whatever the page is shown in. */
export function namesOfStation(id: string): string {
  const s = STATION_BY_ID[id];
  return [s.nameEn, s.nameBn, s.portalName, ...s.aliases].join(' ');
}

const stopNames = new WeakMap<TrainDefinition, string>();
/** The names of every station a train stops at. */
export function namesOfStops(trainNumber: string): string {
  const train = TRAIN_BY_NUMBER[trainNumber];
  if (!train) return '';
  let names = stopNames.get(train);
  if (names === undefined) stopNames.set(train, (names = train.stops.map((s) => namesOfStation(s.stationId)).join(' ')));
  return names;
}

const toOption = (s: Station) => ({ value: s.id, label: s.nameEn, search: `${namesOfStation(s.id)} ${s.code}`, station: s });
const STATION_LIST = STATIONS.map(toOption);

/** Stations for a typed name in Bangla or English, best match first. */
export const searchStations = (query: string): Station[] => searchOptions(STATION_LIST, query).map((o) => o.station);

const ID_BY_PORTAL_NAME = new Map(STATIONS.map((s) => [s.portalName, s.id]));

/** The id of a portal station. A station the app does not know yet is added under its portal name. */
function stationIdFor(portalName: string, zone: RailwayZone): string {
  const known = ID_BY_PORTAL_NAME.get(portalName);
  if (known) return known;
  const name = portalName.replace(/_/g, ' ');
  const station: Station = { id: `new_${portalName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, code: '', nameEn: name, nameBn: name, portalName, zone, aliases: [] };
  STATIONS.push(station);
  STATION_BY_ID[station.id] = station;
  STATION_LIST.push(toOption(station));
  ID_BY_PORTAL_NAME.set(portalName, station.id);
  return station.id;
}

/** A train's distance between two of its stops; 0 when it does not make that trip. */
function kmOn(train: TrainDefinition | undefined, from: string, to: string): number {
  const a = train?.stops.find((s) => s.stationId === from);
  const b = train?.stops.find((s) => s.stationId === to);
  return a && b ? Math.abs(b.distanceKm - a.distanceKm) : 0;
}

/** Used only between two stations no train of the built-in timetable connects. */
const USUAL_KM_PER_MIN = 0.8;

function trainFromPortal(number: string, portal: PortalTrain): TrainDefinition {
  const builtIn = BUILT_IN.get(number);
  const ids = portal.stops.map(([name]) => ID_BY_PORTAL_NAME.get(name));
  const zone = builtIn?.zone ?? STATION_BY_ID[ids.find((id) => id && id !== 'dhaka' && id !== 'biman_bandar') ?? 'dhaka'].zone;
  const info = INFO_OF.get(number) ?? [number, portal.name, portal.name, zone, Number(number) < 700 ? 'SHOVAN' : 'S_CHAIR', '', ''];
  let km = 0;
  const cell = portal.stops.map(([name, arrival, departure], i) => {
    const id = stationIdFor(name, zone);
    if (i > 0) {
      const from = stationIdFor(portal.stops[i - 1][0], zone);
      const guess = () => Math.round(minutesUntil(portal.stops[i - 1][2]!, arrival!) * USUAL_KM_PER_MIN);
      const other = () => [...BUILT_IN.values()].reduce((found, t) => found || kmOn(t, from, id), 0);
      km += kmOn(builtIn, from, id) || other() || Math.max(1, guess());
    }
    return `${id} ${arrival?.replace(':', '') ?? '-'} ${departure?.replace(':', '') ?? '-'} ${km}`;
  });
  return makeTrain(number, info, portal.offDay, readStops(cell.join(',')));
}

/** True when the built-in timetable already has these days, stops and times. */
export function isBuiltIn(number: string, portal: PortalTrain): boolean {
  const train = BUILT_IN.get(number);
  return (
    train !== undefined &&
    train.offDay === portal.offDay &&
    train.stops.length === portal.stops.length &&
    train.stops.every((s, i) => {
      const [name, arrival, departure] = portal.stops[i];
      return STATION_BY_ID[s.stationId].portalName === name && s.arrival === arrival && s.departure === departure;
    })
  );
}

/**
 * Puts what the daily check found over the built-in timetable; what an earlier call put there is dropped first.
 * A train that no longer runs leaves the lists but keeps its details, so saved tickets for it still open.
 */
export function applyTimetable(updates: TrainUpdate[]): void {
  const running = new Map(BUILT_IN);
  for (const number of Object.keys(TRAIN_BY_NUMBER)) if (!BUILT_IN.has(number)) delete TRAIN_BY_NUMBER[number];
  Object.assign(TRAIN_BY_NUMBER, Object.fromEntries(BUILT_IN));
  for (const update of updates) {
    if ('gone' in update) {
      running.delete(update.number);
      continue;
    }
    const train = trainFromPortal(update.number, update);
    running.set(update.number, train);
    TRAIN_BY_NUMBER[update.number] = train;
  }
  TRAINS.splice(0, TRAINS.length, ...inOrder([...running.values()]));
}

export function findTrainsBetween(fromStationId: string, toStationId: string): TrainDefinition[] {
  return TRAINS.filter((train) => {
    const fromIdx = train.stops.findIndex((s) => s.stationId === fromStationId);
    const toIdx = train.stops.findIndex((s) => s.stationId === toStationId);
    return fromIdx !== -1 && toIdx !== -1 && fromIdx < toIdx;
  });
}

/** Portal fares that are the same on every train of a route. A fare that is neither here nor in fares.ts is an estimate and is shown with "~". */
const OFFICIAL_FARES: Record<string, Partial<Record<SeatClassCode, number>>> = {
  'dhaka>santahar': { S_CHAIR: 475, SNIGDHA: 909, AC_S: 1087 },
};

export function quoteFare(
  train: TrainDefinition,
  fromStationId: string,
  toStationId: string,
  classCode: SeatClassCode,
): { amount: number; official: boolean } | null {
  const route = `${fromStationId}>${toStationId}`;
  const official = FARES_BY_TRAIN.get(train.number)?.[route]?.[classCode] ?? OFFICIAL_FARES[route]?.[classCode];
  if (official) return { amount: official, official: true };
  const from = train.stops.find((s) => s.stationId === fromStationId);
  const to = train.stops.find((s) => s.stationId === toStationId);
  if (!from || !to || to.seq <= from.seq) return null;
  return { amount: estimateIndicativeFare(train, from.seq, to.seq, classCode), official: false };
}

export function formatFare(fare: { amount: number; official: boolean } | null): string {
  return fare ? `${fare.official ? '' : '~'}৳${fare.amount}` : '–';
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
  const crossesBridge = train.zone === 'west' && DHAKA_SIDE.has(from.stationId) !== DHAKA_SIDE.has(to.stationId);
  const rate = (train.indicativeBasePerKm[classCode] ?? 1.2) * (crossesBridge ? BRIDGE_FACTOR[classCode] : 1);
  return Math.max(45, Math.round((dist * rate) / 5) * 5);
}
