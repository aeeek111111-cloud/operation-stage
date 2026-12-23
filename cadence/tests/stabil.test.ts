import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const roh = readFileSync(new URL('../src/core/stabil.js', import.meta.url), 'utf8').replace(/import .*react';/, 'const useRef = () => ({});');
const { stabilisierer } = await import(`data:text/javascript,${encodeURIComponent(roh)}`);
test('Gleicher Inhalt bleibt dasselbe Objekt, Funktionen rufen die neueste Fassung', () => {
  const s = stabilisierer(); const liste = [1]; const bau = (n: number) => ({ tab: 'a', f: () => n, hook: { liste, lade: () => n } });
  const a = s(bau(1)); const b = s(bau(2)); assert.equal(a, b); assert.equal(a.f(), 2); assert.equal(a.hook.lade(), 2);
});
test('Echte Änderung: neues Objekt, Unverändertes behält seine Adresse', () => {
  const s = stabilisierer(); const l = [1]; const a = s({ tab: 'a', h: { l }, x: null }); const b = s({ tab: 'b', h: { l }, x: null }); assert.notEqual(a, b); assert.equal(b.tab, 'b'); assert.equal(a.h, b.h);
  const c = s({ tab: 'b', h: { l: [2] }, x: null }); assert.notEqual(b, c); assert.deepEqual(c.h.l, [2]); assert.notEqual(c, s({ tab: 'b', h: { l: c.h.l }, x: null, neu: 1 }));
});
