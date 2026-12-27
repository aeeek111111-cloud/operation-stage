-- Taegliche Sicherung in der Datenbank selbst: jede Tabelle als eine Zeile, 14 Tage lang (Datenschutz sagt hoechstens 30).
-- Niemand aus der App kommt heran: eigenes Schema ohne Rechte, zusaetzlich RLS. Fotos sind nicht dabei.
create schema if not exists sicherung;
revoke all on schema sicherung from public, anon, authenticated, service_role;
create table if not exists sicherung.kopie (tag date not null, tabelle text not null, zeilen integer not null, daten jsonb not null, gemacht timestamptz not null default now(), primary key (tag, tabelle));
alter table sicherung.kopie enable row level security;
revoke all on table sicherung.kopie from public, anon, authenticated, service_role;

create or replace function sicherung.sichere() returns integer language plpgsql set search_path = '' as $$
declare t record; n integer; anzahl integer := 0; tage integer := 14;
begin
  for t in select s.nspname as s, c.relname as r from pg_catalog.pg_class c join pg_catalog.pg_namespace s on s.oid = c.relnamespace
    where c.relkind = 'r' and (s.nspname = 'public' or (s.nspname = 'private' and c.relname <> 'bremse') or (s.nspname = 'auth' and c.relname in ('users', 'identities'))) order by 1, 2
  loop
    execute format('insert into sicherung.kopie as k (tag, tabelle, zeilen, daten) select (now() at time zone ''utc'')::date, %L, count(*), coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from %I.%I x on conflict (tag, tabelle) do update set zeilen = excluded.zeilen, daten = excluded.daten, gemacht = now()', t.s || '.' || t.r, t.s, t.r);
    anzahl := anzahl + 1;
  end loop;
  -- Wird es zu gross fuer den kostenlosen Speicher, bleiben nur die letzten drei Tage
  if pg_catalog.pg_total_relation_size('sicherung.kopie') > 120 * 1024 * 1024 then tage := 3; end if;
  delete from sicherung.kopie where tag <= (now() at time zone 'utc')::date - tage;
  return anzahl;
end $$;

-- Holt fehlende Zeilen einer Tabelle zurueck. Was noch da ist, bleibt unveraendert.
create or replace function sicherung.hole_zurueck(p_tag date, p_tabelle text) returns integer language plpgsql set search_path = '' as $$
declare sp text; n integer; s text := split_part(p_tabelle, '.', 1); r text := split_part(p_tabelle, '.', 2);
begin
  select string_agg(format('%I', a.attname), ', ' order by a.attnum) into sp from pg_catalog.pg_attribute a join pg_catalog.pg_class c on c.oid = a.attrelid join pg_catalog.pg_namespace ns on ns.oid = c.relnamespace
    where ns.nspname = s and c.relname = r and a.attnum > 0 and not a.attisdropped and a.attgenerated = '';
  if sp is null then raise exception 'Tabelle % gibt es nicht', p_tabelle; end if;
  execute format('insert into %I.%I (%s) overriding system value select %s from sicherung.kopie k, lateral jsonb_populate_recordset(null::%I.%I, k.daten) where k.tag = $1 and k.tabelle = $2 on conflict do nothing', s, r, sp, sp, s, r) using p_tag, p_tabelle;
  get diagnostics n = row_count; return n;
end $$;
revoke all on all functions in schema sicherung from public, anon, authenticated, service_role;
