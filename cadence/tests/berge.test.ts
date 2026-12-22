import test from 'node:test';
import assert from 'node:assert/strict';
import { kaemme } from '../src/ui/berge.ts';

test('Berge: gleiche Saat gleich, neue Saat etwas anders, nie über der Schrift', () => {
  const a = kaemme(393, 0.7, 1); assert.deepEqual(a, kaemme(393, 0.7, 1));
  let abstand = 0; const b = kaemme(393, 0.7, 2); a[1].forEach((v, x) => { abstand = Math.max(abstand, Math.abs(v - b[1][x])); }); assert.ok(abstand > 0.01 && abstand < 0.2);
  for (let s = 1; s <= 300; s += 1) { const k = kaemme(100, 0.7, s * 7919); for (const kette of k) for (const y of kette) assert.ok(y > 0.6, `Saat ${s}: ${y}`); }
});
