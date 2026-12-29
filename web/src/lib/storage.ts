import { SEAT_COUNT_TTL_MS, type SeatCounts } from '../../../shared/extension-link';
import { BOOKING_RULES, type BookingRuleMode } from '../../../shared/booking-window';
import type { GroupBookingPlan, LocalVaultTicket, PublicUser } from '../../../shared/types';
import { clearTrainLists } from './trains';

const VAULT_KEY = 'rar-rail-offline-ticket-vault-v1';
const LOCAL_GROUP_PLANS_KEY = 'rar-rail-local-group-plans-v1';
const LAST_TRAIN_KEY = 'rar-rail-last-train';
const SEAT_COUNTS_KEY = 'rar-rail-seat-counts-v1';
const MY_SEAT_KEY = 'rar-rail-my-seat';
const LANG_KEY = 'rar-rail-lang';
const OPENING_RULE_KEY = 'rar-rail-opening-rule';
const APPROVED_DEVICE_KEY = 'rar-rail-approved-device-v1';

export function loadVaultTickets(): LocalVaultTicket[] {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVaultTickets(tickets: LocalVaultTicket[]): void {
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(tickets));
  } catch {
    // ignore storage quota failure
  }
}

export function loadLocalGroupPlans(): GroupBookingPlan[] {
  try {
    const raw = localStorage.getItem(LOCAL_GROUP_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalGroupPlans(plans: GroupBookingPlan[]): void {
  try {
    localStorage.setItem(LOCAL_GROUP_PLANS_KEY, JSON.stringify(plans));
  } catch {
    // ignore storage quota failure
  }
}

/**
 * Remembers whether the last account the server confirmed on this device was approved,
 * so approved members keep the planner without a network and nobody else gets it.
 */
export function rememberApproval(user: Pick<PublicUser, 'status'> | null): void {
  try {
    if (user?.status === 'approved') localStorage.setItem(APPROVED_DEVICE_KEY, '1');
    else localStorage.removeItem(APPROVED_DEVICE_KEY);
  } catch {
    // ignore
  }
}

export function canUseOfflinePlanner(): boolean {
  try {
    return localStorage.getItem(APPROVED_DEVICE_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearPrivateClientCache(): void {
  clearTrainLists();
  try {
    localStorage.removeItem(LOCAL_GROUP_PLANS_KEY);
    localStorage.removeItem(LAST_TRAIN_KEY);
    localStorage.removeItem(SEAT_COUNTS_KEY);
    localStorage.removeItem(APPROVED_DEVICE_KEY);
    localStorage.removeItem(MY_SEAT_KEY);
  } catch {
    // ignore
  }
}

/** Seat counts an extension sent in the last few minutes, newest first. Each search on the portal adds one. */
export function loadSeatCounts(): SeatCounts[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SEAT_COUNTS_KEY) ?? '[]');
    return Array.isArray(saved) ? (saved as SeatCounts[]).filter((c) => Date.now() - c.at < SEAT_COUNT_TTL_MS) : [];
  } catch {
    return [];
  }
}

export function addSeatCounts(counts: SeatCounts): void {
  const others = loadSeatCounts().filter((c) => c.fromId !== counts.fromId || c.toId !== counts.toId || c.date !== counts.date);
  try {
    localStorage.setItem(SEAT_COUNTS_KEY, JSON.stringify([counts, ...others].slice(0, 30)));
  } catch {
    // ignore storage quota failure
  }
}

/** The train looked at last, so a page can open on it instead of on a fixed one. */
export function loadLastTrain(): string {
  try {
    return localStorage.getItem(LAST_TRAIN_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLastTrain(trainNumber: string): void {
  try {
    localStorage.setItem(LAST_TRAIN_KEY, trainNumber);
  } catch {
    // ignore
  }
}

/** The seat written in the chat of one train. Only the last train is kept, on this device. */
export function loadMySeat(trainNumber: string): string {
  try {
    const [train, seat] = (localStorage.getItem(MY_SEAT_KEY) ?? '').split('|');
    return train === trainNumber ? (seat ?? '') : '';
  } catch {
    return '';
  }
}

export function saveMySeat(trainNumber: string, seat: string): void {
  try {
    localStorage.setItem(MY_SEAT_KEY, `${trainNumber}|${seat}`);
  } catch {
    // ignore
  }
}

export function loadLang(): 'bn' | 'en' {
  try {
    return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export function saveLang(lang: 'bn' | 'en'): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

/** How ticket opening days are worked out: by the calendar unless the person chose a rule in Settings. */
export function loadOpeningRule(): BookingRuleMode {
  try {
    const saved = localStorage.getItem(OPENING_RULE_KEY);
    return BOOKING_RULES.find((rule) => rule === saved) ?? 'auto_jan2027_7day';
  } catch {
    return 'auto_jan2027_7day';
  }
}

export function saveOpeningRule(rule: BookingRuleMode): void {
  try {
    localStorage.setItem(OPENING_RULE_KEY, rule);
  } catch {
    // ignore storage quota failure
  }
}
