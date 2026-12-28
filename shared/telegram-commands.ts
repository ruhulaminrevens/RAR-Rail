import { formatClock } from './clock';
import {
  addDaysToIsoDate,
  buildOfficialPortalUrl,
  calculateBookingWindow,
  getDhakaTodayIso,
} from './booking-window';
import { searchStations, STATION_BY_ID, TRAIN_BY_NUMBER } from './br-data';
import { getStationBoardEntries, locateCoachOnPlatform } from './station-board';

export interface TelegramReplyPayload {
  text: string;
  replyMarkup?: Record<string, unknown>;
}

/**
 * Pure command interpreter for RAR Rail Telegram Bot (/start, /id, /drop, /coach, /board, /help).
 * Train commands need an approved member; /start, /help and /id stay open so a new member can link.
 * Never stores credentials or scrapes eticket.railway.gov.bd.
 */
export function buildTelegramCommandReply(
  rawText: string,
  chatId: string,
  appOrigin = 'https://rail.freebangla.com',
  now: Date = new Date(),
  isApprovedMember = false,
): TelegramReplyPayload {
  const trimmed = rawText.trim();
  const [cmdRaw, ...args] = trimmed.split(/\s+/);
  const cmd = (cmdRaw ?? '').toLowerCase().split('@')[0];

  if (cmd === '/start' || cmd === '/help') {
    return {
      text:
        `🚆 <b>RAR Rail — বাংলাদেশ রেলওয়ে ফ্যামিলি হাব</b>\n\n` +
        `আপনার Telegram Chat ID: <code>${chatId}</code>\n` +
        `<i>(অ্যাপের Settings → Telegram Chat ID-তে এটি সেভ করলে 24/7 টিকিট ড্রপ অ্যালার্ট পাবেন।)</i>\n\n` +
        `<b>ব্যবহারযোগ্য কমান্ড:</b>\n` +
        `• <code>/drop 705 2027-01-10</code> — 7-দিনের টিকিট খোলার সময় ও 1-ট্যাপ লিংক\n` +
        `• <code>/coach 705 CHA</code> — আপনার বগি প্ল্যাটফর্মের কোথায় থামবে\n` +
        `• <code>/board dhaka</code> — স্টেশন বোর্ড (আসন্ন ট্রেন)\n` +
        `• <code>/id</code> — আপনার Chat ID দেখুন\n\n` +
        `অনুমোদিত সদস্যরা সাধারণ ভাষায় প্রশ্ন লিখলেই <b>RAR AI</b> উত্তর দেবে। যেমন: শুক্রবার ঢাকা থেকে সান্তাহার কোন ট্রেন ভালো?`,
      replyMarkup: {
        inline_keyboard: [[{ text: '🚆 Open RAR Rail Mini App', web_app: { url: appOrigin } }]],
      },
    };
  }

  if (cmd === '/id') {
    return {
      text: `🪪 আপনার Telegram Chat ID: <code>${chatId}</code>\nএটি <b>RAR Rail → Settings</b>-এ বসিয়ে সেভ করুন।`,
    };
  }

  if ((['/drop', '/coach', '/board'].includes(cmd) || !cmd.startsWith('/')) && !isApprovedMember) {
    return {
      text:
        `🔒 এই সার্ভিস শুধু অনুমোদিত সদস্যদের জন্য।\n` +
        `অ্যাপে রেজিস্ট্রেশন করুন। অ্যাডমিন অনুমোদন করলে <b>Settings</b>-এ এই Chat ID সেভ করুন: <code>${chatId}</code>`,
    };
  }

  if (cmd === '/drop') {
    const trainNo = args[0]?.replace(/[^0-9]/g, '');
    const train = trainNo ? TRAIN_BY_NUMBER[trainNo] : undefined;
    if (!train) {
      return {
        text: `⚠️ সঠিক ট্রেন নম্বর দিন। উদাহরণ: <code>/drop 705 2027-01-10</code>`,
      };
    }
    const dateIso =
      args[1] && /^\d{4}-\d{2}-\d{2}$/.test(args[1])
        ? args[1]
        : addDaysToIsoDate(getDhakaTodayIso(now), 7);
    const win = calculateBookingWindow(dateIso, train.zone, now);
    const fromSt = STATION_BY_ID[train.stops[0].stationId];
    const toSt = STATION_BY_ID[train.stops[train.stops.length - 1].stationId];
    const portalUrl =
      fromSt && toSt ? buildOfficialPortalUrl(fromSt, toSt, dateIso, train.classes[0] ?? 'SNIGDHA') : undefined;

    return {
      text:
        `🎯 <b>${train.nameBn} (${train.number}) — Ticket Drop Info</b>\n` +
        `📍 ${fromSt?.nameBn} → ${toSt?.nameBn}\n` +
        `📅 যাত্রা: <b>${dateIso}</b>\n` +
        `📜 নিয়ম: ${win.ruleLabelBn}\n` +
        `⏰ টিকিট খুলবে: <b>${win.opensAtDhakaLabel}</b>\n` +
        `অবস্থা: ${win.isOpenNow ? '🟢 এখন খোলা আছে!' : '⏳ অপেক্ষমাণ'}`,
      replyMarkup: portalUrl
        ? {
            inline_keyboard: [
              [{ text: '🎫 1-Tap Official e-Ticket', url: portalUrl }],
              [{ text: '🚆 Open RAR Rail', web_app: { url: appOrigin } }],
            ],
          }
        : undefined,
    };
  }

  if (cmd === '/coach') {
    const trainNo = args[0]?.replace(/[^0-9]/g, '');
    const coachCode = (args[1] ?? 'CHA').toUpperCase();
    const train = trainNo ? TRAIN_BY_NUMBER[trainNo] : undefined;
    if (!train) {
      return {
        text: `⚠️ সঠিক ট্রেন নম্বর ও কোচ দিন। উদাহরণ: <code>/coach 705 CHA</code>`,
      };
    }
    const pos = locateCoachOnPlatform(train, coachCode);
    if (!pos) {
      const available = train.coaches
        .filter((c) => c.classCode !== 'ENGINE' && c.classCode !== 'POWER')
        .map((c) => c.code)
        .join(', ');
      return {
        text: `⚠️ <b>${train.nameBn}</b>-এ <code>${coachCode}</code> কোচ পাওয়া যায়নি।\nউপলব্ধ কোচ: <code>${available}</code>`,
      };
    }
    return {
      text:
        `🚃 <b>${train.nameBn} (${train.number}) — বগি পজিশন</b>\n` +
        `কোচ: <b>${pos.coach.code} (${pos.coach.labelBn})</b>\n` +
        `প্ল্যাটফর্ম অবস্থান: <b>${pos.platformZoneBn}</b>\n` +
        `ইঞ্জিন থেকে: <b>#${pos.positionFromEngine}</b> (মোট ${pos.totalCoaches} ইউনিট)\n` +
        `<i>নোট: প্ল্যাটফর্মে ইঞ্জিনের দিক মিলিয়ে দাঁড়াবেন।</i>`,
    };
  }

  if (cmd === '/board') {
    const query = args.join(' ').trim() || 'dhaka';
    const matched = searchStations(query);
    const station = matched[0];
    if (!station) {
      return {
        text: `⚠️ "${query}" নামে কোনো স্টেশন পাওয়া যায়নি। উদাহরণ: <code>/board dhaka</code> বা <code>/board santahar</code>`,
      };
    }

    const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    const mins = dhaka.getUTCHours() * 60 + dhaka.getUTCMinutes();
    const dow = dhaka.getUTCDay();
    const entries = getStationBoardEntries(station.id, mins, dow, 180).slice(0, 8);

    if (entries.length === 0) {
      return {
        text: `🚉 <b>${station.nameBn} (${station.nameEn}) স্টেশন বোর্ড (±3 ঘণ্টা)</b>\nএই সময়ে কোনো নির্ধারিত আন্তঃনগর ট্রেন নেই।`,
      };
    }

    const lines = entries.map((e) => {
      const time = formatClock(e.departure ?? e.arrival);
      const status = e.isOffDay
        ? '🔴 আজ বন্ধ'
        : e.deltaMinutes >= 0
          ? `🟢 +${e.deltaMinutes}m`
          : `⚪ ${e.deltaMinutes}m আগে`;
      return `• <b>${e.trainNameBn} (${e.trainNumber})</b> — <code>${time}</code> (${status})`;
    });

    return {
      text: `🚉 <b>${station.nameBn} (${station.nameEn}) স্টেশন বোর্ড (±3 ঘণ্টা)</b>\n\n${lines.join('\n')}`,
    };
  }

  return {
    text: `ℹ️ কমান্ড বুঝতে পারিনি। সব কমান্ড দেখতে <code>/help</code> লিখুন।`,
  };
}
