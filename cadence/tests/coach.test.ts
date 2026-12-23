import { test } from 'node:test';
import assert from 'node:assert/strict';
import { benote, bewerte, coachFuer, coachWoche, noteVon, pruefeKI, telemetrie } from '../src/lib/workoutCoach.js';
import { stufe, urteil } from '../src/lib/coachTexte.js';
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
  const e = note('run', 44, 8, { rpe: 8, splits: [300, 302, 305, 325, 345, 350, 355, 360] }); assert.ok(e.score < 6); assert.match(e.summary, /Kilometer 4/); assert.match(e.cons[0]!, /Ab Kilometer 4 eingebrochen, die zweite Hälfte war \d+ % langsamer/); assert.match(e.next_focus[0]!, /ersten Kilometer in \d:\d\d/);
  const g = note('run', 50, 10, { rpe: 9, splits: [305, 304, 303, 302, 301, 300, 298, 297, 296, 290] }); assert.ok(g.score >= 8.5 && g.score < 9.5, String(g.score));
});
test('über 9,4 nur mit Rekord', () => {
  const sp = [282, 281, 280, 279, 277, 276, 275, 274, 272, 265];
  assert.ok(note('run', 46, 10, { rpe: 10, splits: sp }).score <= 9.4); assert.ok(note('run', 46, 10, { rpe: 10, splits: sp }, frueher('run', 54, 10)).score >= 9.5);
});
test('Autofahrt ist kein Lauf', () => { assert.ok(note('run', 10, 8, { rpe: 9, splits: [75, 75, 75, 75, 75, 75, 75, 75] }).score < 4); });
test('jede Antwort: Diagnose, 4 bis 5 Zeilen Rechnung, 2 bis 3 Kritikpunkte, 1 bis 2 Vorgaben, kein undefined', () => {
  for (const lang of ['de', 'en', 'fr']) for (const sport of ['run', 'bike', 'strength', 'climb', 'martial', 'row', 'hike', 'fremd']) for (const min of [0.1, 7, 18, 28, 50, 200]) for (const rpe of [undefined, 1, 5, 10]) for (const km of [0, 0.25, 6]) {
    const n = bewerte(telemetrie(akt(sport, min, km, { rpe, pause: 100, saetze: 3, bew: 0.5 }), frueher(sport, 40, km)), lang); const alles = [n.summary, ...n.pros, ...n.cons, ...n.next_focus, ...n.breakdown.flatMap((x) => [x.name, x.wert, x.text])]; const wo = `${lang} ${sport} ${min} ${rpe} ${km}`;
    assert.ok(n.score >= 1 && n.score <= 10, wo); assert.ok(!/undefined|NaN|null|\{\d/.test(alles.join(' ')) && alles.every((x) => x.length > 1), `${wo}: ${alles.join(' | ')}`);
    assert.ok(n.breakdown.length >= 4 && n.breakdown.length <= 6, `${wo}: ${n.breakdown.length} Zeilen`); assert.ok(n.cons.length >= 1 && n.cons.length <= 3 && n.next_focus.length >= 1 && n.next_focus.length <= 2 && n.pros.length <= 3, wo);
    assert.ok(Math.abs(n.breakdown.reduce((x, y) => x + y.pkt, 0) - n.score) < 0.051, `${wo}: Rechnung geht nicht auf`); if (n.score < 3) assert.ok(n.pros.length <= 1, wo); if (n.score < 6) assert.ok(n.cons.length >= 2, `${wo}: ${n.score} nur ${n.cons.length} Kritik`);
  }
});
test('Das Urteil folgt nur der Note, freundliche Zonen-Namen gibt es nicht', () => {
  const soll: [number, string][] = [[1, 'Nichts gemacht'], [1.9, 'Nichts gemacht'], [2, 'Alibi-Einheit'], [3.9, 'Alibi-Einheit'], [4, 'Ausbaufähig'], [5.9, 'Ausbaufähig'], [6, 'Solide'], [7.4, 'Solide'], [7.5, 'Stark'], [8.4, 'Stark'], [8.5, 'Sehr stark'], [9.4, 'Sehr stark'], [9.5, 'Ausnahmeleistung'], [10, 'Ausnahmeleistung']];
  soll.forEach(([n, w]) => assert.equal(urteil(n), w)); for (const l of ['en', 'fr']) assert.equal(new Set(soll.map(([n]) => urteil(n, l))).size, 7); assert.equal(stufe(4), stufe(5.9));
});
test('6 Sekunden sind kein Workout: 1,0 und kein Lob', () => {
  const n = note('run', 0.1, 0); assert.equal(n.score, 1); assert.equal(n.wort, 'Nichts gemacht'); assert.equal(n.pros.length, 0); assert.match(n.cons[0]!, /^6 Sekunden sind kein Workout/); assert.match(n.next_focus[0]!, /20 Minuten/);
});
test('1 Minute mit 11 Schritten: früher 4,0 mit grünem Lob, jetzt unter 2 und immer dieselbe Analyse', () => {
  const alt = { ...akt('walk', 1, 0.01), steps: 11, score: 4, wort: 'Locker', coach: 'Ideal zur Erholung.', von: 'regel' }; const c = coachFuer(alt, [alt]); assert.ok(c.score < 2, String(c.score)); assert.equal(c.wort, 'Nichts gemacht'); assert.equal(noteVon(alt, [alt]), c.score); assert.ok(!/Erholung|locker/i.test([c.summary, ...c.pros].join(' ')));
});
test('Alte Einträge ohne die neuen Felder bekommen Note, Pro und Contra aus den echten Daten', () => {
  const alt = { id: 'x', sport: 'strength', start: T, min: 45, km: 0, source: 'manual' }; const c = coachFuer(alt, [alt]); assert.ok(c.score >= 1 && c.cons.length >= 2 && c.breakdown.length >= 4); assert.ok(c.cons.some((x) => /Von Hand|Keine Anstrengung/.test(x)));
  const neu = benote(akt('strength', 45, 0, { rpe: 7 }), []); assert.equal((neu.tele as unknown as { c: { v: number } }).c.v, 2); const d = coachFuer(neu, [neu], 'en'); assert.equal(d.score, neu.score); assert.equal(d.wort, urteil(neu.score, 'en')); assert.equal(noteVon(neu, [neu]), neu.score);
});
test('KI: strenges JSON, gleiche Grenzen, unsere Rechnung', () => {
  const r = note('strength', 45, 0, { rpe: 6 }); const k = { verdict: 'x', summary: 'Solide, mehr nicht.', breakdown: [{ factor: 'dauer', points: 9, reason: 'x' }], pros: ['45 Minuten aktiv.'], cons: ['Anstrengung 6 reicht nicht.', 'Keine Sätze gezählt.'], next_focus: ['Anstrengung 8 für 30 Minuten.'] };
  const a = pruefeKI({ score: 6.5, ...k }, r)!; assert.equal(a.von, 'ki'); assert.equal(a.wort, 'Solide'); assert.deepEqual(a.cons, k.cons); assert.ok(Math.abs(a.breakdown.reduce((x, y) => x + y.pkt, 0) - 6.5) < 0.051); assert.equal(a.breakdown.length, r.breakdown.length);
  assert.equal(pruefeKI({ score: 8, ...k }, r)!.score, 7); assert.equal(pruefeKI({ score: 10, ...k }, r), null); assert.equal(pruefeKI({ score: 'x', ...k }, r), null); assert.equal(pruefeKI(null, r), null); assert.equal(pruefeKI({ score: 6.5 }, r), null);
  const b = pruefeKI({ score: 6.5, wort: 'Solide', saetze: ['Ein Urteil.', 'Ein Grund.', 'Ein Fokus.'] }, r)!; assert.equal(b.next_focus[0], 'Ein Fokus.'); // ältere Form der Funktion
  const tief = note('run', 4, 0.6, { rpe: 10 }); const c = pruefeKI({ score: tief.score, ...k, pros: ['Super.', 'Toll.', 'Weiter so.'] }, tief)!; assert.ok(c.pros.length <= 1 && !c.pros.includes('Super.'));
});
test('Die Woche als Ganzes: Ø, bestes und schwächstes Workout', () => {
  const acts = [akt('run', 48, 8, { rpe: 7 }, 1), akt('strength', 12, 0, { rpe: 3 }, 0)].map((a) => benote(a, [])); const e = acts.map((a) => ({ id: a.id, act: a, min: a.min, start: a.start, note: a.score, sport: a.sport })); const schnitt = Math.round((e.reduce((x, y) => x + y.note, 0) / e.length) * 10) / 10;
  for (const l of ['de', 'en', 'fr']) { const w = coachWoche({ einheiten: e, note: schnitt, min: 60, konstanz: 2, heute: 2 }, acts, l, (x: { sport: string }) => x.sport)!; assert.equal(w.score, schnitt); assert.ok(w.cons.length >= 1 && w.next_focus.length >= 1 && !/undefined|NaN/.test([w.summary, ...w.pros, ...w.cons, ...w.next_focus].join(' '))); }
  assert.equal(coachWoche({ einheiten: [], note: 0, min: 0, konstanz: 0, heute: 2 }, []), null);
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
test('Coach spricht drei Sprachen mit derselben Note', () => {
  const t = telemetrie(akt('run', 44, 8, { rpe: 8, splits: [300, 302, 305, 325, 345, 350, 355, 360] }), []); const en = bewerte(t, 'en'); const fr = bewerte(t, 'fr');
  assert.match(en.cons[0]!, /Faded from km 4, the second half was \d+% slower/); assert.match(fr.cons[0]!, /Craqué au km 4/); assert.equal(en.score, bewerte(t).score); assert.equal(fr.score, en.score); assert.notEqual(en.summary, fr.summary);
});
