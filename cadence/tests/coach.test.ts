import { test } from 'node:test';
import assert from 'node:assert/strict';
import { benote, bewerte, coachFuer, coachWoche, niveau, noteVon, pruefeKI, setzeMensch, telemetrie } from '../src/lib/workoutCoach.js';
import { stufe, urteil } from '../src/lib/coachTexte.js';
import { kalorien, metFuer } from '../src/lib/kalorien.js';
import { besterSatz, e1rm, kraftStand, leseSaetze, letzterSatz, letzteUebungen, naechsterSatz, packeSaetze, schlank } from '../src/lib/kraft.js';
import { aktivMs, ausExtra, bewegung, extra, friere, gpsPunkt, intervalle, messwerte, neueEinheit, pauseMs, pausiere, weiter, zaehleSatz } from '../src/lib/trackingEngine.js';

const T = 1_800_000_000_000; const TAG = 864e5; const M = 1 / 111195;
type Tele = { rpe?: number; splits?: number[]; pause?: number; saetze?: number; bew?: number; gps?: boolean };
const akt = (sport: string, min: number, km: number, tele: Tele = {}, vor = 0) => ({ id: `a${vor}`, sport, start: T - vor * TAG, min, km, source: 'gps', tele: { aktiv: min * 60, pause: 0, gps: km > 0, ...tele } });
const glatt = <A,>(x: A): A => JSON.parse(JSON.stringify(x).replace(/\u00A0/g, ' ')) as A; // feste Leerzeichen stören nur beim Vergleichen
const note = (sport: string, min: number, km: number, tele: Tele = {}, acts: unknown[] = []) => glatt(bewerte(telemetrie(akt(sport, min, km, tele), acts)));
const frueher = (sport: string, min: number, km: number) => [1, 3, 5, 7, 9, 11].map((v) => akt(sport, min, km, { rpe: 6 }, v));

