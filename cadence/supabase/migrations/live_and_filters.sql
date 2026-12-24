-- Orcaloo · Alles kommt live an, Filter lassen sich ändern
-- 1. Ein stilles Klopfen je Person: Pact-Stand, Beitritt, Revanche, Rivale, Date-Zusage und Glocke laden sofort neu. Es steht nichts darin, nur dass es etwas Neues gibt.
-- 2. Freunde: „Ich möchte sehen“ ist jederzeit änderbar. Das eigene Geschlecht bleibt einmalig.
-- 3. Date: Alter und Entfernung wählbar. Es zählt, was beide gewählt haben.
-- Mehrfach ausführbar. Löscht nichts.
begin;

create table if not exists public.pulse (user_id uuid primary key references public.profiles(id) on delete cascade, n bigint not null default 1, at timestamptz not null default now());
alter table public.pulse enable row level security;
revoke all on table public.pulse from public, anon, authenticated; grant select on table public.pulse to authenticated;
drop policy if exists pulse_own on public.pulse;
create policy pulse_own on public.pulse for select to authenticated using (user_id = (select auth.uid()));
do $pub$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pulse') then
    alter publication supabase_realtime add table public.pulse;
  end if;
end $pub$;

create or replace function private.klopf(p uuid[])
returns void language plpgsql security definer set search_path = ''
as $klopf$
begin
  insert into public.pulse as x (user_id) select distinct u from unnest(p) u where u is not null order by u
    on conflict (user_id) do update set n = x.n + 1, at = now();
exception when others then null;  -- ein Klopfen darf nie etwas Echtes aufhalten
end $klopf$;

create or replace function private.klopf_news()
returns trigger language plpgsql security definer set search_path = ''
as $news$ begin perform private.klopf(array[new.user_id]); return null; end $news$;
drop trigger if exists news_pulse on private.news;
create trigger news_pulse after insert or update of at on private.news for each row execute function private.klopf_news();

-- Ein Workout ist fertig, bewertet oder gelöscht: Pact dieser Woche und laufender Rivale
create or replace function private.klopf_workout()
returns trigger language plpgsql security definer set search_path = ''
as $workout$
declare u uuid := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
begin
  perform private.klopf(array(
    select b.user_id from public.week_pact_members a join public.week_pacts p on p.id = a.pact_id join public.week_pact_members b on b.pact_id = a.pact_id
     where a.user_id = u and p.week >= (now() at time zone 'Europe/Berlin')::date - 8 and not private.is_blocked(u, b.user_id)
    union select case when s.user_a = u then s.user_b else s.user_a end from public.seconds s where s.state = 'live' and u in (s.user_a, s.user_b)
    union select u));
  return null;
end $workout$;
drop trigger if exists hours_pulse on public.hours;
create trigger hours_pulse after update of ended_at, minutes or delete on public.hours for each row execute function private.klopf_workout();
drop trigger if exists activities_pulse on public.activities;
create trigger activities_pulse after insert or update of coach_score, minutes or delete on public.activities for each row execute function private.klopf_workout();

create or replace function private.klopf_pact()
returns trigger language plpgsql security definer set search_path = ''
as $pact$
declare k uuid := case when tg_op = 'DELETE' then old.pact_id else new.pact_id end; u uuid := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
begin perform private.klopf(array(select m.user_id from public.week_pact_members m where m.pact_id = k union select u)); return null; end $pact$;
drop trigger if exists week_pact_members_pulse on public.week_pact_members;
create trigger week_pact_members_pulse after insert or delete on public.week_pact_members for each row execute function private.klopf_pact();

revoke all on function private.klopf(uuid[]), private.klopf_news(), private.klopf_workout(), private.klopf_pact() from public, anon, authenticated;

