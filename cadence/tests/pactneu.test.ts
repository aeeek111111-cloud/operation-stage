import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zaehlWort } from '../src/lib/zaehlwort.js';

/* pacts.js hängt an der App (React, Server). Hier zählt die reine Logik, darum wird sie herausgeschnitten geprüft. */
const quelle = readFileSync(new URL('../src/lib/pacts.js', import.meta.url), 'utf8'); const teil = quelle.slice(quelle.indexOf('export const zaehltNicht'), quelle.indexOf("const LINK = 'cadence")).replace(/^export /gm, '').replace(/; export const /g, '; const ');
const { bilanzText, eigeneWorkouts, pactSprung, warumNicht } = new Function('zaehlWort', `const wahl = (d) => d; const roh = (x) => x; const t = (x) => x; const WD = []; ${teil}; return { bilanzText, eigeneWorkouts, pactSprung, warumNicht };`)(zaehlWort);

const H = 3600000; const jetzt = Date.parse('2027-01-13T18:00:00+01:00'); const montag = Date.parse('2027-01-11T00:00:00+01:00');
const akt = (id: string, sport: string, vorH: number, min: number, source: string, tele: Record<string, unknown> = {}) => ({ id, sport, start: jetzt - vorH * H, min, km: 0, source, tele });
const pact = (l: [string, number][], ziel = 3) => ({ id: 'p', ziel, beginn: montag, ende: montag + 7 * 24 * H, einsatz: 'Matcha', leute: l.map(([name, n]) => ({ id: name, ich: name === 'Du', name, n, gestupst: false })) });

test('Jedes Workout, das nicht zählt, hat genau einen richtigen Grund', () => {
  assert.equal(warumNicht(akt('a', 'run', 5, 31, 'gpx'), 7), 'GPX-Datei'); assert.equal(warumNicht(akt('a', 'run', 5, 31, 'manual'), 7), 'von Hand eingetragen'); assert.equal(warumNicht(akt('a', 'run', 5, 4, 'gps'), 1.9), 'zu kurz');
  assert.match(warumNicht(akt('a', 'strength', 5, 40, 'gps'), 7)!, /Sätze fehlen/); assert.match(warumNicht(akt('a', 'hybrid', 5, 40, 'gps'), 7)!, /Stationen fehlen/); assert.equal(warumNicht(akt('a', 'strength', 5, 40, 'gps', { saetze: 4 }), 7), null);
  assert.equal(warumNicht(akt('a', 'run', 5, 40, 'health'), 7), null); assert.equal(warumNicht(akt('a', 'run', 5, 40, 'gps'), 0), 'nur die Uhr lief');
});
test('Was beim Server fehlt, wird erst nach zehn Minuten gemeldet', () => {
  const acts = [akt('alt', 'run', 5, 30, 'gps'), akt('neu', 'run', 0.55, 30, 'gps')]; const p = pact([['Du', 0]]); const g = (server: unknown) => eigeneWorkouts(acts, p, () => 7, server as never, jetzt).map((x) => x.grund);
  assert.deepEqual(g(null), [null, null]); assert.deepEqual(g([]), ['kam nicht beim Server an', null]); assert.deepEqual(g([{ sport: 'run', start: jetzt, min: 30 }]), [null, null]);
});
test('Der Sprung nach dem Workout sagt genau eine wahre Sache', () => {
  const s = (l: [string, number][], vor: number, ziel = 3) => pactSprung(pact(l, ziel), vor)!;
  assert.match(s([['Du', 2], ['Ben', 1]], 2).text, /Ziel geschafft/); assert.equal(s([['Du', 1], ['Ben', 1]], 1).text, 'Du überholst Ben.'); assert.equal(s([['Du', 1], ['Ben', 2]], 1, 5).text, 'Du holst Ben ein.');
  assert.equal(s([['Du', 1], ['Ben', 0]], 1, 5).text, 'Du liegst vorn.'); assert.equal(s([['Du', 0], ['Ben', 3]], 0, 4).text, 'Noch 3 Workouts bis zum Ziel.'); assert.match(s([['Du', 3], ['Ben', 1]], 3).text, /Zugabe/);
  const x = s([['Du', 3], ['Ben', 1], ['Nele', 0]], 2); assert.equal(x.von, 2); assert.equal(x.bis, 3); assert.equal(x.stups!.name, 'Nele'); // der Server war schneller: nicht doppelt zählen
  assert.equal(s([['Du', 0], ['Ben', 3]], 0).stups, null); assert.equal(pactSprung(null, 0), null);
});
test('Bilanz: wer wie oft eingeladen hat', () => {
  assert.equal(bilanzText(null), ''); assert.equal(bilanzText({ serie: 1, fertig: 0, leute: [] }), '');
  assert.equal(bilanzText({ serie: 3, fertig: 3, leute: [{ id: 'b', ich: false, name: 'Ben', n: 2 }, { id: 'd', ich: true, name: 'Eren', n: 1 }, { id: 'n', ich: false, name: 'Nele', n: 0 }] }), 'Ben hat 2× eingeladen · Du 1×'); assert.match(bilanzText({ serie: 2, fertig: 2, leute: [{ id: 'd', ich: true, name: 'Eren', n: 0 }] }), /niemand/);
});
