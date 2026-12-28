import { TRAIN_BY_NUMBER } from './br-data';
import type { SeatClassCode, SeatObservation } from './types';

export interface ExtensionSnapshotPair {
  fromStationId: string;
  toStationId: string;
  count: number;
}

export interface ExtensionSnapshotPayload {
  schemaVersion: 1;
  trainNumber: string;
  boardingDate: string;
  classCode: SeatClassCode;
  observedAt: string;
  ttlMinutes?: number;
  pairs: ExtensionSnapshotPair[];
}

export interface SnapshotImportResult {
  ok: boolean;
  error?: string;
  trainNumber?: string;
  boardingDate?: string;
  classCode?: SeatClassCode;
  observations: SeatObservation[];
  importedCount: number;
}

const FORBIDDEN_SECRET_TOKENS = new Set([
  'token',
  'cookie',
  'cookies',
  'authorization',
  'bearer',
  'password',
  'passwd',
  'secret',
  'otp',
  'pnr',
  'nid',
  'session',
]);

const FORBIDDEN_COMPOSITE_KEYS = ['x-device-key', 'x-device-id', 'x_device_key', 'x_device_id'];

function isForbiddenKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (FORBIDDEN_COMPOSITE_KEYS.some((bad) => lower.includes(bad))) {
    return true;
  }
  const segments = key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return segments.some((seg) => FORBIDDEN_SECRET_TOKENS.has(seg));
}

function containsForbiddenKeys(obj: unknown): string | null {
  if (!obj || typeof obj !== 'object') return null;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const hit = containsForbiddenKeys(item);
      if (hit) return hit;
    }
    return null;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (isForbiddenKey(k)) return k;
    const nested = containsForbiddenKeys(v);
    if (nested) return nested;
  }
  return null;
}

/**
 * Parses and validates a sanitized seat snapshot copied from desktop RAR-Rail-Assist.
 * Hard-rejects any payload containing credentials, tokens, cookies, OTP, or PNR fields.
 */
export function parseExtensionSnapshot(rawJson: string): SnapshotImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'INVALID_JSON', observations: [], importedCount: 0 };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'INVALID_PAYLOAD', observations: [], importedCount: 0 };
  }

  const secretHit = containsForbiddenKeys(parsed);
  if (secretHit) {
    return {
      ok: false,
      error: `SECURITY_REJECTED_FIELD:${secretHit}`,
      observations: [],
      importedCount: 0,
    };
  }

  const data = parsed as Partial<ExtensionSnapshotPayload>;
  if (data.schemaVersion !== 1 || !data.trainNumber || !data.boardingDate || !data.classCode || !Array.isArray(data.pairs)) {
    return { ok: false, error: 'MISSING_REQUIRED_FIELDS', observations: [], importedCount: 0 };
  }

  const train = TRAIN_BY_NUMBER[String(data.trainNumber)];
  if (!train) {
    return { ok: false, error: 'UNKNOWN_TRAIN', observations: [], importedCount: 0 };
  }

  const observedMs = Date.parse(data.observedAt ?? '');
  if (Number.isNaN(observedMs)) {
    return { ok: false, error: 'INVALID_OBSERVED_AT', observations: [], importedCount: 0 };
  }

  const ttlMin = Math.max(1, Math.min(60, Number(data.ttlMinutes ?? 15)));
  const validUntil = new Date(observedMs + ttlMin * 60 * 1000).toISOString();

  const observations: SeatObservation[] = [];
  for (const pair of data.pairs) {
    if (!pair || typeof pair.count !== 'number' || pair.count < 0 || !Number.isFinite(pair.count)) continue;
    const fStop = train.stops.find((s) => s.stationId === pair.fromStationId);
    const tStop = train.stops.find((s) => s.stationId === pair.toStationId);
    if (!fStop || !tStop || fStop.seq >= tStop.seq) continue;

    observations.push({
      fromSeq: fStop.seq,
      toSeq: tStop.seq,
      classCode: data.classCode,
      state: 'KNOWN',
      count: Math.floor(pair.count),
      observedAt: new Date(observedMs).toISOString(),
      validUntil,
      source: 'extension',
    });
  }

  return {
    ok: true,
    trainNumber: train.number,
    boardingDate: data.boardingDate,
    classCode: data.classCode,
    observations,
    importedCount: observations.length,
  };
}

export function makeSampleExtensionSnapshot(trainNumber = '705', boardingDate = '2027-01-10'): string {
  const sample: ExtensionSnapshotPayload = {
    schemaVersion: 1,
    trainNumber,
    boardingDate,
    classCode: 'SNIGDHA',
    observedAt: new Date().toISOString(),
    ttlMinutes: 15,
    pairs: [
      { fromStationId: 'dhaka', toStationId: 'santahar', count: 1 },
      { fromStationId: 'dhaka', toStationId: 'tangail', count: 6 },
      { fromStationId: 'tangail', toStationId: 'santahar', count: 4 },
      { fromStationId: 'dhaka', toStationId: 'ullapara', count: 3 },
      { fromStationId: 'ullapara', toStationId: 'santahar', count: 5 },
    ],
  };
  return JSON.stringify(sample, null, 2);
}
