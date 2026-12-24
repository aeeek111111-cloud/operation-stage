import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { FEDERN, NEIGUNG, Saite, Waage, feder, ordnePerlen, project, rubberBand, waageZiel, zielSeite } from '../src/lib/springPhysics.js';
import { LANG, RUHE, Z, entscheide, schiedsrichter } from '../src/lib/gestureArbitrator.js';
import { alleEinheiten, bergHoehe, luecken, montag, nachSport, ordneBuehne, tagPlaetze, wochenBild } from '../src/lib/wochenBild.js';
import { TISCH, auf, profil } from '../src/components/stage/glasBand.js';
import { geplantes, offeneBeiFreunden } from '../src/lib/geplant.js';
import { EVENT_FILTER, eventAus, ordne, passt } from '../src/lib/globalEvents.js';

const W = new URL('../', import.meta.url); const lies = (p: string) => readFileSync(new URL(p, W), 'utf8');
const dateien = (d: string): string[] => readdirSync(new URL(d, W)).flatMap((n) => (statSync(new URL(`${d}/${n}`, W)).isDirectory() ? dateien(`${d}/${n}`) : /\.(jsx?|tsx?)$/.test(n) ? [`${d}/${n}`] : []));

/* ── Physik ───────────────────────────────────────────────────────────── */
test('Gummiband: folgt mit, wird schwerer, nie weiter als die Breite', () => {
  assert.equal(rubberBand(0, 393), 0); assert.ok(rubberBand(10, 393) > 5 && rubberBand(10, 393) < 10); assert.equal(rubberBand(-40, 393), -rubberBand(40, 393)); let alt = 0;
  for (let x = 10; x < 5000; x += 50) { const y = rubberBand(x, 393); assert.ok(y > alt && y < 393 && y < x); alt = y; }
});
test('Waage: Gleichstand 0°, höchstens 11°, schwingt über und kommt zur Ruhe, bei 60 und 120 Hz gleich', () => {
  assert.equal(waageZiel(0.5, 0.5), 0); assert.equal(waageZiel(1, 0), NEIGUNG); assert.equal(waageZiel(0, 1), -NEIGUNG); assert.ok(waageZiel(0.75, 0.5) > 0 && waageZiel(0.75, 0.5) < NEIGUNG);
  const lauf = (hz: number) => { const w = new Waage().auf(9.5); let max = 0; const bei1: number[] = []; for (let i = 0; i < hz * 8; i += 1) { w.step(1 / hz); max = Math.max(max, w.t); if (i === hz) bei1.push(w.t); } return { max, ende: w.t, wach: w.wach, bei1: bei1[0]! }; };
  const a = lauf(60); const b = lauf(120); assert.ok(a.max > 9.7, `kein Überschwingen: ${a.max}`); assert.equal(a.ende, 9.5); assert.equal(a.wach, false); assert.ok(Math.abs(a.bei1 - b.bei1) < 0.15, `${a.bei1} ${b.bei1}`);
  const s = new Waage().setze(3); s.stoss(60); let weit = 0; for (let i = 0; i < 480; i += 1) { s.step(1 / 60); weit = Math.max(weit, Math.abs(s.t)); } assert.ok(weit > 5 && weit <= NEIGUNG + 3.5); assert.equal(s.t, 3);
});
test('Perle schnalzt zurück: gedämpfte Feder mit Überschwingen', () => {
  const f = feder(60, FEDERN.perle); f.to(0); let min = 0; let n = 0; while (f.step(1 / 60) && n < 900) { n += 1; min = Math.min(min, f.x); } assert.ok(min < -1, String(min)); assert.ok(Math.abs(f.x) < 0.05 && n < 300, `${f.x} nach ${n} Bildern`);
});
test('Glasband: freie Tage liegen waagerecht auf einer Linie, nur trainierte Tage wölben sich nach oben', () => {
  const wochen = [[0, 0, 0, 0, 0, 0, 0], [0, 48, 127, 0, 0, 0, 0], [62, 0, 35, 0, 95, 0, 0], [0, 0, 0, 0, 0, 0, 90]];
  for (const min of wochen) {
    const tage = min.map((m, i) => ({ i, min: m, hoehe: bergHoehe(m), heute: i === 2, zukunft: i > 2 })); const X = tagPlaetze(tage as never).map((q: number) => (10 + q * 420) / 0.75); const z = profil(X.map((x: number, i: number) => ({ x, h: tage[i]!.hoehe })));
    const y = (x: number) => auf(x, 0, z(x) - TISCH * x)[1]!; // auf dem Bild, nach oben negativ
    tage.forEach((t, i) => { if (t.min > 0) assert.ok(y(X[i]!) < -9, `${min} Tag ${i} wölbt sich nicht`); else assert.ok(Math.abs(y(X[i]!)) < 0.5, `${min} Tag ${i} liegt nicht flach: ${y(X[i]!)}`); });
    if (min[4] === 0 && min[6] === 0) assert.ok(Math.abs(y(590)) < 0.01, 'läuft rechts nicht flach aus');
  }
});
test('Glasband: gibt unter dem Finger nach, die Welle klingt ab, nichts läuft davon', () => {
  const s = new Saite(); s.druck(0.5, -10); for (let i = 0; i < 40; i += 1) s.step(1 / 60); assert.ok(s.hoehe(0.5) < -3); assert.ok(Math.abs(s.hoehe(0.02)) < Math.abs(s.hoehe(0.5))); s.los();
  for (let i = 0; i < 600; i += 1) { s.step(1 / 60); assert.ok(Math.abs(s.hoehe(0.5)) < 30); } assert.equal(s.wach, false); assert.equal(s.hoehe(0.5), 0); s.step(5); assert.equal(s.hoehe(0.3), 0); // langer Aussetzer
});
test('Perlen überlappen nie, auch nicht bei Gleichstand', () => {
  for (const l of [[0, 0, 0], [50, 50, 100, 100, 100, 0], [300, 300, 300], [10], [120, 118, 122, 119]]) { const x = ordnePerlen(l, 34, 0, 300).slice().sort((a, b) => a - b); for (let i = 1; i < x.length; i += 1) assert.ok(x[i]! - x[i - 1]! >= 33.99, String(x)); assert.ok(x[0]! >= -0.01 && x[x.length - 1]! <= 300.01, String(x)); }
  assert.deepEqual(ordnePerlen([200, 40, 120], 34, 0, 300), [200, 40, 120]);
});
test('Wischen: Schnippen zählt immer, langsam erst ab der Hälfte, am Rand ist Schluss', () => {
  const b = 393; assert.equal(zielSeite({ seite: 0, weg: -40, v: -900, breite: b, n: 3 }), 1); assert.equal(zielSeite({ seite: 1, weg: 40, v: 900, breite: b, n: 3 }), 0); assert.equal(zielSeite({ seite: 0, weg: -60, v: -20, breite: b, n: 3 }), 0); assert.equal(zielSeite({ seite: 0, weg: -230, v: 0, breite: b, n: 3 }), 1);
  assert.equal(zielSeite({ seite: 2, weg: -300, v: -900, breite: b, n: 3 }), 2); assert.equal(zielSeite({ seite: 0, weg: 300, v: 900, breite: b, n: 3 }), 0); assert.equal(zielSeite({ seite: 1, weg: -200, v: 900, breite: b, n: 3 }), 1); assert.ok(project(1000) > 400);
});

