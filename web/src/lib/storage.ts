import type { GroupBookingPlan, LocalVaultTicket } from '../../../shared/types';

const VAULT_KEY = 'rar-rail-offline-ticket-vault-v1';
const LOCAL_GROUP_PLANS_KEY = 'rar-rail-local-group-plans-v1';
const LANG_KEY = 'rar-rail-lang';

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

export function clearPrivateClientCache(): void {
  try {
    localStorage.removeItem(LOCAL_GROUP_PLANS_KEY);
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
