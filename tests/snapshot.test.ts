import { describe, expect, it } from 'vitest';
import { TRAIN_BY_NUMBER } from '../shared/br-data';
import { planSplitJourney } from '../shared/planner';
import { makeSampleExtensionSnapshot, parseExtensionSnapshot } from '../shared/snapshot';

describe('RAR-Rail-Assist Sanitized Extension Snapshot Parser', () => {
  it('parses a valid sanitized snapshot and feeds SplitMatrix planner cleanly', () => {
    const raw = makeSampleExtensionSnapshot('705', '2027-01-10');
    const res = parseExtensionSnapshot(raw);

    expect(res.ok).toBe(true);
    expect(res.trainNumber).toBe('705');
    expect(res.importedCount).toBe(5);
    expect(res.observations.every((o) => o.source === 'extension' && o.state === 'KNOWN')).toBe(true);

    const plan = planSplitJourney({
      train: TRAIN_BY_NUMBER['705'],
      fromStationId: 'dhaka',
      toStationId: 'santahar',
      boardingDateIso: '2027-01-10',
      classCode: 'SNIGDHA',
      requiredSeats: 4,
      observations: res.observations,
    });
    expect(plan.status).toBe('SPLIT_AVAILABLE');
    expect(plan.bestCandidate?.sameCoachVerified).toBe(false);
  });

  it('marks expired extension snapshots as STALE instead of coercing to 0', () => {
    const expiredPayload = JSON.stringify({
      schemaVersion: 1,
      trainNumber: '705',
      boardingDate: '2027-01-10',
      classCode: 'SNIGDHA',
      observedAt: '2026-01-01T00:00:00.000Z',
      ttlMinutes: 10,
      pairs: [
        { fromStationId: 'dhaka', toStationId: 'santahar', count: 1 },
        { fromStationId: 'dhaka', toStationId: 'tangail', count: 6 },
        { fromStationId: 'tangail', toStationId: 'santahar', count: 4 },
      ],
    });
    const res = parseExtensionSnapshot(expiredPayload);
    expect(res.ok).toBe(true);

    const plan = planSplitJourney({
      train: TRAIN_BY_NUMBER['705'],
      fromStationId: 'dhaka',
      toStationId: 'santahar',
      boardingDateIso: '2027-01-10',
      classCode: 'SNIGDHA',
      requiredSeats: 4,
      observations: res.observations,
      nowMs: Date.parse('2027-01-03T01:00:00.000Z'),
    });
    expect(plan.status).toBe('INCOMPLETE_DATA');
  });

  it('hard-rejects any snapshot containing forbidden secret, auth, or PII fields', () => {
    const forbiddenPayloads = [
      { field: 'authToken', extra: { authToken: 'secret-jwt' } },
      { field: 'cookie', extra: { cookie: 'session=abc' } },
      { field: 'otp', extra: { meta: { otp: '123456' } } },
      { field: 'pnr', extra: { pairs: [{ fromStationId: 'dhaka', toStationId: 'tangail', count: 4, pnr: 'BR123' }] } },
      { field: 'x-device-key', extra: { headers: { 'x-device-key': 'dev-key' } } },
    ];

    for (const { field, extra } of forbiddenPayloads) {
      const payload = JSON.stringify({
        schemaVersion: 1,
        trainNumber: '705',
        boardingDate: '2027-01-10',
        classCode: 'SNIGDHA',
        observedAt: new Date().toISOString(),
        pairs: [{ fromStationId: 'dhaka', toStationId: 'tangail', count: 4 }],
        ...extra,
      });
      const res = parseExtensionSnapshot(payload);
      expect(res.ok, `Expected rejection for field ${field}`).toBe(false);
      expect(res.error).toContain('SECURITY_REJECTED_FIELD');
    }
  });
});