/* ── Finger ───────────────────────────────────────────────────────────── */
test('Schiedsrichter: genau eine Entscheidung je Finger', () => {
  const e = (dx: number, dy: number, ziel = '', dt = 60) => entscheide({ dx, dy, dt, ziel }); assert.equal(e(RUHE - 1, 0), Z.PENDING); assert.equal(e(2, 30), Z.VERTICAL_SCROLL); assert.equal(e(30, 2), Z.HORIZONTAL_SWIPE); assert.equal(e(3, 30, 'objekt'), Z.OBJECT_DRAG); assert.equal(e(30, 2, 'band'), Z.WAVE_SCRUB); assert.equal(e(60, 2, 'band', 20), Z.HORIZONTAL_SWIPE); assert.equal(e(2, 30, 'band'), Z.VERTICAL_SCROLL);
  const l: string[] = []; const a = schiedsrichter({ wechsel: (n: string) => l.push(n), tipp: () => l.push('tipp!') }); const p = (x: number, y: number, t: number, id = 1) => ({ id, x, y, t });
  a.ab(p(0, 0, 0)); a.los(p(3, 2, 90)); assert.deepEqual(l, [Z.PENDING, Z.TAP, 'tipp!', Z.IDLE]); l.length = 0;
  a.ab(p(0, 0, 0)); a.zu(p(20, 2, 20)); a.zu(p(20, 200, 60)); assert.equal(a.z, Z.HORIZONTAL_SWIPE); assert.equal(a.haelt, true); a.zu(p(0, 0, 70, 2)); a.los(p(20, 200, 80)); assert.deepEqual(l, [Z.PENDING, Z.HORIZONTAL_SWIPE, Z.IDLE]); l.length = 0; // bleibt beim Wischen, zweiter Finger zählt nicht
  a.ab(p(0, 0, 0)); a.zu(p(1, 20, 20)); a.zu(p(90, 22, 60)); assert.equal(a.z, Z.VERTICAL_SCROLL); assert.equal(a.haelt, false); a.weg(); assert.equal(a.z, Z.IDLE);
});
test('Langes Drücken: erst nach 450 ms und nur ohne Weg', async () => {
  const warte = (ms: number) => new Promise((r) => { setTimeout(r, ms); }); let n = 0; const a = schiedsrichter({ lang: () => { n += 1; } }); assert.equal(LANG, 450);
  a.ab({ id: 1, x: 0, y: 0, t: 0 }); await warte(300); assert.equal(n, 0); await warte(220); assert.equal(n, 1); assert.equal(a.z, Z.LONG_PRESS_WIGGLE); a.los({ id: 1, x: 0, y: 0, t: 520 });
  a.ab({ id: 1, x: 0, y: 0, t: 0 }); a.zu({ id: 1, x: 30, y: 0, t: 40 }); await warte(500); assert.equal(n, 1); a.weg();
});

