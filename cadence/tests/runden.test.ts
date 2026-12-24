import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { rivalenLauf } from '../src/takt/pendel.ts';
import { einheitenAus } from '../src/takt/einheiten.ts';

// runden.ts hängt über basis.jsx an der Oberfläche, darum für den Test einmal bündeln
const b = await build({ entryPoints: [path.join(import.meta.dirname, '../src/runden/runden.ts')], bundle: true, write: false, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', 'process.env.CAD_URL': '""', 'process.env.CAD_ESM': '""' } });
const { buergText, quote, ruf, rundeAus, standText, stdText } = await import(`data:text/javascript;base64,${Buffer.from(b.outputFiles[0].text).toString('base64')}`);

test('Ruf: Quote erst ab drei Zusagen', () => {
  assert.equal(stdText(840), '14 Std.'); assert.equal(stdText(95), '1,5 Std.'); assert.equal(stdText(45), '45 Min.'); assert.equal(stdText(5), '5 Min.'); assert.equal(stdText(0), '0 Std.'); assert.equal(quote(2, 2), null);
  assert.equal(ruf(840, 9, 10), '14 Std. · 90 % verlässlich'); assert.equal(ruf(840, 1, 1), '14 Std.'); assert.equal(ruf(0, 0, 0), 'Neu dabei');
  assert.equal(buergText(0), ''); assert.equal(buergText(1), 'Verbürgt von 1 Trainingspartner'); assert.equal(buergText(3), 'Verbürgt von 3 Trainingspartnern');
});
test('Runde: kaputte Antworten vom Server richten keinen Schaden an', () => {
  const r = rundeAus(null); assert.equal(r.stand, 'offen'); assert.deepEqual(r.leute, []); assert.equal(rundeAus({ leute: [{ foto: 'javascript:x' }] }).leute[0].foto, '');
  assert.equal(standText({ stand: 'offen', n: 1 }), '1/4 · ab 3 Personen bestätigt'); assert.equal(standText({ stand: 'steht', n: 3 }), 'Findet statt');
});
test('Rivalen-Nadel: endet, wo sie anfängt, und bleibt im Rahmen', () => {
  const l = rivalenLauf(0.3, 1.8, 0.7); const w = l.winkel; assert.ok(Math.abs(w[0] - w[w.length - 1]) < 0.002); assert.ok(Math.max(...w.map(Math.abs)) < 0.45); assert.ok(w.every(Number.isFinite));
  const n = w.length - 1; const t = l.dauer * 0.3; const { a, p } = l.bei(t); assert.ok(Math.abs(a * Math.cos(p) - w[Math.round((t / l.dauer) * n)]) < 0.04);
});
test('Log zeigt auch kurze Workouts, zählen tun sie nicht', () => {
  const d = { activities: [{ id: 'k', start: 1e12, min: 4, sport: 'run' }, { id: 'l', start: 1e12 + 9e7, min: 40, sport: 'run' }] };
  assert.equal(einheitenAus(d).length, 1); assert.equal(einheitenAus(d, 1).length, 2);
});
