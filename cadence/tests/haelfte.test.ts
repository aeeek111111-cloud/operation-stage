import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/* haelfte.ts hängt an der Oberfläche (Sportnamen). Hier zählt die Regel im Quelltext: Der Link ist die einzige Kennung, der Schlüssel bleibt auf dem Handy. */
const src = fs.readFileSync(path.join(import.meta.dirname, '../src/haelfte/haelfte.ts'), 'utf8');
const seite = fs.readFileSync(path.join(import.meta.dirname, '../src/haelfte/HaelfteSeite.jsx'), 'utf8');
test('Codes haben immer 12 Zeichen', () => { const re = /CODE = (\/.*?\/);/.exec(src)!; const code = new RegExp(re[1].slice(1, -1)); assert.ok(code.test('abc123def456')); assert.ok(!code.test('abc123def45')); assert.ok(!code.test('abc123def45!')); });
test('Der Gast-Schlüssel ist zufällig und steht nie in der Adresse', () => { assert.match(src, /crypto\.getRandomValues/); assert.doesNotMatch(src, /haelfte=\$\{[^}]*key/); });
test('Die Gast-Seite fragt nur nach dem Vornamen', () => { assert.equal((seite.match(/<Field /g) || []).length, 1); assert.match(seite, /Dein Vorname/); });