-- Freunde: Auswahl jederzeit änderbar
create or replace function public.friend_join(p_seeks text[], p_gender text default null)
returns void language plpgsql security definer set search_path = ''
as $rein$
declare me uuid := auth.uid(); g text := (select t.gender from public.takt_prefs t where t.user_id = auth.uid());
  s text[] := coalesce((select array_agg(distinct x) from unnest(coalesce(p_seeks, '{}')) x where x in ('w', 'm', 'd')), (select t.friend_seeks from public.takt_prefs t where t.user_id = auth.uid()));
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = me and p.age >= 18) then raise exception 'adults only' using errcode = 'P0001'; end if;
  if private.proven_days(me) < 1 then raise exception 'train first' using errcode = 'P0001'; end if;
  if exists (select 1 from private.friend_bans b where b.user_id = me) then raise exception 'not possible' using errcode = 'P0001'; end if;
  if s is null or (g is null and (p_gender is null or p_gender not in ('w', 'm', 'd'))) then raise exception 'bad input' using errcode = 'P0001'; end if;
  if g is null then perform public.set_takt_prefs(jsonb_build_object('gender', p_gender)); end if;
  update public.takt_prefs set friend_seeks = s where user_id = me;
  insert into public.friend_pool (user_id, seeks) values (me, s) on conflict (user_id) do update set seeks = excluded.seeks;
end $rein$;
revoke all on function public.friend_join(text[], text) from public, anon; grant execute on function public.friend_join(text[], text) to authenticated;

-- Date: Alter und Entfernung
alter table public.dating_profiles add column if not exists km integer not null default 60, add column if not exists alter_ab integer not null default 18, add column if not exists alter_bis integer not null default 99;
alter table public.dating_profiles drop constraint if exists dating_profiles_filter_check;
alter table public.dating_profiles add constraint dating_profiles_filter_check check (km between 5 and 200 and alter_ab between 18 and 99 and alter_bis between alter_ab and 99);
grant select (km, alter_ab, alter_bis), insert (km, alter_ab, alter_bis), update (km, alter_ab, alter_bis) on table public.dating_profiles to authenticated;

do $umbau$
declare d text; n text;
begin
  d := pg_get_functiondef('public.friend_deck(integer)'::regprocedure);
  n := replace(d, $a$'fest', (select t.friend_seeks is not null from public.takt_prefs t where t.user_id = me)$a$, $a$'fest', false, 'gewaehlt', (select t.friend_seeks is not null from public.takt_prefs t where t.user_id = me)$a$);
  if position('gewaehlt' in n) = 0 then raise exception 'friend_deck passt nicht'; end if; if n <> d then execute n; end if;

  d := pg_get_functiondef('public.dating_people(integer)'::regprocedure);
  if position('alter_ab' in d) = 0 then
    n := replace(d, 'declare me uuid := (select auth.uid());', 'declare me uuid := (select auth.uid()); ab integer; bis integer; weit integer; mein integer;');
    n := replace(n, 'select d.gender, d.seeks into g, s from public.dating_profiles d where d.user_id = me;', 'select d.gender, d.seeks, d.alter_ab, d.alter_bis, d.km into g, s, ab, bis, weit from public.dating_profiles d where d.user_id = me; select p.age into mein from public.profiles p where p.id = me;');
    n := replace(n, 'k.km <= least(greatest(coalesce(p_km, 60), 5), 500))', 'k.km <= least(weit, d.km)) and p.age between ab and bis and mein between d.alter_ab and d.alter_bis');
    if position('least(weit, d.km)' in n) = 0 or position('into g, s, ab' in n) = 0 or position('mein integer' in n) = 0 then raise exception 'dating_people passt nicht'; end if; execute n;
  end if;

  d := pg_get_functiondef('public.my_dates()'::regprocedure);
  if position('alter_ab' in d) = 0 then
    n := replace(d, $a$'sucht', d.sucht,$a$, $a$'sucht', d.sucht, 'km', d.km, 'alter_ab', d.alter_ab, 'alter_bis', d.alter_bis,$a$); if n = d then raise exception 'my_dates passt nicht'; end if; execute n;
  end if;
end $umbau$;

notify pgrst, 'reload schema';
commit;
select 'Fertig: Live-Updates und Filter' as ergebnis;
