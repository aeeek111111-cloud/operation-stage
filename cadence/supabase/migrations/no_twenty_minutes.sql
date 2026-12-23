-- Orcaloo · Keine 20-Minuten-Regel, Uhr zählt, Freunde wieder findbar
-- 1. Jedes echte Workout zählt, egal wie lang. Nur Fehlstarts unter 5 Minuten bleiben draußen, sonst reicht ein kurzer Tipp auf Start.
-- 2. Workouts aus Apple Health zählen für Pact, Rivale und Date.
-- 3. Kraft, Hyrox und Klettern brauchen einen Beleg: Sätze eingetragen oder das Handy hat sich bewegt.
-- 4. Wochenziel mindestens 2. 5. Wer entfernt wurde, ist sofort wieder zu finden.
-- Mehrfach ausführbar. Löscht keine Workouts, Freunde oder Chats.
begin;
do $umbau$
declare r record; d text; n text;
begin
  for r in select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname in ('public', 'private') and p.prokind = 'f' and (p.prosrc ~ 'minutes (>=|<) 20\M' or p.prosrc like '%if m < 20 then m := 0%') loop
    d := pg_get_functiondef(r.oid);
    n := replace(replace(replace(d, 'minutes >= 20', 'minutes >= 5'), '.minutes < 20 ', '.minutes < 5 '), 'if m < 20 then m := 0', 'if m < 5 then m := 0');
    n := replace(n, 'a.source = ''gps'' and a.minutes >= 5', 'a.source in (''gps'', ''health'') and a.minutes >= 5');
    if n <> d then execute n; end if;
  end loop;
  d := pg_get_functiondef('private.word_goal(uuid)'::regprocedure); n := replace(d, ', 3), 1), 7)', ', 3), 2), 7)'); if n <> d then execute n; end if;
  -- Entfernt heißt nicht verschwunden: kein verstecktes Nein mehr. Beim ersten Lauf verschwinden auch die alten.
  d := pg_get_functiondef('public.unlink_person(uuid)'::regprocedure);
  n := replace(d, 'insert into public.friend_swipes (from_user, to_user, yes) values (me, p_to, false);', 'delete from public.date_offers where status in (''open'', ''yes'', ''gone'') and least(from_user, to_user) = a and greatest(from_user, to_user) = b;');
  if n <> d then execute n; delete from public.friend_swipes where not yes; delete from public.date_offers where status = 'gone' and gone_at is not null; end if;
end $umbau$;

create or replace function private.echt(h public.hours)
returns boolean language sql stable security definer set search_path = ''
as $echt$
  select h.ended_at is not null and h.minutes >= 5 and exists (select 1 from public.activities a where a.user_id = h.user_id and a.minutes >= 5
     and a.start_at between h.started_at - interval '15 minutes' and h.started_at + interval '15 minutes'
     and (a.source = 'health' or (a.source = 'gps' and a.coach_score >= 2 and (a.sport not in ('strength', 'hybrid', 'climb') or a.start_at < '2026-12-24 00:00+01' or a.km >= 0.3
       or coalesce((a.telemetry ->> 'saetze')::numeric, 0) >= 1 or coalesce((a.telemetry ->> 'bew')::numeric, 0) >= 0.02))))
$echt$;

create or replace function public.pact_units(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $units$
declare me uuid := auth.uid(); w date := (select p.week from public.week_pacts p join public.week_pact_members m on m.pact_id = p.id where p.id = p_id and m.user_id = auth.uid());
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if w is null then raise exception 'pact not found' using errcode = 'P0002'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('wer', x.user_id, 'start', x.tag, 'sport', x.sport, 'min', x.minutes, 'note', x.note) order by x.tag desc, x.note desc nulls last)
    from (select h.user_id, h.sport, h.minutes, (date_trunc('day', h.started_at at time zone 'Europe/Berlin') + interval '12 hours') at time zone 'Europe/Berlin' as tag,
            (select max(a.coach_score) from public.activities a where a.user_id = h.user_id and a.source in ('gps', 'health') and a.start_at between h.started_at - interval '15 minutes' and h.started_at + interval '15 minutes') as note
            from public.week_pact_members m join public.hours h on h.user_id = m.user_id
           where m.pact_id = p_id and (m.user_id = me or not private.is_blocked(m.user_id, me)) and private.echt(h) and h.started_at >= private.week_at(w) and h.started_at < private.week_at(w + 7)) x), '[]'::jsonb);
end $units$;

-- Uhr: Aus einem Health-Workout wird eine belegte Stunde, wenn für die Zeit noch keine da ist. Älter als 48 Stunden macht der Server schon vorher zu „von Hand“.
create or replace function private.health_hour()
returns trigger language plpgsql security definer set search_path = ''
as $uhr$
begin
  if new.minutes >= 5 and not exists (select 1 from public.hours h where h.user_id = new.user_id and h.started_at < new.start_at + new.minutes * interval '1 minute' and coalesce(h.ended_at, now()) > new.start_at)
     and (select coalesce(sum(h.minutes), 0) from public.hours h where h.user_id = new.user_id and h.started_at between new.start_at - interval '24 hours' and new.start_at + interval '24 hours') < 600 then
    insert into public.hours (user_id, sport, started_at, ended_at, minutes, effort, verification_level)
    values (new.user_id, new.sport, new.start_at, new.start_at + new.minutes * interval '1 minute', least(new.minutes, 240), case when new.rpe_effort between 1 and 10 then round(new.rpe_effort)::int end, 'health_sync');
  end if;
  return null;
end $uhr$;
drop trigger if exists activities_health_hour on public.activities;
create trigger activities_health_hour after insert or update of source, minutes, start_at on public.activities for each row when (new.source = 'health') execute function private.health_hour();

revoke all on function private.echt(public.hours), private.health_hour() from public, anon, authenticated;
revoke all on function public.pact_units(uuid) from public, anon; grant execute on function public.pact_units(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Fertig: Jedes Workout zählt' as ergebnis;
