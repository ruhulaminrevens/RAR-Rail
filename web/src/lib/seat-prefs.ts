/** Every choice of the two browser extensions. Kept on this device only. */
export interface SeatPrefs {
  /** Empty means: choose by departure time slot. */
  train: string;
  slot: string;
  backup1: string;
  backup2: string;
  minSeats: 'exact' | '3' | '2';
  comfort: 'strict' | 'balanced' | 'flexible';
  pair: 'prefer' | 'together' | 'separate';
  sameRows: boolean;
  flexSeats: boolean;
  coach: string;
  coachFirst: string;
  coachSkip: string;
  scanCoaches: boolean;
  xtr: boolean;
  releaseDate: string;
  releaseTime: string;
  retry: boolean;
  retryEvery: '2' | '3' | '5' | '10';
  /** Minutes; "0" means until Stop is pressed. */
  retryLimit: '10' | '30' | '60' | '0';
  sound: boolean;
  agreeDisclaimer: boolean;
}

export const DEFAULT_SEAT_PREFS: SeatPrefs = {
  train: '',
  slot: '6am–12pm',
  backup1: '',
  backup2: '',
  minSeats: 'exact',
  comfort: 'balanced',
  pair: 'prefer',
  sameRows: false,
  flexSeats: false,
  coach: 'auto',
  coachFirst: '',
  coachSkip: '',
  scanCoaches: false,
  xtr: false,
  releaseDate: '',
  releaseTime: '08:00',
  retry: true,
  retryEvery: '3',
  retryLimit: '30',
  sound: true,
  agreeDisclaimer: false,
};

const KEY = 'rar-rail-seat-prefs-v1';

export function loadSeatPrefs(): SeatPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    const merged: Record<string, unknown> = { ...DEFAULT_SEAT_PREFS };
    for (const [key, value] of Object.entries(DEFAULT_SEAT_PREFS)) {
      if (typeof saved?.[key] === typeof value) merged[key] = saved[key];
    }
    return merged as unknown as SeatPrefs;
  } catch {
    return DEFAULT_SEAT_PREFS;
  }
}

export function saveSeatPrefs(prefs: SeatPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // the choices still work for this visit
  }
}

export interface SeatSpot {
  row: number;
  column: number;
}

/** Example seats for the picture: 2 + 3 seats per column, the aisle after the second row. */
export function sampleSeats(count: number, pair: SeatPrefs['pair']): SeatSpot[] {
  if (count === 1) return [{ row: 0, column: 5 }];
  if (count === 2 && pair === 'separate') {
    return [
      { row: 0, column: 5 },
      { row: 1, column: 8 },
    ];
  }
  if (count === 3) return [2, 3, 4].map((row) => ({ row, column: 5 }));
  const first = [
    { row: 0, column: 5 },
    { row: 1, column: 5 },
  ];
  return count === 2 ? first : [...first, { row: 0, column: 6 }, { row: 1, column: 6 }];
}

export const seatNumber = ({ row, column }: SeatSpot): number => column * 5 + row + 1;
