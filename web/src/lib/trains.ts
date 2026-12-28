import { useSyncExternalStore } from 'react';
import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';

/** What a searchable list is about. Trains can be marked as favourites; both remember the last choices. */
export type PickKind = 'train' | 'station';
type ListName = 'favourites' | PickKind;

const KEYS: Record<ListName, string> = {
  favourites: 'rar-rail-favourite-trains',
  train: 'rar-rail-recent-trains',
  station: 'rar-rail-recent-stations',
};
const RECENT_KEPT = 5;

const listeners = new Set<() => void>();
const cache = new Map<ListName, string[]>();

function read(name: ListName): string[] {
  let list = cache.get(name);
  if (!list) {
    const known = name === 'station' ? STATION_BY_ID : TRAIN_BY_NUMBER;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEYS[name]) ?? '[]');
      list = Array.isArray(saved) ? saved.filter((v): v is string => typeof v === 'string' && v in known) : [];
    } catch {
      list = [];
    }
    cache.set(name, list);
  }
  return list;
}

function write(name: ListName, list: string[]): void {
  cache.set(name, list);
  try {
    localStorage.setItem(KEYS[name], JSON.stringify(list));
  } catch {
    // ignore storage quota failure
  }
  listeners.forEach((tell) => tell());
}

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

export const useFavourites = (): string[] => useSyncExternalStore(subscribe, () => read('favourites'));
export const useRecent = (kind: PickKind): string[] => useSyncExternalStore(subscribe, () => read(kind));

export function toggleFavourite(trainNumber: string): void {
  const list = read('favourites');
  write('favourites', list.includes(trainNumber) ? list.filter((n) => n !== trainNumber) : [...list, trainNumber]);
}

export function remember(kind: PickKind, value: string): void {
  write(kind, [value, ...read(kind).filter((v) => v !== value)].slice(0, RECENT_KEPT));
}

/** Signing out leaves nothing of the last member on a shared device. */
export function clearTrainLists(): void {
  (Object.keys(KEYS) as ListName[]).forEach((name) => write(name, []));
}
