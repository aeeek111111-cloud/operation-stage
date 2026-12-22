import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { clearLive, readLive, saveLive } from '../src/training/liveStore.ts';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k),
};
const T = 1_800_000_000_000;
const run = () => ({
  sport: 'run', t0: T - 600000, active: 0, runFrom: T - 600000 as number | null, dist: 2100.4, top: 4.2, distSteps: 1900, lastMove: T, vmax: 12,
  last: { lat: 51.5, lng: 7.4, t: T, acc: 6 }, trk: [[51.5, 7.4, 0, 0], [51.51, 7.41, 2100, 600000]], m: { n: 1888, avg: 9.8, armed: true, last: 0, on: true },
});
beforeEach(() => mem.clear());

test('kurze Lücke zählt als weitergelaufen', () => {
  assert.equal(saveLive('u', run(), T), true);
  const r = readLive('u', T + 60000)!;
  assert.equal(r.state.active, 660000);
  assert.equal(r.state.dist, 2100.4);
  assert.equal(r.state.last?.lat, 51.5);
  assert.equal(r.state.m.n, 1888);
});
test('lange Lücke zählt als Pause und überbrückt keine Strecke', () => {
  saveLive('u', run(), T);
  const r = readLive('u', T + 40 * 60000)!;
  assert.equal(r.state.active, 600000);
  assert.equal(r.state.last, null);
});
test('pausiertes Training läuft nicht heimlich weiter', () => {
  saveLive('u', { ...run(), active: 300000, runFrom: null }, T);
  assert.equal(readLive('u', T + 60000)!.state.active, 300000);
});
test('nach 12 Stunden, unter 30 Sekunden oder nach dem Aufräumen ist nichts mehr da', () => {
  saveLive('u', run(), T);
  assert.equal(readLive('u', T + 13 * 3600000), null);
  saveLive('u', { ...run(), runFrom: T - 5000 }, T);
  assert.equal(readLive('u', T), null);
  saveLive('u', run(), T); clearLive('u');
  assert.equal(readLive('u', T), null);
});
test('kaputter Speicher stört nicht', () => {
  mem.set('cadence.v2.live.u', '{kaputt');
  assert.equal(readLive('u', T), null);
});