/* ── Deine Woche ──────────────────────────────────────────────────────── */
const JETZT = new Date(2026, 11, 23, 18).getTime(); const am = (tag: number, std = 9) => new Date(2026, 11, tag, std).getTime(); // Mittwoch, 23. Dezember
const akt = (id: string, sport: string, start: number, min: number, o: object = {}) => ({ id, sport, start, min, km: 0, source: 'gps', tele: {}, ...o });
test('Eine Zählung für alles: Kopf, Band, Tag und Liste', () => {
  const data = { activities: [akt('a', 'run', am(21), 48, { km: 8, tele: { rpe: 6, aktiv: 2880 } }), akt('b', 'hybrid', am(22), 62, { tele: { rpe: 8, saetze: 18 } }), akt('c', 'strength', am(23), 65), akt('d', 'yoga', am(23, 12), 20), akt('alt', 'run', am(20), 90), akt('morgen', 'run', am(24), 30)], stunden: [{ id: 1, start: am(23), ende: am(23) + 65 * 60000, min: 65, sport: 'strength' }, { id: 2, start: am(21, 20), ende: am(21, 21), min: 30, sport: 'tennis' }] };
  const b = wochenBild(data, { jetzt: JETZT, note: () => 7, kcal: () => 100 }); assert.equal(b.n, 5); assert.equal(b.min, 48 + 62 + 65 + 20 + 30); assert.equal(b.tage.reduce((s, t) => s + t.min, 0), b.min); assert.equal(b.heute, 2); assert.equal(b.arten.length, 5); assert.equal(b.note, 7); assert.equal(b.tage[2]!.sport, 'strength'); assert.equal(b.tage[2]!.min, 85); assert.equal(b.tage[0]!.einheiten.length, 2); assert.equal(b.konstanz, 3);
  const s = nachSport(b.einheiten); assert.equal(s.reduce((x, y) => x + y.prozent, 0), 100); assert.ok(Math.abs(s.reduce((x, y) => x + y.anteil, 0) - 1) < 1e-9); assert.equal(s.find((x) => x.sport === 'run')!.pace, 360); assert.equal(s.find((x) => x.sport === 'hybrid')!.saetze, 18); assert.equal(s.find((x) => x.sport === 'strength')!.km, 0);
  assert.equal(wochenBild(data, { jetzt: JETZT, woche: -1, note: () => 5 }).n, 1);
});
test('Nie „Ø 1,0“ neben „noch kein Workout“: Auch eine abgebrochene Minute zählt überall oder nirgends', () => {
  const eins = wochenBild({ activities: [akt('x', 'run', am(23), 1)] }, { jetzt: JETZT, note: () => 1 }); assert.equal(eins.n, 1); assert.equal(eins.note, 1); assert.ok(eins.min === 1 && eins.tage[2]!.hoehe > 0);
  for (const d of [null, {}, { activities: [] }, { activities: [akt('x', 'run', am(23), 0.3)] }]) { const b = wochenBild(d, { jetzt: JETZT, note: () => 1 }); assert.equal(b.n, 0); assert.equal(b.note, 0); assert.equal(b.min, 0); }
  assert.equal(alleEinheiten({ activities: [akt('x', 'run', am(23), 30)], stunden: [{ id: 1, start: am(23) + 60000, ende: am(24), min: 30, sport: 'run' }] }).length, 1);
});
test('Montag um 0 Uhr, auch über Jahreswechsel und Zeitumstellung; Höhe wächst mit Dauer und Anstrengung', () => {
  assert.equal(new Date(montag(new Date(2027, 0, 1, 12).getTime())).getDate(), 28); assert.equal(new Date(montag(new Date(2027, 2, 28, 12).getTime(), 1)).getHours(), 0); assert.equal(bergHoehe(0), 0); let h = 0; for (const x of [1, 10, 30, 60, 90, 120, 240]) { assert.ok(bergHoehe(x) > h); h = bergHoehe(x); } assert.ok(h < 140);
});
test('Freie Tage rücken zusammen, Plätze steigen und bleiben im Band', () => {
  const b = wochenBild({ activities: [akt('a', 'run', am(21), 40), akt('b', 'run', am(23), 40)] }, { jetzt: JETZT }); assert.deepEqual(luecken(b.tage), [{ von: 1, bis: 1 }, { von: 3, bis: 6 }]); const p = tagPlaetze(b.tage); p.forEach((x, i) => assert.ok(x > (i ? p[i - 1]! : 0) && x < 1));
});
test('Welche Ansicht zuerst: Pact, dann Rivale, dann Woche; eigene Wahl geht vor', () => {
  assert.equal(ordneBuehne({ pact: true, rivale: true }).reihe[0], 'pact'); assert.equal(ordneBuehne({ rivale: true }).reihe[0], 'rivale'); assert.equal(ordneBuehne({}).reihe[0], 'woche'); assert.equal(ordneBuehne({}).reihe.length, 3); assert.deepEqual(ordneBuehne({ rivaleDa: false }).reihe, ['woche', 'pact']);
  assert.deepEqual(ordneBuehne({ pact: true, wahl: { reihe: ['woche', 'rivale', 'pact'], aus: ['rivale', 'woche'] } }).reihe, ['woche', 'pact']); assert.deepEqual(ordneBuehne({ wahl: { reihe: ['quatsch', 'rivale'], aus: null } }).reihe, ['rivale', 'pact', 'woche']);
});
test('Geplant: eine Quelle für Kalender-Zahl und Liste', () => {
  const l = geplantes({ data: { versprechen: { id: 'v', start: am(25, 15), sport: 'run' } }, haelften: [{ id: 'h', meine: true, status: 'open', start: am(24), sport: 'run' }, { id: 'f', meine: false, dabei: false, status: 'open', start: am(26), sport: 'bike' }], runden: [{ id: 'r', dabei: true, stand: 'offen', start: am(27), sport: 'hybrid' }, { id: 'x', dabei: false, start: am(27), sport: 'run' }], sessions: [{ id: 's', start: am(1), sport: 'run' }] }, JETZT);
  assert.deepEqual(l.map((x) => x.id), ['h', 'v', 'r']); assert.equal(geplantes({}, JETZT).length, 0); assert.equal(geplantes({ data: { versprechen: { id: 'v', start: am(25), zwei: 'h' } }, haelften: [{ id: 'h', meine: true, status: 'open', start: am(25), sport: 'run' }] }, JETZT).length, 1);
  assert.deepEqual(offeneBeiFreunden([{ id: 'f', start: am(26), status: 'open' }, { id: 'v', start: am(20), status: 'open' }, { id: 'm', meine: true, start: am(26), status: 'open' }], JETZT).map((x: { id: string }) => x.id), ['f']);
});
test('.GPX: Strecke, Pause, Kilometer-Zeiten, Höhenmeter', async () => {
  const q = lies('src/lib/gpx.js'); const code = q.slice(q.indexOf('/** Stehen heißt'), q.indexOf('export function leseGpx'));
  const { werteSpur } = await import(`data:text/javascript,${encodeURIComponent(`const haversine = (a, b) => Math.hypot((b.lat - a.lat) * 111.195, (b.lng - a.lng) * 111.195 * Math.cos(a.lat * Math.PI / 180));\n${code}`)}`);
  const p: object[] = []; for (let i = 0; i <= 1000; i += 1) p.push({ lat: 51 + (i * 3) / 111195, lng: 7, t: i * 1000 + (i > 500 ? 120000 : 0), h: 100 + (i > 500 ? 20 : 0) + (i % 2) }); const s = werteSpur(p);
  assert.ok(Math.abs(s.km - 3) < 0.01); assert.ok(Math.abs(s.aktiv - 1000) < 5 && Math.abs(s.pause - 121) < 5, `${s.aktiv} ${s.pause}`); assert.ok(s.splits.length >= 2 && s.splits.every((x: number) => Math.abs(x - 333) < 4), String(s.splits)); assert.ok(s.hoehe >= 17 && s.hoehe <= 23, String(s.hoehe)); assert.equal(werteSpur([{ lat: 51, lng: 7 }, { lat: 51.01, lng: 7 }]).mitZeit, false);
});

