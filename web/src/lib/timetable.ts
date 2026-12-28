import { applyTimetable } from '../../../shared/br-data';
import type { TimetableUpdates } from '../../../shared/portal-timetable';
import { api } from './api';

const KEY = 'rar-rail-timetable';

function readSaved(): TimetableUpdates | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as TimetableUpdates | null;
  } catch {
    return null;
  }
}

/** Before the first page is drawn, and also without internet: the times that were fetched last. */
export function applySavedTimetable(): void {
  const saved = readSaved();
  if (!saved?.updates?.length) return;
  try {
    applyTimetable(saved.updates);
  } catch {
    localStorage.removeItem(KEY);
    applyTimetable([]);
  }
}

/** Fetches the train times that changed since this version was built. True when they differ from the ones in use. */
export async function refreshTimetable(): Promise<boolean> {
  try {
    const saved = readSaved();
    const fresh = await api.getTimetable();
    const changed = JSON.stringify(fresh.updates) !== JSON.stringify(saved?.updates ?? []);
    if (changed) applyTimetable(fresh.updates);
    localStorage.setItem(KEY, JSON.stringify(fresh));
    return changed;
  } catch {
    return false;
  }
}

/** When the server last compared the trains with the official site. */
export const timetableCheckedAt = (): string | null => readSaved()?.checkedAt ?? null;
