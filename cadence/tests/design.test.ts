import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/* Wächter für die Design-Regeln: 6 Schriftgrößen, 12 Farben, Glas nur in der Navigation. */
const root = path.join(import.meta.dirname, '..');
const tokens = JSON.parse(fs.readFileSync(path.join(root, 'src/design/tokens.json'), 'utf8')) as { farben: Record<string, string>; groessen: Record<string, number> };
/** Alte Module, die in den nächsten Schritten verschwinden. Am Ende von Phase B ist diese Liste leer. */
const ALT = ['src/components/genome', 'src/avran', 'src/components/AthleticTwin5D.jsx', 'src/components/SpatialHome3D.jsx', 'src/components/avran-fx', 'src/components/community', 'src/components/profile', 'src/components/chat', 'src/components/matches', 'src/components/revier'];
/** 3D-Materialien sind keine Oberflächen-Farben. */
const MATERIAL = ['src/takt/taktEngine.ts'];

const files = (function walk(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(p) : /\.(jsx?|tsx?)$/.test(e.name) ? [p] : [];
  });
})('src').concat('App.jsx').filter((f) => !ALT.some((a) => f.startsWith(a)) && !MATERIAL.includes(f));
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

test('genau 12 Farben und 6 Größen', () => {
  assert.equal(Object.keys(tokens.farben).length, 12);
  assert.equal(Object.keys(tokens.groessen).length, 6);
});
test('nur Farben aus den Tokens', () => {
  const ok = new Set(Object.values(tokens.farben).map((c) => c.toUpperCase()));
  const bad = files.flatMap((f) => [...read(f).matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase()).filter((c) => !ok.has(c)).map((c) => `${f}: ${c}`));
  assert.deepEqual([...new Set(bad)], []);
});
test('nur Schriftgrößen aus den Tokens', () => {
  const px = new Set(Object.values(tokens.groessen));
  const bad = files.flatMap((f) => {
    const s = read(f);
    return [
      ...[...s.matchAll(/\btext-\[[0-9.]+(px|rem)\]/g)].map((m) => `${f}: ${m[0]}`),
      ...[...s.matchAll(/font-size:\s*([0-9.]+)px/g)].filter((m) => !px.has(Number(m[1]))).map((m) => `${f}: ${m[0]}`),
    ];
  });
  assert.deepEqual([...new Set(bad)], []);
});
test('Glas nur in der Navigation', () => {
  const bad = files.flatMap((f) => read(f).split('\n').filter((l) => /backdrop-filter|backdropFilter|backdrop-blur/.test(l) && !/^\.glass-nav\{/.test(l)).map(() => f));
  assert.deepEqual(bad, []);
});
