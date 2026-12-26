import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fehlerText, istMuster, satzAndere, satzText, stundeAus, tage, uhrVersatz } from '../src/stunde/stunden.ts';

test('Zeile vom Server wird zur Stunde, unbekannte Stufen werden nie besser als die Uhr', () => {
  const h = stundeAus({ id: 'x', sport: 'run', started_at: '2026-12-22T18:00:00Z', ended_at: null, minutes: 0, verification_level: 'erfunden' });
  assert.equal(h.ende, null); assert.equal(h.level, 'timer_only'); assert.equal(h.start, Date.UTC(2026, 11, 22, 18));
  assert.equal(stundeAus({ id: 'x', started_at: '2026-12-22T18:00:00Z', level: 'gps_verified' }).level, 'gps_verified');
});
test('Uhr-Versatz gleicht falsch gestellte Handys aus', () => {
  assert.equal(uhrVersatz({ id: 'x', started_at: '', now: new Date(5000).toISOString() }, 2000), 3000); assert.equal(uhrVersatz({ id: 'x', started_at: '' }, 2000), 0);
});
test('28 Tage: heute steht rechts, zu alte und künftige Einheiten fallen raus', () => {
  const j = new Date(2026, 11, 22, 12).getTime(); const T = 86400000;
  const t = tage([{ start: j, min: 30 }, { start: j - T, min: 20 }, { start: j - T, min: 10 }, { start: j - 40 * T, min: 99 }, { start: j + 2 * T, min: 99 }], 28, j);
  assert.equal(t.length, 28); assert.equal(t[27], 30); assert.equal(t[26], 30); assert.equal(t.reduce((a, b) => a + b, 0), 60);
});
test('Fehler werden verständlich', () => {
  assert.match(fehlerText({ code: 'update' }), /Das geht gerade noch nicht/); assert.match(fehlerText(Object.assign(new Error('too many starts'), { code: 'P0001' })), /zwölf/); assert.match(fehlerText(null), /nicht geklappt/);
});
test('Der Satz der Woche: überall dieselben Wörter, und andere lesen nie „du“, einen Tag oder eine Uhrzeit', () => {
  assert.equal(satzText('Dein erster Schlag: Mittwoch, 20:40 Uhr, 55 Minuten Hybrid.'), 'Dein erstes Workout: Mittwoch, 20:40 Uhr, 55 Minuten HYROX.');
  assert.equal(satzText('5 Einheiten in vier Wochen, 4,5 Stunden, alle belegt.'), '5 Workouts in vier Wochen, 4,5 Stunden.'); assert.equal(satzText('Deine längste Einheit: 2 Stunden am Sonntag.'), 'Dein längstes Workout: 2 Stunden am Sonntag.');
  assert.equal(satzAndere('12 Tage Pause, und du bist wiedergekommen.'), '12 Tage Pause, dann wieder da.'); assert.equal(satzAndere('3 von 7 Einheiten in vier Wochen warst du nicht allein.'), '3 von 7 Workouts in vier Wochen mit anderen.');
  assert.equal(satzAndere('3 Sportarten in vier Wochen: Laufen, Kraft und Hybrid.'), '3 Sportarten in vier Wochen: Laufen, Kraft und HYROX.'); assert.equal(satzAndere('Eine Einheit in vier Wochen, 45 Minuten, belegt.'), 'Ein Workout in vier Wochen: 45 Minuten.');
  for (const x of ['Dein erster Schlag: Mittwoch, 20:40 Uhr, 55 Minuten Laufen.', 'Donnerstag: 9 von 10. Freitag warst du wieder da.', 'Samstag, 17 Uhr gehört dir.', 'Der Mittwoch gehört dir: 3 von 4 Wochen.', 'In vier Wochen hast du 4-mal vor 7 Uhr angefangen.', '5 von 7 Einheiten hast du zwischen 18 und 19 Uhr angefangen.', 'Deine längste Einheit: 2 Stunden am Sonntag.', '']) assert.equal(satzAndere(x), '');
});
test('Satz der Woche: nur echte Muster, kein einzelner Termin', () => {
  for (const x of ['Dein erster Schlag: Mittwoch, 22:34 Uhr, 55 Minuten Hybrid.', 'Dienstag: 8 von 10. Mittwoch warst du wieder da.', 'Montag, 18 Uhr: Vor dir war hier niemand.', 'Eine Einheit in vier Wochen, 45 Minuten, belegt.', '']) assert.equal(istMuster(x), false, x);
  for (const x of ['Der Mittwoch gehört dir: 3 von 4 Wochen.', '3 von 8 Einheiten in vier Wochen warst du nicht allein.', '5 Einheiten in vier Wochen, 4,5 Stunden, alle belegt.', 'Deine längste Einheit: 2 Stunden am Sonntag.', '12 Tage Pause, und du bist wiedergekommen.', 'In vier Wochen hast du 4-mal nach 21 Uhr angefangen.']) assert.equal(istMuster(x), true, x);
});