/* ── Die Fehler aus dem Video kommen nicht wieder ─────────────────────── */
const ev = (title: string, sport: string, o: object = {}) => eventAus({ id: title, art: 'event', title, sport, start: '2027-04-04T06:00:00Z', tz: 'Europe/Berlin', land: 'DE', stadt: 'Köln', lat: 50.94, lng: 6.97, ganz: true, sicher: true, ...o });
test('Filter: HYROX zeigt nur HYROX, Trail nur Trail, Laufen nur Straße, nie heimlich alles', () => {
  const l = [ev('HYROX Cologne', 'hybrid'), ev('Deadly Dozen', 'hybrid'), ev('Röntgenlauf', 'trail'), ev('Bonn Marathon', 'run'), ev('Uniper Düsseldorf Marathon', 'run'), ev('IRONMAN 70.3 Duisburg', 'tri')]; const f = (s: string, a = l) => ordne(a, { bereich: 'welt', hier: { lat: 51, lng: 7 }, land: 'DE', sport: s }).termine.map((e: { title: string }) => e.title);
  assert.deepEqual(f('hyrox'), ['HYROX Cologne']); assert.deepEqual(f('trail'), ['Röntgenlauf']); assert.deepEqual(f('run').sort(), ['Bonn Marathon', 'Uniper Düsseldorf Marathon']); assert.deepEqual(f('tri'), ['IRONMAN 70.3 Duisburg']); assert.equal(f('all').length, 6);
  const strasse = l.filter((e) => e.sport === 'run'); assert.deepEqual(f('hyrox', strasse), []); assert.deepEqual(f('trail', strasse), []); assert.deepEqual(EVENT_FILTER.map((x: string[]) => x[0]), ['all', 'run', 'trail', 'hyrox', 'tri']); assert.equal(passt(ev('Trail Run HYROX', 'run'), 'run'), false);
  assert.ok(!/AnimatePresence/.test(lies('src/events/EventsTeil.jsx').replace(/\/\/.*AnimatePresence.*/g, '')), 'In Safari blieb die alte Liste stehen');
});
test('Kein geratenes Instagram- oder TikTok-Profil wird je gezeigt', () => {
  const g = { ig: 'pacechaserswuppertal', tt: 'geraten' }; assert.deepEqual([ev('A', 'run', g).ig, ev('A', 'run', g).tt], ['', '']); assert.equal(ev('A', 'run', { ...g, social: true }).ig, 'pacechaserswuppertal'); assert.equal(ev('A', 'run', { ...g, sicher: false }).ig, 'pacechaserswuppertal'); assert.equal(ev('A', 'run', { ig: 'a b', social: true }).ig, '');
  const b = lies('src/core/backend.js'); const seed = b.slice(b.indexOf('export const CLUB_SEED'), b.indexOf('].map(([slug')); assert.ok(seed.length > 2000 && !/pacechasers"|"@|instagram|tiktok/i.test(seed)); assert.match(b, /ig: \(r\.social_verified === true \|\| r\.source === 'user'\)/); assert.match(b, /lat, lng, ig: '', web/);
  const mit = [...dateien('src'), 'App.jsx'].filter((f) => /www\.(instagram|tiktok)\.com|profil\.(ig|tt)\(/.test(lies(f)) && f !== 'src/lib/globalEvents.js'); assert.deepEqual(mit.sort(), ['src/events/SportEventSheet.jsx', 'src/karte/Clubs.jsx', 'src/ui/Macher.jsx']);
  assert.match(lies('src/karte/Clubs.jsx'), /igUrl = c\.ig \? /); for (const x of ['ig', 'tt']) assert.match(lies('src/events/SportEventSheet.jsx'), new RegExp(`e\\.${x} && `));
});
test('Es gibt genau eine Analyse-Seite, die alte ist weg', () => {
  for (const f of ['src/training/WorkoutSheet.jsx', 'src/training/Analyse.jsx', 'src/components/PactHero.jsx']) assert.equal(existsSync(new URL(f, W)), false, f);
  const alles = [...dateien('src'), 'App.jsx'].map((f) => [f, lies(f)] as const); for (const [f, s] of alles) { assert.ok(!/Sehr locker|Ideal zur Erholung|Locker · Grundlage|· Regeneration|analyzeWorkout|withAnalysis|WorkoutSheet/.test(s), f); if (!/CoachBreakdownSheet|LiveSheet/.test(f)) assert.ok(!/<CoachBefund/.test(s), f); }
  assert.equal(alles.filter(([, s]) => /<CoachBreakdownSheet/.test(s)).length, 1);
});
test('Keine Fremdfotos, keine grellen Farben, keine bunten Zeichen', () => {
  for (const f of [...dateien('src'), 'App.jsx']) { const s = lies(f); if (f !== 'src/ui/kit.jsx') assert.ok(!/unsplash/i.test(s), f); assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(s.replace(/\/[^/\n]*[\u{1F300}-\u{1FAFF}][^/\n]*\/[a-z]*/gu, '')), `Emoji in ${f}`); assert.ok(!/gruen|1F8A4C|D70015/.test(s), f); }
});
test('Navigation: Jeder Tab bekommt genau seinen Anteil, nichts wird abgeschnitten', () => { const s = lies('App.jsx'); assert.match(s, /calc\(100% \/ \$\{[a-zA-Z.]+\}\)/); });
test('.GPX öffnet den Dateibrowser, Kilometer nur bei Strecken-Sportarten', () => {
  const s = lies('src/training/ActivityLogger.jsx'); assert.match(s, /accept="\.gpx,application\/gpx\+xml,application\/xml,text\/xml"/); assert.match(s, /MIT_STRECKE = new Set\(\['run', 'walk', 'trail', 'hike', 'bike', 'swim', 'row'\]\)/); assert.match(s, /placeholder="z\. B\. 45"/);
});
test('Auch aus dem Zwischenspeicher alter Fassungen kommt kein geratenes Profil', () => { assert.match(lies('src/karte/Clubs.jsx'), /x\.echt \|\| x\.source === 'user' \? x : \{ \.\.\.x, ig: '' \}/); assert.match(lies('src/core/backend.js'), /echt: r\.social_verified === true/); });
