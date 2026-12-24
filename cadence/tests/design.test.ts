import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/* Wächter für die Design-Regeln: 9 Schriftgrößen, 12 Farben (monochrom, dazu ein leises Rot nur für Löschen und Fehler, Salbei nur für Geschafftes und Terrakotta nur für echte Abzüge), Glas nur aus src/ui/glas.ts, keine Schrift von fremden Servern. */
const root = path.join(import.meta.dirname, '..');
const tokens = JSON.parse(fs.readFileSync(path.join(root, 'src/design/tokens.json'), 'utf8')) as { farben: Record<string, string>; groessen: Record<string, number> };

const files = (function walk(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(p) : /\.(jsx?|tsx?)$/.test(e.name) ? [p] : [];
  });
})('src').concat('App.jsx');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

test('genau 12 Farben und 9 Größen', () => {
  assert.equal(Object.keys(tokens.farben).length, 12);
  assert.equal(Object.keys(tokens.groessen).length, 9);
});
test('Salbei und Terrakotta bleiben selten: nur Coach, Pact und die eine Zeile auf Heute', () => {
  const wo = files.filter((f) => /\b(text|bg|border)-(salbei|terra)\b/.test(read(f))).map((f) => f.split('/').pop()!).sort();
  assert.deepEqual(wo, ['CoachBreakdownSheet.jsx', 'Neues.jsx', 'PactBogen.jsx', 'PactSheet.jsx', 'PactSprung.jsx']);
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
test('Glas nur an einer Stelle', () => {
  const bad = files.flatMap((f) => read(f).split('\n').filter((l) => /backdrop-filter|backdropFilter|backdrop-blur/.test(l) && f !== 'src/ui/glas.ts').map(() => f));
  assert.deepEqual(bad, []);
});
test('kein Beige, kein Olivgrün, keine fremden Schriften', () => {
  const alles = files.map(read).join('\n') + read('build.mjs');
  assert.doesNotMatch(alles, /DFD9CD|F1EEE7|FBF9F4|EADFC8|8A6A2F|5E7158/i); assert.doesNotMatch(alles, /fonts\.(googleapis|gstatic)/);
});

test('Kein Lookbehind: iPhones vor iOS 16.4 kennen (?<= und (?<! nicht', () => {
  for (const f of files) assert.ok(!/\(\?<[=!]/.test(read(f)), f);
});
