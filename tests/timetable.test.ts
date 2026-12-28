import { describe, expect, it } from 'vitest';
import { findTrainsBetween, namesOfStation, namesOfStops, quoteFare, STATION_BY_ID, STATIONS, TRAIN_BY_NUMBER, TRAINS } from '../shared/br-data';
import { extractStationsInOrder, extractTrainFromQuery } from '../shared/nl-query';
import { searchOptions } from '../shared/search';

// The same names the app's lists search in
const stationList = STATIONS.map((s) => ({ value: s.id, label: `${s.nameBn} · ${s.nameEn}`, search: namesOfStation(s.id) }));
const trainList = TRAINS.map((t) => ({
  value: t.number,
  label: `${t.number} · ${t.nameBn}`,
  search: `${t.nameEn} ${t.nameBn}`,
  also: namesOfStops(t.number),
}));

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

describe('Timetable', () => {
  it('has every portal train, each stop later and farther than the one before', () => {
    expect(TRAINS.length).toBeGreaterThanOrEqual(148);
    for (const train of TRAINS) {
      let last = -1;
      let km = -1;
      for (const stop of train.stops) {
        const arrive = stop.arrival === null ? null : stop.dayOffset * 1440 + minutes(stop.arrival);
        const where = `${train.number} ${stop.stationId}`;
        expect(STATION_BY_ID[stop.stationId], where).toBeDefined();
        if (arrive !== null) {
          expect(arrive, where).toBeGreaterThan(last);
          expect(arrive - last < 480 || last === -1, where).toBe(true);
        }
        expect(stop.distanceKm, where).toBeGreaterThan(km);
        km = stop.distanceKm;
        last = arrive ?? minutes(stop.departure!);
      }
      expect(train.stops[0].arrival).toBeNull();
      expect(train.stops.at(-1)!.departure).toBeNull();
      expect(train.priorityHubIds.every((id) => train.stops.some((s) => s.stationId === id))).toBe(true);
    }
  });

  it('has one id and one portal name per station', () => {
    expect(new Set(STATIONS.map((s) => s.id)).size).toBe(STATIONS.length);
    expect(new Set(STATIONS.map((s) => s.portalName)).size).toBe(STATIONS.length);
    expect(STATIONS.length).toBeGreaterThan(250);
  });

  it('gives the portal times: Ekota reaches Santahar at 4:00 PM', () => {
    expect(TRAIN_BY_NUMBER['705'].stops.find((s) => s.stationId === 'santahar')).toMatchObject({ arrival: '16:00', departure: '16:05' });
    expect(findTrainsBetween('dhaka', 'jamtail').map((t) => t.number)).toContain('753');
  });
});

describe('Portal classes and fares', () => {
  it('gives each train the classes and fares the portal sells on it', () => {
    expect(TRAIN_BY_NUMBER['749'].classes).toEqual(['F_SEAT', 'F_CHAIR', 'S_CHAIR', 'SHOVAN']);
    expect(TRAIN_BY_NUMBER['777'].classes).not.toContain('SNIGDHA');
    // The same route costs more on a non-stop train
    expect(quoteFare(TRAIN_BY_NUMBER['722'], 'dhaka', 'coxs_bazar', 'S_CHAIR')).toEqual({ amount: 685, official: true });
    expect(quoteFare(TRAIN_BY_NUMBER['816'], 'dhaka', 'coxs_bazar', 'S_CHAIR')).toEqual({ amount: 754, official: true });
  });

  it('has the Rajbari, Bhatiapara and Goalanda commuters', () => {
    expect(findTrainsBetween('kushtia', 'goalanda_ghat').map((t) => t.number)).toEqual(['139']);
    expect(findTrainsBetween('kalukhali', 'bhatiapara_ghat').map((t) => t.number)).toEqual(['103']);
    expect(findTrainsBetween('rajbari', 'bhanga').map((t) => t.number)).toEqual(expect.arrayContaining(['101', '105']));
  });
});

describe('Station and train search', () => {
  const first = (query: string) => searchOptions(stationList, query)[0]?.value;
  it.each([
    ['Jamtoil', 'jamtail'],
    ['jamtail', 'jamtail'],
    ['জামতৈল', 'jamtail'],
    ['জামতই', 'jamtail'],
    ['santahar', 'santahar'],
    ['shantahar', 'santahar'],
    ['সান্তা', 'santahar'],
    ['chittagong', 'chattogram'],
    ['চট্টগ্রাম', 'chattogram'],
    ['bogra', 'bogura'],
    ['jessore', 'jashore'],
    ['srimongol', 'sreemangal'],
    ['কমলাপুর', 'dhaka'],
    ['কক্সবাজার', 'coxs_bazar'],
    ['kasba', 'quasba'],
    ['হিলি', 'hili'],
    ['পাবনা', 'pabna'],
    ['tongi', 'tongi'],
    ['গোয়ালন্দ ঘাট', 'goalanda_ghat'],
    ['kushtia', 'kushtia'],
    ['vatiapara', 'bhatiapara_ghat'],
  ])('finds %s', (query, id) => expect(first(query)).toBe(id));

  it('finds every station by its own English and Bangla name', () => {
    const lost = STATIONS.filter((s) =>
      [s.nameEn, s.nameBn].some((name) => !searchOptions(stationList, name).slice(0, 3).some((o) => o.value === s.id)),
    ).map((s) => s.id);
    expect(lost).toEqual([]);
  });

  it('finds a train by number, name in both languages, or a station it stops at', () => {
    const numbers = (query: string) => searchOptions(trainList, query).map((o) => o.value);
    expect(numbers('705')[0]).toBe('705');
    expect(numbers('৭০৫')[0]).toBe('705');
    expect(numbers('ekota').slice(0, 2).sort()).toEqual(['705', '706']);
    expect(numbers('একতা').slice(0, 2).sort()).toEqual(['705', '706']);
    expect(numbers('silk city')[0]).toMatch(/75[34]/);
    expect(numbers('জামতৈল')).toContain('753');
  });
});

describe('Names inside a sentence', () => {
  const ids = (text: string) => extractStationsInOrder(text).map((s) => s.id);
  it('reads whole names only', () => {
    expect(ids('dhaka to chilahati')).toEqual(['dhaka', 'chilahati']);
    expect(ids('Dhaka to Ishwardi Bypass')).toEqual(['dhaka', 'ishwardi_bypass']);
    expect(ids('ঢাকার থেকে জামতৈল')).toEqual(['dhaka', 'jamtail']);
    expect(ids('Padma Express Dhaka to Rajshahi')).toEqual(['dhaka', 'rajshahi']);
  });
  it('tells a station from a train of the same name', () => {
    expect(extractTrainFromQuery('ঢাকা থেকে জামালপুর ট্রেন')).toBeNull();
    expect(extractTrainFromQuery('জামালপুর এক্সপ্রেস কখন ছাড়ে')?.number).toBe('799');
  });
});
