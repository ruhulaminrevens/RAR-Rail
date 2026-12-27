import { describe, expect, it } from 'vitest';
import { TRAIN_BY_NUMBER } from '../shared/br-data';
import { getStationBoardEntries, locateCoachOnPlatform } from '../shared/station-board';

describe('Station Board (±1h) and Coach Position Guide', () => {
  it('returns Dhaka trains within ±60 minutes of 23:00 including Turna & Coxs Bazar', () => {
    // 23:00 = 1380 minutes from midnight; Wednesday (dow=3)
    const entries = getStationBoardEntries('dhaka', 23 * 60, 3, 60);
    const numbers = entries.map((e) => e.trainNumber);
    expect(numbers).toContain('742'); // Turna 23:15
    expect(numbers).toContain('814'); // Cox's Bazar 23:00
    expect(numbers).toContain('759'); // Padma 22:45
  });

  it('locates coach CHA near the middle of a standard West Zone rake', () => {
    const ekota = TRAIN_BY_NUMBER['705'];
    const pos = locateCoachOnPlatform(ekota, 'CHA');
    expect(pos).not.toBeNull();
    expect(pos?.platformZoneEn).toBe('Middle Platform');
    expect(pos?.positionFromEngine).toBe(6);
  });
});
