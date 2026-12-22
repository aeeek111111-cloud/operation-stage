import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bewerte, pruefeKI, telemetrie } from '../src/lib/workoutCoach.js';
import { feedback } from '../src/lib/coachTexte.js';
import { kalorien, metFuer } from '../src/lib/kalorien.js';
import { aktivMs, ausExtra, bewegung, extra, friere, gpsPunkt, messwerte, neueEinheit, pauseMs, pausiere, weiter } from '../src/lib/trackingEngine.js';

const T = 1_800_000_000_000; const TAG = 864e5; const M = 1 / 111195;
type Tele = { rpe?: number; splits?: number[]; pause?: number; saetze?: number; bew?: number; gps?: boolean };
const akt = (sport: string, min: number, km: number, tele: Tele = {}, vor = 0) => ({ id: `a${vor}`, sport, start: T - vor * TAG, min, km, source: 'gps', tele: { aktiv: min * 60, pause: 0, gps: km > 0, ...tele } });
const note = (sport: string, min: number, km: number, tele: Tele = {}, acts: unknown[] = []) => bewerte(telemetrie(akt(sport, min, km, tele), acts));
const frueher = (sport: string, min: number, km: number) => [1, 3, 5, 7, 9, 11].map((v) => akt(sport, min, km, { rpe: 6 }, v));

test('fast nichts gemacht: unter 2', () => {
  for (const n of [note('strength', 0.5, 0), note('run', 4, 0.6, { rpe: 10 }), note('strength', 30, 0, { bew: 0 })]) assert.ok(n.score < 2 && n.score >= 1, String(n.score));
});
test('Alibi: kurz, viel Pause oder kaum Anstrengung', () => {
  for (const n of [note('strength', 9, 0, { rpe: 6 }), note('tennis', 45, 0, { rpe: 8, pause: 2800 }), note('walk', 60, 5, { rpe: 2 })]) assert.ok(n.score >= 2 && n.score < 4, String(n.score));
});
test('Durchschnitt nie über 7,0', () => {
  for (const sport of ['run', 'strength', 'bike', 'tennis', 'hybrid', 'yoga', 'swim']) for (const min of [30, 45, 60, 90, 120]) for (const rpe of [4, 5, 6, 7]) for (const saetze of [0, 20]) {
    const n = note(sport, min, 0, { rpe, saetze }, frueher(sport, min, 0)); assert.ok(n.score <= 7, `${sport} ${min} ${rpe}: ${n.score}`);
  }
  const n = note('run', 45, 8, { rpe: 6, splits: [338, 339, 340, 337, 341, 336, 338, 339] }, frueher('run', 45, 8)); assert.ok(n.score >= 6 && n.score <= 7, String(n.score));
});
test('30 Minuten mit vernünftiger Anstrengung sind solide', () => { const n = note('strength', 30, 0, { rpe: 6 }); assert.ok(n.score >= 6 && n.score <= 7, String(n.score)); });
test('Einbruch wird benannt, Negative Split belohnt', () => {
  const e = note('run', 44, 8, { rpe: 8, splits: [300, 302, 305, 325, 345, 350, 355, 360] }); assert.ok(e.score < 6); assert.match(e.saetze[1]!, /Ab Kilometer 4/);
  const g = note('run', 50, 10, { rpe: 9, splits: [305, 304, 303, 302, 301, 300, 298, 297, 296, 290] }); assert.ok(g.score >= 8.5 && g.score < 9.5, String(g.score));
});
test('über 9,4 nur mit Rekord', () => {
  const sp = [282, 281, 280, 279, 277, 276, 275, 274, 272, 265];
  assert.ok(note('run', 46, 10, { rpe: 10, splits: sp }).score <= 9.4); assert.ok(note('run', 46, 10, { rpe: 10, splits: sp }, frueher('run', 54, 10)).score >= 9.5);
});
test('Autofahrt ist kein Lauf', () => { assert.ok(note('run', 10, 8, { rpe: 9, splits: [75, 75, 75, 75, 75, 75, 75, 75] }).score < 4); });
test('jede Antwort: höchstens drei Sätze, gültige Note, kein undefined', () => {
  for (const sport of ['run', 'bike', 'strength', 'climb', 'martial', 'row', 'hike', 'fremd']) for (const min of [0.1, 7, 18, 28, 50, 200]) for (const rpe of [undefined, 1, 5, 10]) for (const km of [0, 0.25, 6]) {
    const n = note(sport, min, km, { rpe, pause: 100, saetze: 3, bew: 0.5 }, frueher(sport, 40, km));
    assert.ok(n.score >= 1 && n.score <= 10 && n.saetze.length >= 2 && n.saetze.length <= 3 && !/undefined|NaN|null/.test(n.saetze.join(' ')), JSON.stringify(n));
  }
});
test('KI darf die Grenzen nicht verlassen', () => {
  const r = note('strength', 45, 0, { rpe: 6 }); const s = ['Ein Urteil.', 'Ein Grund.', 'Ein Fokus.'];
  assert.equal(pruefeKI({ score: 8, wort: 'Top', saetze: s }, r)!.score, 7); assert.equal(pruefeKI({ score: 10, wort: 'Top', saetze: s }, r), null);
  assert.equal(pruefeKI({ score: 6.5, wort: 'Solide', saetze: s }, r)!.von, 'ki'); assert.equal(pruefeKI({ score: 'x', saetze: s }, r), null); assert.equal(pruefeKI(null, r), null);
});

