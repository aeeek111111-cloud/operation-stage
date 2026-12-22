import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ausschlagVon, dauerVon, stundenText, taktAus, taktSatz, wortNadel, nadelVon } from '../src/takt/taktMath.ts';
import { einheitenAus, ueblicheZeit, vorabAus, vorschlag, wortVon } from '../src/takt/einheiten.ts';

const T = Date.UTC(2026, 11, 22, 12); const TAG = 86400000;

test('mehr Stunden = weiterer Ausschlag, öfter = schneller', () => {
  assert.ok(ausschlagVon(6) > ausschlagVon(2)); assert.ok(dauerVon(5) < dauerVon(1));
  assert.equal(ausschlagVon(500), 0.42); assert.equal(dauerVon(99), 1.2); assert.equal(ausschlagVon(Number.NaN), 0.05);
});
test('Woche und Wochenschnitt aus echten Einheiten', () => {
  const t = taktAus([{ start: T - TAG, min: 90 }, { start: T - 3 * TAG, min: 60 }, { start: T - 9 * TAG, min: 60 }, { start: T - 2 * TAG, min: 19 }, { start: T - 40 * TAG, min: 60 }], T);
  assert.equal(t.stunden7, 2.5); assert.equal(t.einheiten7, 2); assert.equal(t.proWoche, 2.3);
});
test('neu dabei: vier leere Wochen ziehen den Schnitt nicht runter', () => assert.equal(taktAus([{ start: T - TAG, min: 60 }, { start: T - 2 * TAG, min: 60 }], T).proWoche, 2));
test('Zukunft, Unsinn und Ausreißer zählen nicht', () => {
  assert.equal(taktAus([{ start: T + TAG, min: 60 }, { start: Number.NaN, min: 60 }, null as never], T).einheiten7, 0);
  assert.equal(taktAus([{ start: T - TAG, min: 9999 }], T).stunden7, 4);
});
test('dieselbe Stunde zählt nur einmal, belegt geht vor', () => {
  const e = einheitenAus({ stunden: [{ id: 'h', start: T, min: 60, ende: T + 3600000, sport: 'run' }], activities: [{ id: 'a', start: T + 5 * 60000, min: 50, sport: 'run' }, { id: 'b', start: T - TAG, min: 40, sport: 'run' }], vorab: [{ start: T + 60000, min: 60 }] });
  assert.deepEqual(e.map((x) => [x.id, x.quelle]), [['h', 'belegt'], ['b', 'training']]);
});
test('laufende Stunden zählen erst am Ende', () => assert.equal(einheitenAus({ stunden: [{ id: 'h', start: T, min: 60, ende: null }] }).length, 0));
test('Wort: aus dem Profil, sonst 3, immer 1 bis 7', () => {
  assert.equal(wortVon(null), 3); assert.equal(wortVon({ goal: { type: 'km', value: 10 } }), 3); assert.equal(wortVon({ goal: { type: 'sessions', value: 5 } }), 5);
  assert.equal(wortVon({ goal: { type: 'km', value: 10, wort: 4 } }), 4); assert.equal(wortVon({ goal: { wort: 99 } }), 7);
  assert.deepEqual(wortNadel(3), nadelVon(3, 3));
});
test('Vorschlag liegt immer in der Zukunft und zur üblichen Zeit', () => {
  const j = new Date(2026, 11, 22, 20, 0).getTime(); const s = (h: number) => ({ id: String(h), start: new Date(2026, 11, 20, h, 5).getTime(), min: 60, sport: 'run', quelle: 'training' as const });
  assert.equal(ueblicheZeit([s(7), s(7), s(18)]), 7 * 60); assert.equal(new Date(vorschlag([s(7)], j)).getDate(), 23); assert.ok(vorschlag([], j) > j);
});
test('angetippte Tage werden zu vergangenen Einheiten', () => { const v = vorabAus([0, 2], T); assert.ok(v.every((x) => x.start <= T)); assert.equal(taktAus(v, T).einheiten7, 2); });
test('Sätze sagen nur, was stimmt', () => {
  assert.equal(taktSatz({ stunden7: 0, einheiten7: 0, wort: 3 }), 'Noch keine Stunde in den letzten 7 Tagen.');
  assert.match(taktSatz({ stunden7: 2, einheiten7: 2, wort: 3 }), /Noch eine Einheit/); assert.match(taktSatz({ stunden7: 4, einheiten7: 3, wort: 3 }), /Wort gehalten: 3 von 3/);
  assert.match(taktSatz({ stunden7: 1, einheiten7: 1, wort: 3, inMin: 7.2 }), /In 8 Minuten/); assert.equal(stundenText(1204.8), '1.204 h');
});
