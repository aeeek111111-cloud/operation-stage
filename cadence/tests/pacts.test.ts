import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* pacts.js hängt an der App (React, Server). Hier zählt die reine Logik, darum wird sie herausgeschnitten geprüft. */
const roh = readFileSync(new URL('../src/lib/pacts.js', import.meta.url), 'utf8'); const von = roh.indexOf('const TAG = ') >= 0 ? roh.indexOf('const TAG = ') : 0; const bis = roh.indexOf("const LINK = 'cadence");
const { restText, ergebnis, ordnePacts, besserNaechste, pactAus } = await import(`data:text/javascript,${encodeURIComponent(roh.slice(von, bis))}`);
const T = 86400000; const p = (o: object) => ({ id: 'a', ziel: 3, beginn: 0, ende: 7 * T, leute: [{ n: 1 }, { n: 3 }], ...o });

test('Restzeit in Tagen, Stunden, Minuten', () => { assert.equal(restText(4.5 * T, 0), 'noch 4 Tage'); assert.equal(restText(T, 0), 'noch 1 Tag'); assert.equal(restText(5.9 * 3600000, 0), 'noch 5 Std.'); assert.equal(restText(100, 0), 'noch 1 Min.'); });
test('Wer sein Ziel verfehlt, lädt ein', () => {
  assert.equal(ergebnis(p({})).art, 'einer'); assert.equal(ergebnis(p({})).wer.length, 1); assert.equal(ergebnis(p({ leute: [{ n: 3 }, { n: 4 }] })).art, 'alle'); assert.equal(ergebnis(p({ leute: [{ n: 0 }, { n: 2 }] })).art, 'keiner');
});
test('Laufend, nächste Woche, Ergebnis für drei Tage', () => {
  const l = [p({ id: 'alt', beginn: -7 * T, ende: 0 }), p({ id: 'jetzt' }), p({ id: 'dann', beginn: 7 * T, ende: 14 * T })];
  const o = ordnePacts(l, T); assert.deepEqual([o.letzte?.id, o.da?.id, o.bald?.id], ['alt', 'jetzt', 'dann']); assert.equal(ordnePacts(l, 3 * T).letzte, null); assert.equal(ordnePacts(l, T, 'alt').letzte, null);
  assert.equal(ordnePacts([p({ id: 'allein', beginn: -7 * T, ende: 0, leute: [{ n: 0 }] })], T).letzte, null);
});
test('Ab Freitag wird die nächste Woche vorgeschlagen', () => { assert.equal(besserNaechste(new Date(2026, 11, 25)), true); assert.equal(besserNaechste(new Date(2026, 11, 22)), false); });
test('Fremde Daten machen nichts kaputt', () => { const x = pactAus({ leute: [{ name: '', n: 'x', foto: 'javascript:1' }] }); assert.equal(x.leute[0].name, 'Jemand'); assert.equal(x.leute[0].foto, ''); assert.equal(x.leute[0].n, 0); assert.equal(x.ziel, 1); });