test('Kalorien: ACSM und MET', () => {
  // 10 km in 50 min, 70 kg: (0,2 · 10000 + 3,5 · 50) ml/kg · 70 kg · 5 kcal/l = 761
  assert.equal(kalorien({ sport: 'run', km: 10, sek: 3000, kg: 70 }).kcal, 761);
  assert.ok(kalorien({ sport: 'run', km: 10, sek: 3000, kg: 70, auf: 200 }).kcal > 800);
  assert.equal(kalorien({ sport: 'strength', sek: 3600, rpe: 9, kg: 80 }).kcal, 480); assert.ok(metFuer('strength', 5) < metFuer('strength', 9));
  assert.equal(kalorien({ sport: 'strength', sek: 3600, rpe: 5 }).standard, true); assert.equal(kalorien({ sport: 'run', sek: 0 }).kcal, 0);
});

const punkt = (t: number, m: number, acc = 6, speed: number | null = null) => ({ timestamp: t, coords: { latitude: 51.5 + m * M, longitude: 7.4, accuracy: acc, speed, altitude: null, altitudeAccuracy: null } });
test('Lauf mit Ampel: Strecke, Splits und Auto-Pause', () => {
  const s = neueEinheit('run', T, 0, T); let m = 0; let t = T;
  for (let i = 0; i < 900; i += 1) { t += 1000; if (i < 400 || i >= 460) m += 3; gpsPunkt(s, punkt(t, m), null, t); }
  const w = messwerte(s, t); assert.ok(Math.abs(s.dist - 2520) < 25, String(s.dist)); assert.ok(Math.abs(w.pause - 60) <= 6, String(w.pause)); assert.ok(Math.abs(w.aktiv + w.pause - 900) <= 1);
  assert.equal(w.splits.length, 2); for (const x of w.splits) assert.ok(Math.abs(x - 333) <= 6, String(x));
});
test('ungenaue Punkte und Sprünge zählen nicht', () => {
  const s = neueEinheit('run', T, 0, T); let t = T;
  for (let i = 1; i <= 60; i += 1) { t += 1000; const r = gpsPunkt(s, i % 10 === 0 ? punkt(t, i * 3 + 400) : i % 7 === 0 ? punkt(t, i * 3 + 90, 40) : punkt(t, i * 3), null, t); if (i % 10 === 0) assert.equal(r, 'sprung'); else if (i % 7 === 0) assert.equal(r, 'schwach'); }
  assert.ok(Math.abs(s.dist - 177) < 12, String(s.dist));
});
test('Handpause, Einfrieren und Sicherung', () => {
  const s = neueEinheit('strength', T, 0, T); pausiere(s, T + 60000); weiter(s, T + 90000); s.saetze = 4; assert.equal(aktivMs(s, T + 120000), 90000); assert.equal(pauseMs(s, T + 120000), 30000);
  friere(s, T + 120000); assert.equal(aktivMs(s, T + 999000), 90000); assert.equal(pauseMs(s, T + 999000), 30000);
  weiter(s, T + 999000); assert.equal(pauseMs(s, T + 999000), 30000); assert.equal(s.autoAus, false);
  const x = ausExtra(JSON.parse(JSON.stringify(extra(s, T + 999000)))) as { pausiert: number; saetze: number }; assert.equal(x.pausiert, 30000); assert.equal(x.saetze, 4); assert.deepEqual(ausExtra('kaputt'), {});
});
test('Handy liegt still oder bewegt sich', () => {
  const lauf = (f: (i: number) => number) => { const s = neueEinheit('strength', T, 0, T); for (let i = 0; i < 6000; i += 1) bewegung(s, { accelerationIncludingGravity: { x: 0, y: 0, z: 9.81 + f(i) } }, T + i * 20); return messwerte(s, T + 120000).bew; };
  assert.equal(lauf((i) => Math.sin(i) * 0.05), 0); assert.ok(lauf((i) => Math.sin(i / 3) * 3)! > 0.9);
});
test('Coach spricht drei Sprachen, alte Texte lassen sich umschalten', () => {
  const t = telemetrie(akt('run', 44, 8, { rpe: 8, splits: [300, 302, 305, 325, 345, 350, 355, 360] }), []); const en = bewerte(t, 'en'); const fr = bewerte(t, 'fr');
  assert.match(en.saetze[1]!, /You faded from km 4, the second half was \d+% slower/); assert.match(fr.saetze[1]!, /Tu as craqué au km 4/); assert.equal(en.score, bewerte(t).score); assert.equal(en.wort, 'Just moving');
  const act = { von: 'regel', wort: 'x', coach: 'y', tele: { c: bewerte(t).c } }; assert.equal(feedback(act, 'fr').coach, fr.saetze.join(' ')); assert.equal(feedback({ von: 'ki', wort: 'Top', coach: 'Text' }, 'fr').coach, 'Text');
});
