import test from 'node:test';
import assert from 'node:assert/strict';
import { LEER, clubFenster, deineFenster, fensterSatz, fensterText, fensterVon, hausAus, mitDeinen, naechsterBeginn } from '../src/haus/haus.ts';

const f = (tag: number, h: number) => tag * 24 + h;
test('Fenster und Zeit', () => {
  assert.equal(fensterText(42), 'Dienstag, 18 Uhr'); assert.equal(fensterVon(new Date(2026, 11, 21, 0, 10).getTime()), 0); assert.equal(fensterVon(new Date(2026, 11, 20, 23, 59).getTime()), 167);
  const di = new Date(2026, 11, 22, 1, 30).getTime(); const x = new Date(naechsterBeginn(42, di)); assert.deepEqual([x.getDate(), x.getHours(), x.getMinutes()], [22, 18, 0]);
  const y = new Date(naechsterBeginn(42, new Date(2026, 11, 22, 18, 20).getTime())); assert.deepEqual([y.getDate(), y.getHours()], [29, 18]);
  for (let w = 0; w < 168; w += 1) assert.equal(fensterVon(naechsterBeginn(w, di)), w);
});
test('Club-Termine werden gelesen, aber nie erfunden', () => {
  assert.deepEqual(clubFenster('Do · 18:30'), [f(3, 18)]); assert.deepEqual(clubFenster('Di & Do · 19:00'), [f(1, 19), f(3, 19)]); assert.deepEqual(clubFenster('Mo–Fr · 6:30'), [0, 1, 2, 3, 4].map((t) => f(t, 6))); assert.deepEqual(clubFenster('Täglich 07.00 Uhr').length, 7);
  assert.deepEqual(clubFenster('Dienstag und Samstag 9:00'), [f(1, 9), f(5, 9)]); assert.deepEqual(clubFenster('dienstags 20:15'.replace('d', 'D')), [f(1, 20)]); assert.deepEqual(clubFenster('Sa bis Mo 10:00'), [f(0, 10), f(5, 10), f(6, 10)]);
  for (const x of ['Social Run 18:30', 'Wöchentlich', '', '08.–11.04.2027', 'So · 13.06.2027', 'Do', '18:30', 'Mo 25:00']) assert.deepEqual(clubFenster(x), [], x);
});
test('Antwort des Servers wird vorsichtig gelesen', () => {
  assert.equal(hausAus(null).licht.length, 168); assert.equal(hausAus({ licht: [1, 2] }).licht[0], 0); const h = hausAus({ licht: Array(168).fill(9), plaetze: { 42: 3 }, namen: { 42: [{ name: 'Mia', gruender: true }] }, gruender: { 42: 1 } });
  assert.equal(h.licht[0], 4); assert.match(fensterSatz(h, 42), /^Mia hat dieses Fenster/); assert.match(fensterSatz(h, 43), /noch nie Licht/); assert.match(fensterSatz({ ...h, plaetze: { 42: 12 } }, 42), /vergeben/);
});
test('Deine Fenster: ein Training, ein Fenster', () => {
  const m = (win: number, n: number, genau: number, platz = false) => ({ win, n, genau, platz, wochen: [] }); const h = { ...LEER, meine: [m(41, 4, 1), m(42, 4, 3, true), m(10, 2, 2), m(9, 2, 0), m(167, 1, 1), m(0, 1, 1)] };
  assert.deepEqual(deineFenster(h).map((x) => x.win), [42, 10, 0]); assert.match(fensterSatz(h, 42), /gehört dir/); assert.match(fensterSatz(h, 10), /2 von 5 Wochen. Noch 2,/);
});
test('Dein eigenes Licht brennt sofort', () => {
  const jetzt = new Date(2026, 11, 22, 19, 0).getTime(); const l = mitDeinen(LEER.licht, [jetzt - 3600000, jetzt - 10 * 86400000, jetzt - 40 * 86400000], jetzt);
  assert.equal(l[42], 2); assert.equal(l.filter((x) => x === 1).length, 1); assert.equal(l.filter(Boolean).length, 2); assert.equal(LEER.licht[42], 0); const voll = [...LEER.licht]; voll[42] = 4; assert.equal(mitDeinen(voll, [jetzt - 3600000], jetzt)[42], 4);
});
