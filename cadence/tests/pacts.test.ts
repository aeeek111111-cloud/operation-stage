import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* pacts.js hängt an der App (React, Server). Hier zählt die reine Logik, darum wird sie herausgeschnitten geprüft. */
const roh = readFileSync(new URL('../src/lib/pacts.js', import.meta.url), 'utf8'); const von = roh.indexOf('const TAG = ') >= 0 ? roh.indexOf('const TAG = ') : 0; const bis = roh.indexOf("const LINK = 'cadence");
const HILFE = "const wahl = (d) => d; const t = (x) => x; const roh = (x) => x; const regelAlt = false; const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];\n";
const { restText, ergebnis, ordnePacts, besserNaechste, pactAus, pactWoche, pactZeile, letzterTag, rangliste, laedtEin } = await import(`data:text/javascript,${encodeURIComponent(HILFE + roh.slice(von, bis))}`);
const T = 86400000; const p = (o: object) => ({ id: 'a', ziel: 3, beginn: 0, ende: 7 * T, leute: [{ n: 1 }, { n: 3 }], ...o });

test('Restzeit in Tagen, Stunden, Minuten', () => { assert.equal(restText(4.5 * T, 0), 'noch 4 Tage'); assert.equal(restText(1.75 * T, 0), 'noch 42 Std.'); assert.equal(restText(T, 0), 'noch 24 Std.'); assert.equal(restText(5.9 * 3600000, 0), 'noch 5 Std.'); assert.equal(restText(100, 0), 'noch 1 Min.'); });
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
test('„Nächste Woche“ startet am Montag um 0 Uhr und endet am Sonntag danach', () => {
  for (const tag of [21, 23, 27]) { // Montag, Mittwoch, Sonntag
    const jetzt = new Date(2026, 11, tag, 15).getTime(); const w = pactWoche(true, jetzt);
    assert.equal(new Date(w.beginn).toString(), new Date(2026, 11, 28).toString()); assert.equal(new Date(w.ende - 1).toDateString(), new Date(2027, 0, 3).toDateString()); assert.equal(letzterTag(w.ende), 'So, 03.01.');
    assert.equal(pactZeile(w, jetzt), 'Startet Montag · bis So, 03.01.'); // nie „noch 4 Tage“ der laufenden Woche
  }
  const jetzt = new Date(2026, 11, 23, 15).getTime(); const w = pactWoche(false, jetzt); assert.equal(new Date(w.beginn).getDate(), 21); assert.equal(pactZeile({ ...w, ziel: 3 }, jetzt), 'Noch 4 Tage · 3 Workouts');
});
test('Zeitumstellung: Die Woche bleibt Montag bis Montag', () => { const w = pactWoche(false, new Date(2026, 9, 24, 12).getTime()); assert.equal(new Date(w.beginn).getHours(), 0); assert.equal(new Date(w.ende).getHours(), 0); assert.equal(new Date(w.ende).getDay(), 1); });
test('Rangliste und Ergebnis-Satz', () => {
  const l = rangliste({ ziel: 4, leute: [{ id: 'a', name: 'Eric', n: 1 }, { id: 'b', name: 'Du', ich: true, n: 3 }, { id: 'c', name: 'Ceylin', n: 2 }] }); assert.deepEqual(l.map((x: { id: string }) => x.id), ['b', 'c', 'a']);
  assert.equal(laedtEin({ art: 'alle', wer: [] }), 'Alle haben es geschafft.'); assert.equal(laedtEin({ art: 'einer', wer: [{ name: 'Eric' }] }), 'Eric lädt ein.');
});
