-- Workout-Note und Messwerte (Coach). Mehrfach ausführbar, löscht nichts.
begin;
alter table public.activities add column if not exists coach_score numeric(3,1);
alter table public.activities add column if not exists coach_word text;
alter table public.activities add column if not exists coach_text text;
alter table public.activities add column if not exists coach_by text;
alter table public.activities add column if not exists telemetry jsonb;
alter table public.activities drop constraint if exists activities_coach_check;
alter table public.activities add constraint activities_coach_check check (
  (coach_score is null or coach_score between 1 and 10)
  and char_length(coalesce(coach_word, '')) <= 40 and char_length(coalesce(coach_text, '')) <= 600
  and (coach_by is null or coach_by in ('regel', 'ki'))
  and (telemetry is null or (jsonb_typeof(telemetry) = 'object' and octet_length(telemetry::text) <= 4000)));
-- Schreibrechte gelten hier pro Spalte (die Beweis-Stufe setzt nur der Server), darum neue Spalten einzeln freigeben
grant insert (coach_score, coach_word, coach_text, coach_by, telemetry), update (coach_score, coach_word, coach_text, coach_by, telemetry) on table public.activities to authenticated;

-- KI-Coach: höchstens 15 Auswertungen pro Mensch und Tag (die KI kostet Geld)
create schema if not exists private;
create table if not exists private.coach_calls (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  n integer not null default 0,
  primary key (user_id, day)
);
revoke all on table private.coach_calls from public, anon, authenticated;
create or replace function public.coach_take()
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); heute date := (now() at time zone 'Europe/Berlin')::date; stand integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from private.coach_calls c where c.user_id = me and c.day < heute;
  insert into private.coach_calls as c (user_id, day, n) values (me, heute, 1)
    on conflict (user_id, day) do update set n = c.n + 1 where c.n < 15
    returning c.n into stand;
  return stand is not null;
end;
$$;
revoke all on function public.coach_take() from public, anon;
grant execute on function public.coach_take() to authenticated;
notify pgrst, 'reload schema';
commit;
