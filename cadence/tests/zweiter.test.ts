import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/* Regeln, die im Quelltext der Migration stehen müssen, damit der stille Zweite still und echt bleibt */
const sql = fs.readFileSync(path.join(import.meta.dirname, '../supabase_migration_phase_ab.sql'), 'utf8');
const fn = (name: string) => { const i = sql.lastIndexOf(`create or replace function ${name}`); assert.ok(i > 0, name); return sql.slice(i, sql.indexOf('\nend $$;', i) > 0 ? sql.indexOf('\nend $$;', i) : i + 4000); };

test('Die Kennung des Zweiten verlässt den Server nur, wenn beide es wollen', () => {
  const f = fn('public.my_second()'); assert.doesNotMatch(f, /'(user_id|user_a|user_b|andere_id)'/); assert.match(f, /'peer', case when l\.keep_a and l\.keep_b then/); assert.match(f, /'name', case when p\.invited then/);
});
test('Ersatz nach 72 Stunden, höchstens 130 Prozent, Tabellen für niemanden lesbar', () => {
  assert.match(fn('public.my_second()'), /interval '72 hours'/); assert.match(sql, /least\(130,/); assert.match(sql, /revoke all on table public\.seconds, public\.second_queue from anon, authenticated;/); assert.doesNotMatch(sql, /grant [a-z, ]*on table public\.(seconds|second_queue|halves) to/);
});
test('Ein Mensch wird nie erfunden', () => assert.match(fn('public.my_second()'), /if k is null then grund := coalesce\(grund, 'wartet'\)/));
