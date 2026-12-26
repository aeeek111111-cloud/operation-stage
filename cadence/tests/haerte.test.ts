// Die Wege, die App kaputt zu machen: Texte, Passwörter, Erinnerungen, Beispielwoche
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { heil, kurz } from '../src/lib/text.js'; import { passwortFehler } from '../src/lib/passwort.js'; import { erinnerungsPlan } from '../src/lib/erinnerungsPlan.js'; import { beispielWoche } from '../src/lib/wochenBild.js'; import { setzeSprache } from '../src/lib/i18n.js';

test('Kürzen lässt nie ein halbes Emoji übrig', () => {
  assert.equal(kurz('Mia🔥', 4), 'Mia'); assert.equal(kurz('Mia🔥', 5), 'Mia🔥'); assert.equal(kurz(null, 5), ''); assert.equal(kurz('a'.repeat(9), 3), 'aaa');
  for (let n = 0; n < 40; n += 1) assert.doesNotMatch(kurz('👩‍👩‍👧‍👦'.repeat(4), n), /[\ud800-\udbff]$|\u200d$/);
  assert.equal(kurz('Wort '.repeat(5000), 140).length, 140);
});
test('Was die Datenbank nicht annimmt, geht gar nicht erst raus', () => {
  const b = heil(JSON.stringify({ a: 'x\ud83dy', n: 'a\u0000b', ok: '🔥 "\\ud83d" \\n' })); const o = JSON.parse(b); assert.equal(o.a, 'xy'); assert.equal(o.n, 'ab'); assert.equal(o.ok, '🔥 "\\ud83d" \\n');
});
test('Passwörter: Leerzeichen, Zahlenreihen und Klassiker fallen durch', () => {
  for (const x of ['', '        ', '       1', 'abc 1', '12345678', 'Passwort1', 'qwertz123', 'aaaaaaa1', 'max12345678']) assert.notEqual(passwortFehler(x, 'max@t.de'), '', x);
  for (const x of ['Testlauf2026', 'mein hund heisst 7', 'Grün3Berge']) assert.equal(passwortFehler(x, 'max@t.de'), '', x); assert.match(passwortFehler(`${'ä'.repeat(40)}bcd1`), /72/);
});
test('Erinnerungen: höchstens zwei, nie nachts, Zahl stimmt', () => {
  setzeSprache('de'); const sa = new Date(2026, 11, 26, 20, 0).getTime(); const so = new Date(2026, 11, 27, 9, 0).getTime(); const mi = new Date(2026, 11, 23, 23, 30).getTime();
  const p = erinnerungsPlan({ jetzt: mi, ziel: 4, geschafft: 1, starts: [mi - 86400000 * 2] }); assert.equal(p.length, 2); assert.match(p[0].text, /Noch 3 Workouts bis Sonntag/); assert.equal(p[0].at.getDate(), 24); assert.equal(p[0].at.getHours(), 20); assert.equal(p[1].at.getDate(), 27);
  assert.match(erinnerungsPlan({ jetzt: sa, ziel: 3, geschafft: 2 })[0].text, /Noch 1 Workout bis Sonntag/); assert.match(erinnerungsPlan({ jetzt: so, ziel: 3, geschafft: 0 })[0].text, /Neue Woche/);
  const fertig = erinnerungsPlan({ jetzt: mi, ziel: 3, geschafft: 5 }); assert.equal(fertig[0].at.getDay(), 1); assert.match(fertig[0].text, /Neue Woche/); assert.ok(fertig.length <= 2);
  for (let i = 0; i < 24 * 14; i += 5) { const j = mi + i * 3600000; const l = erinnerungsPlan({ jetzt: j, ziel: 3, geschafft: i % 5, starts: [j - 3600000 * 3, j - 86400000] }); assert.ok(l.length >= 1 && l.length <= 2); l.forEach((x) => { assert.ok(x.at.getTime() > j); assert.ok(x.at.getHours() >= 8 && x.at.getHours() <= 20); assert.ok(x.text.length < 90); }); }
  setzeSprache('en'); assert.match(erinnerungsPlan({ jetzt: sa, ziel: 3, geschafft: 2 })[0].text, /1 workout left/); setzeSprache('de');
});
test('Die Beispielwoche steht jeden Tag gleich da und markiert den richtigen Tag', () => {
  for (let i = 0; i < 7; i += 1) { const j = new Date(2026, 11, 21 + i, 15).getTime(); const b = beispielWoche(['yoga'], j); assert.equal(b.n, 3); assert.equal(b.heute, i); assert.equal(b.tage.filter((x: { min: number }) => x.min > 0).length, 3); assert.equal(b.tage.findIndex((x: { heute: boolean }) => x.heute), i); assert.equal(b.beispiel, true); }
});
