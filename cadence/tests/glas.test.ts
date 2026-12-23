import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLAS_CSS, KANTE, KOERPER, TON_KANTE } from '../src/ui/glas.ts';
import { biegung, kante } from '../src/ui/linse.ts';
import { istGlas, schwall } from '../src/ui/druck.ts';

/* Das Glas bleibt ruhig: eine flache Farbe, eine feine Linie. Glanz darf nicht unbemerkt zurückkommen. */
test('Glas ist flach: kein Verlauf im Körper, höchstens zwei Kanten innen, keine kräftige Lichtkante', () => {
  assert.equal(new Set(KOERPER.match(/rgba\([^)]*\)/g)).size, 1);
  for (const k of [KANTE, TON_KANTE]) assert.ok((k.match(/inset/g) || []).length <= 2, k);
  assert.ok([...TON_KANTE.matchAll(/255,255,255,([\d.]+)/g)].every((m) => Number(m[1]) <= 0.2));
  assert.equal((GLAS_CSS.match(/\.ink\.rauch[^}]*gradient/g) || []).length, 0);
});
test('Lichtbrechung: am Rand am stärksten, dahinter nichts', () => {
  let vor = Infinity; for (let d = 0.4; d < 15; d += 0.5) { const b = biegung(d, 15, 14); assert.ok(b >= 0 && b <= vor + 1e-9, `${d}: ${b}`); vor = b; }
  assert.ok(biegung(0.4, 15, 14) > 8); assert.equal(biegung(15, 15, 14), 0);
});
test('Kante einer Kapsel: Abstand und Richtung stimmen', () => {
  const [d, ax, ay] = kante(50, 1, 100, 40, 20); assert.equal(d, 1); assert.equal(ax, 0); assert.equal(ay, -1);
  const [e, bx] = kante(98, 20, 100, 40, 20); assert.ok(Math.abs(e - 2) < 1e-9); assert.ok(bx > 0.99); assert.ok(kante(1, 1, 100, 40, 20)[0] < 0);
});
test('Unter dem Finger schwillt Glas an, kleine Knöpfe mehr als breite', () => {
  assert.ok(schwall(40, 40) > schwall(230, 56)); assert.ok(schwall(350, 52) >= 0.02); assert.ok(schwall(20, 20) <= 0.12);
  assert.ok(istGlas('ink mt-3 flex')); assert.ok(istGlas('tap soft')); assert.ok(!istGlas('soft-tiles drink'));
});
