import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fehlerText, stundeAus, tage, uhrVersatz } from '../src/stunde/stunden.ts';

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
  assert.match(fehlerText({ code: 'update' }), /Datenbank-Update/); assert.match(fehlerText(Object.assign(new Error('too many starts'), { code: 'P0001' })), /zwölf/); assert.match(fehlerText(null), /nicht geklappt/);
});