test('fast nichts gemacht: unter 2', () => {
  for (const n of [note('strength', 0.5, 0), note('run', 4, 0.6, { rpe: 10 }), note('strength', 30, 0, { bew: 0 })]) assert.ok(n.score < 2 && n.score >= 0, String(n.score));
  assert.equal(note('strength', 45, 0, { bew: 0 }).score, 0); assert.equal(note('run', 0.5, 0, { rpe: 9 }).score, 0); // nichts gemacht ist eine glatte Null
});
test('Handy im Spind: hartes Boxen, Schwimmen und Kraft zählen, höchstens 7,0', () => {
  for (const sport of ['boxing', 'martial', 'swim', 'tennis', 'strength']) { const n = note(sport, 60, 0, { rpe: 8, bew: 0 }); assert.ok(n.score >= 6 && n.score <= 7, `${sport} ${n.score}`); assert.ok(note(sport, 60, 0, { rpe: 8, bew: 0.4 }).score > 7); }
});
test('Das Niveau steht neben der Note: Jeder kann eine 8 schaffen, schneller gibt nie spürbar weniger', () => {
  const lauf = (min: number, rpe = 9) => note('run', min, 10, { rpe, splits: Array.from({ length: 10 }, () => min * 6) });
  for (const m of [32, 40, 50, 62, 70, 80]) assert.ok(lauf(m).score >= 8 && lauf(m).score <= 9.4, `${m}: ${lauf(m).score}`); for (let m = 31; m < 90; m += 1) assert.ok(lauf(m).score >= lauf(m + 1).score - 0.11, `${m}`);
  const schnell = lauf(36); const langsam = lauf(62); assert.ok(schnell.score - langsam.score >= 0.3 && schnell.score - langsam.score <= 0.7, 'kleiner Bonus, mehr nicht');
  assert.equal(schnell.benchmark!.label, 'Lauf-Niveau'); assert.match(schnell.benchmark!.wert, /10 km in 36:00/); assert.match(langsam.benchmark!.naechste, /Nächste Stufe: 10 km in \d\d:\d\d/); assert.notEqual(schnell.benchmark!.stufe, langsam.benchmark!.stufe);
  assert.ok(note('bike', 160, 90, { rpe: 8 }).score >= 8.7); assert.equal(niveau(telemetrie({ ...akt('run', 40, 10, { rpe: 9 }), source: 'manual' }, [])), null, 'von Hand gibt es kein Niveau'); assert.equal(niveau(telemetrie(akt('run', 8, 5), [])), null, 'Autofahrt');
  const n0 = niveau(telemetrie(akt('run', 45, 10), []))!.n; setzeMensch('female', 30); assert.ok(niveau(telemetrie(akt('run', 45, 10), []))!.n > n0); setzeMensch('', 60); assert.ok(niveau(telemetrie(akt('run', 45, 10), []))!.n > n0); setzeMensch('', 0);
});
test('Alibi: kurz, viel Pause oder kaum Anstrengung', () => {
  for (const n of [note('strength', 9, 0, { rpe: 6 }), note('tennis', 45, 0, { rpe: 8, pause: 2800 }), note('walk', 60, 5, { rpe: 2 })]) assert.ok(n.score >= 2 && n.score < 4, String(n.score));
});
test('Ohne etwas Besonderes ist bei 7,0 Schluss', () => {
  for (const sport of ['strength', 'tennis', 'hybrid', 'yoga', 'swim', 'martial']) for (const min of [30, 45, 60, 90, 120]) for (const rpe of [4, 5, 6, 7]) for (const saetze of [0, 20]) {
    const n = note(sport, min, 0, { rpe, saetze }, frueher(sport, min, 0)); assert.ok(n.score <= 7, `${sport} ${min} ${rpe}: ${n.score}`);
  }
});
test('30 Minuten mit vernünftiger Anstrengung sind solide', () => { const n = note('strength', 30, 0, { rpe: 6 }); assert.ok(n.score >= 6 && n.score <= 7, String(n.score)); });
test('Einbruch wird benannt, Negative Split belohnt', () => {
  const e = note('run', 44, 8, { rpe: 8, splits: [300, 302, 305, 325, 345, 350, 355, 360] }); assert.ok(e.score < 6); assert.match(e.summary, /erste Kilometer war 30 Sekunden zu schnell/); assert.match(e.cons[0]!, /^Kilometer 1 war 30 Sekunden zu schnell \(5:00 \/km\)\. Ab Kilometer 4 bist du eingebrochen/); assert.equal(e.cons.length, 1, 'eine Ursache, ein Punkt'); assert.match(e.next_focus[0]!, /Kilometer 1 kontrolliert bei 5:30/);
  const spaet = note('run', 44, 8, { rpe: 8, splits: [330, 318, 318, 320, 340, 352, 360, 366] }); assert.match(spaet.cons[0]!, /Ab Kilometer 5 eingebrochen, die zweite Hälfte war \d+ % langsamer/);
  const g = note('run', 50, 10, { rpe: 9, splits: [305, 304, 303, 302, 301, 300, 298, 297, 296, 290] }); assert.ok(g.score >= 7.8 && g.score < 9, String(g.score));
});
test('Ohne messbares Tempo gibt es über 9,4 nur, wenn alles passt', () => {
  assert.ok(note('strength', 60, 0, { rpe: 10, saetze: 25 }).score <= 9.4); assert.ok(note('martial', 120, 0, { rpe: 10 }).score <= 9.4);
});
test('Autofahrt ist kein Lauf', () => { assert.ok(note('run', 10, 8, { rpe: 9, splits: [75, 75, 75, 75, 75, 75, 75, 75] }).score < 4); });
test('jede Antwort: Diagnose, Rechnung geht auf, keine Ursache doppelt, 1 bis 2 Vorgaben, kein undefined', () => {
  for (const lang of ['de', 'en', 'fr']) for (const sport of ['run', 'bike', 'strength', 'climb', 'martial', 'row', 'hike', 'fremd']) for (const min of [0.1, 7, 18, 28, 50, 200]) for (const rpe of [undefined, 1, 5, 10]) for (const km of [0, 0.25, 6]) {
    const n = bewerte(telemetrie(akt(sport, min, km, { rpe, pause: 100, saetze: 3, bew: 0.5 }), frueher(sport, 40, km)), lang); const alles = [n.summary, ...n.pros, ...n.cons, ...n.next_focus, ...n.breakdown.flatMap((x) => [x.name, x.wert, x.text])]; const wo = `${lang} ${sport} ${min} ${rpe} ${km}`;
    assert.ok(n.score >= 0 && n.score <= 10, wo); assert.ok(!/undefined|NaN|null|\{\d/.test(alles.join(' ')) && alles.every((x) => x.length > 1), `${wo}: ${alles.join(' | ')}`);
    assert.ok(n.breakdown.length >= 4 && n.breakdown.length <= 8, `${wo}: ${n.breakdown.length} Zeilen`); assert.equal(new Set(n.cons).size, n.cons.length, wo); assert.ok(n.cons.length <= 3 && n.next_focus.length >= 1 && n.next_focus.length <= 2 && n.pros.length <= 3, wo);
    assert.ok(Math.abs(n.breakdown.reduce((x, y) => x + y.pkt, 0) - n.score) < 0.051, `${wo}: Rechnung geht nicht auf`); if (n.score < 3) assert.ok(n.pros.length <= 1, wo); if (n.score < 6) assert.ok(n.cons.length >= 1, `${wo}: ${n.score} ohne Grund`); if (n.score >= 3) assert.ok(n.pros.length >= 1, wo);
  }
});
test('Das Urteil folgt nur der Note, freundliche Zonen-Namen gibt es nicht', () => {
  const soll: [number, string][] = [[0, 'Nichts gemacht'], [0.9, 'Nichts gemacht'], [1, 'Zu wenig'], [2, 'Zu wenig'], [3.9, 'Zu wenig'], [4, 'Ausbaufähig'], [5.9, 'Ausbaufähig'], [6, 'Solide'], [7.4, 'Solide'], [7.5, 'Stark'], [8.4, 'Stark'], [8.5, 'Sehr stark'], [9.4, 'Sehr stark'], [9.5, 'Ausnahmeleistung'], [10, 'Ausnahmeleistung']];
  soll.forEach(([n, w]) => assert.equal(urteil(n), w)); for (const l of ['en', 'fr']) assert.equal(new Set(soll.map(([n]) => urteil(n, l))).size, 7); assert.equal(stufe(4), stufe(5.9));
});
test('6 Sekunden sind kein Workout: 0,0 und kein Lob', () => {
  const n = note('run', 0.1, 0); assert.equal(n.score, 0); assert.equal(n.wort, 'Nichts gemacht'); assert.equal(n.pros.length, 0); assert.match(n.cons[0]!, /^6 Sekunden sind kein Workout/); assert.match(n.next_focus[0]!, /ein paar Minuten länger/i);
});
test('1 Minute mit 11 Schritten: früher 4,0 mit grünem Lob, jetzt unter 2 und immer dieselbe Analyse', () => {
  const alt = { ...akt('walk', 1, 0.01), steps: 11, score: 4, wort: 'Locker', coach: 'Ideal zur Erholung.', von: 'regel' }; const c = coachFuer(alt, [alt]); assert.ok(c.score < 2, String(c.score)); assert.equal(c.wort, 'Nichts gemacht'); assert.equal(noteVon(alt, [alt]), c.score); assert.ok(!/Erholung|locker/i.test([c.summary, ...c.pros].join(' ')));
});
test('Alte Einträge ohne die neuen Felder bekommen Note, Pro und Contra aus den echten Daten', () => {
  const alt = { id: 'x', sport: 'strength', start: T, min: 45, km: 0, source: 'manual' }; const c = coachFuer(alt, [alt]); assert.ok(c.score >= 1 && c.breakdown.length >= 4); assert.equal(c.datenLage!.stufe, 'duenn'); assert.match(c.datenLage!.hinweis, /Von Hand eingetragen/);
  const neu = benote(akt('strength', 45, 0, { rpe: 7 }), []); assert.equal((neu.tele as unknown as { c: { v: number } }).c.v, 4); const d = coachFuer(neu, [neu], 'en'); assert.equal(d.score, neu.score); assert.equal(d.wort, urteil(neu.score, 'en')); assert.equal(noteVon(neu, [neu]), neu.score);
});
test('KI: strenges JSON, gleiche Grenzen, unsere Rechnung', () => {
  const r = note('strength', 45, 0, { rpe: 6 }); const k = { verdict: 'x', summary: 'Solide, mehr nicht.', breakdown: [{ factor: 'dauer', points: 9, reason: 'x' }], pros: ['45 Minuten aktiv.'], cons: ['Anstrengung 6 reicht nicht.', 'Keine Sätze gezählt.'], next_focus: ['Anstrengung 8 für 30 Minuten.'] };
  const a = pruefeKI({ score: 6.5, ...k }, r)!; assert.equal(a.von, 'ki'); assert.equal(a.wort, 'Solide'); assert.deepEqual(a.cons, k.cons); assert.ok(Math.abs(a.breakdown.reduce((x, y) => x + y.pkt, 0) - 6.5) < 0.051); assert.equal(a.breakdown.length, r.breakdown.length);
  assert.equal(pruefeKI({ score: 8, ...k }, r)!.score, 7); assert.equal(pruefeKI({ score: 10, ...k }, r), null); assert.equal(pruefeKI({ score: 'x', ...k }, r), null); assert.equal(pruefeKI(null, r), null); assert.equal(pruefeKI({ score: 6.5 }, r), null);
  const b = pruefeKI({ score: 6.5, wort: 'Solide', saetze: ['Ein Urteil.', 'Ein Grund.', 'Ein Fokus.'] }, r)!; assert.deepEqual(b.next_focus, [r.next_focus[0], 'Ein Fokus.']); // ältere Form der Funktion, der erste Fokus kommt immer aus den Regeln
  const z2 = note('run', 60, 9.5, { rpe: 5, splits: Array.from({ length: 9 }, () => 379) }); const w = pruefeKI({ score: z2.score, ...k, cons: ['Das war zu locker.', 'Die letzten Meter waren langsamer.'] }, z2)!; assert.deepEqual(w.cons, ['Die letzten Meter waren langsamer.'], 'Zone 2 ist nie zu locker');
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
  assert.match(en.cons[0]!, /Km 1 was 30 seconds too fast .* faded from km 4/); assert.match(fr.cons[0]!, /km 1 était 30 secondes trop rapide/); assert.equal(en.score, bewerte(t).score); assert.equal(fr.score, en.score); assert.notEqual(en.summary, fr.summary);
});

test('Trainingsfokus ändert Kalorien, Eiweiß und Puls, aber nicht den Max-Puls', async () => {
  const { fokusWerte } = await import('../src/lib/kalorien.js');
  const ph = { w: 78, h: 180, bmr: 1780, tdee: 2759, bmi: 24.1, rhr: 60, hrMax: 190 }; const w = ['endurance', 'strength', 'hybrid', 'definition'].map((f) => fokusWerte(ph, f));
  for (const k of ['kcal', 'eiweiss', 'puls'] as const) assert.equal(new Set(w.map((x) => String(x[k]))).size, 4, k);
  w.forEach((x) => { assert.ok(x.kcal >= ph.bmr); assert.ok(x.puls[1] < ph.hrMax); });
  const schlank = { ...ph, w: 58, bmr: 1580, tdee: 2449, bmi: 17.9 }; assert.equal(fokusWerte(schlank, 'definition').kcal, fokusWerte(schlank, 'hybrid').kcal);
  assert.equal(fokusWerte({ w: 0, h: 0, bmr: null, tdee: null, bmi: null, rhr: 60, hrMax: 190 }, 'strength').kcal, null);
});

/* ── Coach 4: relativ zum eigenen Niveau, mit Trainingsart, Belastung, Kraft und Stationen ── */
const wo = (sport: string, min: number, km: number, rpe: number, tage: number[], mehr: Tele = {}) => tage.map((v) => akt(sport, min, km, { rpe, ...mehr }, v)); const gleich = (n: number, s: number) => Array.from({ length: n }, () => s);
const log = (label: string, w: number, reps: number, n = 4) => ({ satzLog: packeSaetze(Array.from({ length: n }, (_, i) => ({ label, w, reps, t: 300 + i * 150 }))) }) as Tele;
test('Anfänger: 5 km in 32:30 mit eigener Bestzeit sind eine starke Leistung', () => {
  const n = note('run', 32.5, 5, { rpe: 8, splits: [391, 389, 390, 391, 389] }, wo('run', 35, 5, 7, [3, 6, 10])); assert.ok(n.score >= 8 && n.score <= 9.2, String(n.score)); assert.match(n.summary, /schnellste Zeit/); assert.match(n.benchmark!.stufe, /Einstieg/); assert.ok(!n.cons.some((x) => /Tempo hält die Note/.test(x)));
});
test('Zone 2 wird nicht bestraft', () => {
  for (const [min, km] of [[40, 6], [60, 9.5], [100, 15]] as const) { const n = note('run', min, km, { rpe: 5, splits: gleich(Math.floor(km), Math.round((min * 60) / km)) }); assert.equal(n.modus, 'base'); assert.ok(n.score >= 7 && n.score <= 8.4, `${min}: ${n.score}`); assert.ok(!n.cons.some((x) => /Anstrengung/.test(x)), n.cons.join()); }
  assert.match(note('run', 60, 9.5, { rpe: 5, splits: gleich(9, 379) }).next_focus[0]!, /3\s×\s8 Minuten bei \d:\d\d \/km/);
});
test('Locker nach zwei harten Tagen ist kluge Erholung, sonst ist es zu leicht', () => {
  const hart = [akt('strength', 60, 0, { rpe: 9 }, 1), akt('hybrid', 70, 0, { rpe: 8 }, 2)]; const n = note('run', 35, 5, { rpe: 3, splits: gleich(5, 420) }, hart); assert.equal(n.modus, 'recovery'); assert.ok(n.score >= 6.8 && n.score <= 8, String(n.score)); assert.match(n.summary, /Kluge Erholung/);
  const ohne = note('run', 35, 5, { rpe: 3, splits: gleich(5, 420) }); assert.ok(ohne.score < 4); assert.equal(ohne.modus, 'quality');
});
test('Nach zehn Tagen Pause: vernünftig einsteigen zählt, Vollgas bekommt einen Hinweis', () => {
  const alt = wo('run', 45, 8, 7, [10, 13, 16]); const n = note('run', 35, 5.5, { rpe: 6, splits: gleich(5, 380) }, alt); assert.equal(n.modus, 'comeback'); assert.ok(n.score >= 7 && n.score <= 8.4, String(n.score)); assert.match(n.summary, /Nach 10 Tagen/);
  const voll = note('strength', 90, 0, { rpe: 9, saetze: 20 }, wo('strength', 45, 0, 7, [12, 15])); assert.match(voll.cons[0]!, /Nach 12 Tagen Pause gleich voll drauf/); assert.match(voll.next_focus[0]!, /30 Minuten bei Anstrengung 6/); assert.equal(note('run', 35, 5.5, { rpe: 6 }).modus, 'base', 'das allererste Workout ist kein Wiedereinstieg');
});
test('Kraft: neuer Bestwert mit genauer Differenz und klarem nächsten Schritt', () => {
  const alt = [akt('strength', 55, 0, { rpe: 7, saetze: 16, ...log('Bankdrücken', 80, 5) }, 3)]; const n = note('strength', 55, 0, { rpe: 8, saetze: 16, intervalle: gleich(15, 150), ...log('bankdrücken', 82.5, 5) } as Tele, alt);
  assert.ok(n.score >= 8.4, String(n.score)); assert.match(n.pros[0]!, /neuer Bestwert mit 82,5 kg\s×\s5, geschätztes Maximum \+3 kg/); assert.match(n.next_focus[0]!, /82,5 kg\s×\s6, eine Wiederholung mehr/); assert.equal(n.prDelta!.art, 'pr'); assert.equal(n.medPauseSek, 150);
  assert.deepEqual(naechsterSatz({ label: 'x', w: 80, reps: 8 }), { art: 'kg', label: 'x', w: 82.5, reps: 6 }); assert.deepEqual(naechsterSatz({ label: 'x', w: 20, reps: 12 }), { art: 'kg', label: 'x', w: 21.25, reps: 10 }); assert.equal(naechsterSatz({ label: 'x', w: 0, reps: 9 })!.art, 'koerper');
  const erst = note('strength', 55, 0, { rpe: 8, saetze: 16, ...log('Kniebeuge', 100, 5) }, alt); assert.equal(erst.prDelta, null, 'das erste Mal ist kein Rekord');
  assert.equal(kraftStand({ ...akt('strength', 50, 0), prLabel: 'Bankdrücken', prWeight: 75, prReps: 5 }, alt)[0]!.art, 'weniger'); // alte Einträge kennen nur den besten Satz
});
test('Kraft: normale Satzpausen kosten nichts, zu lange und zu kurze werden benannt', () => {
  const p = (s: number, w: number, reps: number) => note('strength', 60, 0, { rpe: 7, saetze: 12, intervalle: gleich(11, s), ...log('Kreuzheben', w, reps) } as Tele); const punkt = (n: ReturnType<typeof p>) => n.breakdown.find((x) => x.id === 'dichte')!.pkt;
  assert.ok(punkt(p(200, 140, 4)) >= 0); assert.ok(punkt(p(90, 60, 12)) >= 0); assert.match(p(60, 140, 4).cons.join(), /kurz für schwere Sätze/); assert.match(p(340, 60, 12).cons.join(), /5:40 Min\. von Satz zu Satz/); assert.ok(!p(240, 140, 3).cons.some((x) => /Satz zu Satz/.test(x)));
});
test('HYROX: Einbruch und Konstanz aus den gemessenen Stationszeiten', () => {
  const e = note('hybrid', 62, 0, { rpe: 9, saetze: 9, intervalle: [380, 390, 400, 395, 470, 500, 520, 540] } as Tele); assert.match(e.cons[0]!, /Ab Station 6 wurden deine Stationen 30 % länger/); assert.match(e.next_focus[0]!, /ersten zwei Stationen/);
  const g = note('hybrid', 62, 0, { rpe: 9, saetze: 9, intervalle: [380, 390, 400, 395, 390, 385, 392, 388] } as Tele); assert.ok(g.score > e.score + 1); assert.match(g.summary, /zweite Hälfte deiner Stationen/); assert.ok(!note('hybrid', 75, 0, { rpe: 8, saetze: 8 }).cons.some((x) => /stehst du/.test(x)), 'acht Stationen in 75 Minuten sind normal');
});
test('Belastung: Warnung nur mit genug Vorgeschichte, kein Fehlalarm bei Neulingen', () => {
  const viel = [...wo('run', 40, 7, 6, [9, 12, 16, 19, 23, 26, 27]), ...wo('strength', 80, 0, 7, [1, 3]), ...wo('run', 90, 15, 7, [4, 5])]; const n = note('run', 60, 10, { rpe: 8, splits: gleich(10, 360) }, viel); assert.equal(n.loadStatus, 'ueberlast'); assert.match(n.next_focus[0]!, /Morgen Pause/); assert.match(n.last, /sehr hoch/);
  const neu = note('run', 60, 10, { rpe: 7, splits: gleich(10, 360) }, wo('run', 60, 10, 7, [1, 2, 4])); assert.equal(neu.loadStatus, 'neu'); assert.equal(neu.last, '');
  const t = telemetrie(akt('run', 60, 10, { rpe: 8 }), viel).vergleich as unknown as { load7: number; loadPrev21Woche: number; loadRatio: number }; assert.equal(t.load7, 480 + 2 * 560 + 2 * 630); assert.equal(t.loadPrev21Woche, 560); assert.ok(Math.abs(t.loadRatio - t.load7 / t.loadPrev21Woche) < 0.01, 'die laufende Woche steckt nicht in der Basis');
  assert.equal(note('strength', 60, 0, { rpe: 8 }, wo('strength', 50, 0, 8, [1, 2, 2.4])).loadStatus, 'ueberlast', 'drei harte in drei Tagen reichen');
});
test('Müde Beine sind kein Formverlust, gleiches Tempo mit weniger Mühe ist ein Formsprung', () => {
  const v = note('run', 48, 8, { rpe: 8, splits: gleich(8, 360) }, [...wo('run', 44, 8, 7, [3, 6, 9, 12]), akt('strength', 70, 0, { rpe: 9 }, 1)]); assert.match(v.cons.join(), /müde Beine/); assert.equal(v.breakdown.find((x) => x.id === 'vgl')!.pkt, 0);
  const f = note('run', 45, 8, { rpe: 5, splits: gleich(8, 337) }, wo('run', 45, 8, 7, [2, 5, 8, 11])); assert.match([f.summary, ...f.pros].join(), /Deine Form steigt/);
});
test('Alte und kaputte Daten geben nie NaN', () => {
  for (const x of [{}, { satzLog: 'x' }, { satzLog: { u: ['a'], s: [[5, 1, 1, 1], null, [0, 'x', 3]] } }, { intervalle: ['a', null, -5] }, { intervalle: [30], saetze: 2 }, { spm: 'x' }, { splits: [300] }]) for (const sport of ['strength', 'hybrid', 'run', 'swim']) { const n = note(sport, 45, sport === 'run' ? 8 : 0, { rpe: 6, ...x } as Tele, [akt(sport, 40, 0, {}, 2), akt(sport, 40, 0, x as Tele, 3)]); assert.ok(Number.isFinite(n.score) && !/NaN|undefined|null/.test(JSON.stringify([n.summary, n.pros, n.cons, n.next_focus, n.breakdown, n.benchmark || ''])), sport); }
  const v3 = { ...akt('run', 45, 8, { rpe: 7 }), score: 5.1, tele: { aktiv: 2700, rpe: 7, gps: true, c: { v: 3, z: [], r: [], p: [], c: [], f: [] } } }; assert.equal(coachFuer(v3, [v3]).score, bewerte(telemetrie(v3, [v3])).score, 'Stand 3 wird neu gerechnet');
});
test('Zählen: Zeitstempel, Rückgängig, Sicherung und kompaktes Protokoll', () => {
  const s = neueEinheit('strength', T, 0, T); const satz = { label: 'Bankdrücken', w: 80, reps: 8 }; [60, 200, 350, 352, 500].forEach((x) => zaehleSatz(s, 1, satz, T + x * 1000)); assert.equal(s.saetze, 5); zaehleSatz(s, -1, null, T + 501000); assert.equal(s.saetze, 4); assert.equal(s.satzLog.length, 4); assert.deepEqual(intervalle(s), [140, 150], 'Doppeltipp zählt nicht als Pause');
  zaehleSatz(s, 1, null, T + 700000); assert.equal(s.satzLog.length, 4); zaehleSatz(s, 1, null, T + 700000, false); assert.equal(s.saetze, 6); assert.equal(s.stempel.length, 5, 'nachgetragen: ohne Zeitpunkt'); zaehleSatz(s, -1); assert.equal(s.stempel.length, 5);
  const x = ausExtra(JSON.parse(JSON.stringify(extra(s, T + 800000)))) as unknown as { stempel: number[]; satzLog: unknown[] }; assert.deepEqual(x.stempel, s.stempel); assert.deepEqual(x.satzLog, s.satzLog); const w = messwerte(s, T + 800000) as unknown as { tonnage: number; satzLog: unknown }; assert.equal(w.tonnage, 4 * 640); assert.equal(leseSaetze(w.satzLog).length, 4);
  assert.equal(besterSatz([{ w: 80, reps: 8 }, { w: 90, reps: 3 }, { w: 0, reps: 30 }])!.w, 80); assert.ok(e1rm(80, 8) > e1rm(90, 3));
});
test('Übungen: zuletzt benutzte zuerst, letzter Satz ist vorausgefüllt', () => {
  const acts = [akt('strength', 50, 0, log('Beinpresse', 160, 10), 2), akt('strength', 50, 0, log('Bankdrücken', 77.5, 6), 5)]; assert.deepEqual(letzteUebungen(acts, 3), ['Beinpresse', 'Bankdrücken', 'Kniebeuge']); assert.equal(letzterSatz(acts, 'bankdrücken')!.w, 77.5); assert.equal(letzterSatz(acts, 'Beinpresse', [{ label: 'Beinpresse', w: 170, reps: 8 }])!.w, 170); assert.equal(letzterSatz(acts, 'Dips'), null);
});
test('Telemetrie passt immer durch die Grenze des Servers', () => {
  const s = Array.from({ length: 60 }, (_, i) => ({ label: `Übung mit sehr langem Namen Nr. ${i % 40} ü`, w: 102.5, reps: 12, t: 7000 + i })); const a = benote(akt('strength', 120, 0, { rpe: 8, saetze: 60, splits: gleich(100, 333), intervalle: gleich(80, 187), satzLog: packeSaetze(s), tonnage: 73800 } as Tele), []); const laenge = (x: unknown) => new TextEncoder().encode(JSON.stringify(x).replace(/([,:])/g, '$1 ')).length;
  assert.ok(laenge(a.tele) > 4000); const k = schlank(a.tele)! as { tonnage: number; c: unknown }; assert.ok(laenge(k) <= 4000, String(laenge(k))); assert.equal(k.tonnage, 73800); assert.ok(k.c);
});
test('Woche: nur Vollgas, nur Komfortzone, am Stück und das nächste Workout', () => {
  const w = (l: ReturnType<typeof akt>[], heute = 6) => { const acts = l.map((a) => benote(a, l)); const e = acts.map((a) => ({ id: a.id, act: a, min: a.min, start: a.start, note: a.score, sport: a.sport })); return coachWoche({ einheiten: e, note: 7, min: 200, konstanz: l.length, heute }, acts, 'de', () => 'X')!; };
  const voll = w(wo('strength', 50, 0, 8, [0, 1, 2, 4])); assert.match(voll.cons[0]!, /4 harte Workouts und kein lockeres/); assert.match(voll.next_focus[0]!, /Pause oder 30 Minuten/); const lahm = w(wo('run', 40, 6, 5, [0, 2, 4])); assert.match(lahm.cons[0]!, /Komfortzone/); assert.match(lahm.next_focus[0]!, /Anstrengung 8/); assert.match(lahm.pros.join(), /Auf 3 Tage verteilt/);
  const mix = w([...wo('run', 40, 6, 5, [0, 3, 5]), ...wo('strength', 50, 0, 8, [4])]); assert.match(mix.pros[0]!, /3-mal locker, 1-mal hart/); assert.match(w(wo('run', 40, 6, 5, [0, 1, 2, 3])).cons.join(), /4 Trainingstage am Stück/);
});
