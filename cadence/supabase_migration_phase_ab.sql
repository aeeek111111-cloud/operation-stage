-- ════════════════════════════════════════════════════════════════════════════
--  CADENCE / AVRAN · Migration Phase A + B (Schritte 1–7)
--
--  Vorher:    Supabase Dashboard → Database → Backups: Backup ziehen.
--  Ausführen: Supabase Dashboard → SQL Editor → komplett einfügen → Run (einmal reicht).
--
--  · Läuft als EINE Transaktion: Geht etwas schief, ändert sich gar nichts.
--  · Idempotent: Ein zweiter Lauf schadet nicht.
--  · Löscht keine Tabelle und keine Trainings. Die alte Live-App läuft damit weiter.
-- ════════════════════════════════════════════════════════════════════════════
begin;

-- 0) Vorprüfung: Passt der Stand der Datenbank?
do $$
declare t text;
begin
  foreach t in array array['profiles', 'friendships', 'likes', 'matches', 'messages', 'sessions', 'blocks', 'activities', 'clubs', 'club_members', 'status_pings', 'territory_claim_log'] loop
    if to_regclass('public.' || t) is null then
      raise exception 'Tabelle public.% fehlt. Bitte zuerst supabase.sql komplett ausführen. Es wurde nichts geändert.', t;
    end if;
  end loop;
end $$;

-- ════════════════════════════════════════════════════════════════════════════
--  PHASE A · Reparaturen
-- ════════════════════════════════════════════════════════════════════════════

-- A1) Blockieren: Blockierte sehen keine Sessions mehr voneinander, auch nicht als Teilnehmende
drop policy if exists "sessions_select" on public.sessions;
create policy "sessions_select" on public.sessions for select to authenticated
  using (not private.is_blocked(host_id, (select auth.uid()))
    and not exists (select 1 from unnest(participants) p where private.is_blocked(p, (select auth.uid()))));

-- A2) Trainingsfotos: nicht mehr öffentlich. Sehen dürfen sie nur du und bestätigte Freund:innen (über kurzlebige Links).
create or replace function private.can_see_proof(folder text, me uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case when me is null or folder !~ '^[0-9a-f-]{36}$' then false
              when folder = me::text then true
              else private.are_friends(folder::uuid, me) and not private.is_blocked(folder::uuid, me) end;
$$;
revoke all on function private.can_see_proof(text, uuid) from public, anon;
grant execute on function private.can_see_proof(text, uuid) to authenticated;
drop policy if exists "proofs_read" on storage.objects;
drop policy if exists "proofs_list_own" on storage.objects;
drop policy if exists "proofs_see_friends" on storage.objects;
create policy "proofs_see_friends" on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and private.can_see_proof((storage.foldername(name))[1], (select auth.uid())));
update storage.buckets set public = false where id = 'proofs' and public;

-- A3) Falsches Siegel „echter Mensch“: Funktion gesperrt, alle Siegel zurückgesetzt (die Prüfung hat nie etwas geprüft)
do $$ begin
  if to_regprocedure('public.confirm_human_selfie()') is not null then
    revoke execute on function public.confirm_human_selfie() from public, anon, authenticated;
  end if;
end $$;
update public.profiles set is_human_verified = false, human_verified_at = null where is_human_verified;

-- A4) Dating hinter einer Wand: eigene Tabelle, die nur sieht, wer selbst drin ist
create table if not exists public.dating_profiles (
  user_id   uuid primary key references public.profiles (id) on delete cascade,
  paused    boolean not null default false,
  hidden    boolean not null default false,
  prompts   jsonb not null default '[]'::jsonb check (jsonb_typeof(prompts) = 'array' and char_length(prompts::text) <= 4000),
  joined_at timestamptz not null default now()
);
alter table public.dating_profiles enable row level security;
revoke all on table public.dating_profiles from anon, authenticated;
grant select, delete on table public.dating_profiles to authenticated;
grant insert (user_id, paused, hidden, prompts) on table public.dating_profiles to authenticated;
grant update (paused, hidden, prompts) on table public.dating_profiles to authenticated;

create or replace function private.in_dating(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.dating_profiles where user_id = uid and not paused) $$;
revoke all on function private.in_dating(uuid) from public, anon;
grant execute on function private.in_dating(uuid) to authenticated;

drop policy if exists "dating_see" on public.dating_profiles;
create policy "dating_see" on public.dating_profiles for select to authenticated using (
  user_id = (select auth.uid())
  or (not paused and not hidden and private.in_dating((select auth.uid())) and not private.is_blocked(user_id, (select auth.uid()))));
drop policy if exists "dating_join" on public.dating_profiles;
create policy "dating_join" on public.dating_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "dating_own_update" on public.dating_profiles;
create policy "dating_own_update" on public.dating_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "dating_own_delete" on public.dating_profiles;
create policy "dating_own_delete" on public.dating_profiles for delete to authenticated
  using (user_id = (select auth.uid()));

-- Dating-Fragen im Profil verraten genauso, wer datet. Sie ziehen mit um.
create or replace function private.is_dating_prompt(q text)
returns boolean
language sql immutable set search_path = ''
as $$ select q in ('Du hast mich sofort überzeugt, wenn deine Pace …', 'Mein perfektes Date nach einem langen Lauf …') $$;

insert into public.dating_profiles (user_id, prompts)
select p.id, coalesce((select jsonb_agg(x) from jsonb_array_elements(case when jsonb_typeof(p.prompts) = 'array' then p.prompts else '[]'::jsonb end) x where private.is_dating_prompt(x ->> 'q')), '[]'::jsonb)
  from public.profiles p where p.mode = 'dating'
on conflict (user_id) do nothing;

-- Ab jetzt steht im normalen Profil für alle dasselbe, egal welche App-Version speichert.
create or replace function private.neutral_profile()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.mode := 'sport';
  if jsonb_typeof(new.prompts) = 'array' then
    new.prompts := coalesce((select jsonb_agg(x) from jsonb_array_elements(new.prompts) x where not private.is_dating_prompt(x ->> 'q')), '[]'::jsonb);
  end if;
  return new;
end $$;
grant execute on function private.is_dating_prompt(text) to authenticated;
drop trigger if exists profiles_neutral on public.profiles;
create trigger profiles_neutral before insert or update on public.profiles
  for each row execute function private.neutral_profile();
update public.profiles p set mode = 'sport'
 where p.mode <> 'sport' or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p.prompts) = 'array' then p.prompts else '[]'::jsonb end) x where private.is_dating_prompt(x ->> 'q'));

-- A5) Beweis-Stufe: Das Handy darf sie nie selbst setzen, nur der Server.
--     claimed = nur behauptet · timer_only · gps_verified · health_sync (erst mit der iPhone-App) · partner_verified
alter table public.activities add column if not exists verification_level text not null default 'claimed';
alter table public.activities drop constraint if exists activities_verification_check;
alter table public.activities add constraint activities_verification_check
  check (verification_level in ('claimed', 'timer_only', 'gps_verified', 'health_sync', 'partner_verified'));
do $$
declare c text;
begin
  select string_agg(quote_ident(column_name), ', ') into c from information_schema.columns
   where table_schema = 'public' and table_name = 'activities' and column_name not in ('verification_level', 'created_at');
  revoke insert, update on table public.activities from anon, authenticated;
  execute format('grant insert (%s) on table public.activities to authenticated', c);
  execute format('grant update (%s) on table public.activities to authenticated', c);
end $$;

-- A6) Bremse gegen erfundene Trainings: Unmögliches zählt nur noch wie von Hand eingetragen (bleibt aber gespeichert)
create or replace function private.activities_plausible()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  ref timestamptz := now();
  v numeric := case when new.minutes > 0 then new.km / new.minutes * 60 else 0 end;
begin
  if tg_op = 'UPDATE' then
    if (new.start_at, new.km, new.minutes, new.source) is not distinct from (old.start_at, old.km, old.minutes, old.source) then return new; end if;
    ref := old.created_at;
  end if;
  if new.source <> 'manual' and (
       new.start_at < ref - interval '48 hours' or new.start_at > now() + interval '5 minutes'
    or (new.km > 1 and new.minutes = 0)
    or v > case when new.sport = 'bike' then 60 else 24 end
    or (select coalesce(sum(a.minutes), 0) from public.activities a
         where a.user_id = new.user_id and a.ext_id <> new.ext_id and a.source <> 'manual'
           and a.start_at between new.start_at - interval '12 hours' and new.start_at + interval '12 hours') + new.minutes > 600
  ) then new.source := 'manual'; end if;
  return new;
end $$;
revoke all on function private.activities_plausible() from public, anon, authenticated;
drop trigger if exists activities_plausible on public.activities;
create trigger activities_plausible before insert or update on public.activities
  for each row execute function private.activities_plausible();

-- Alte Reviere (nur noch in der alten App): höchstens 3 Felder pro gezähltem Kilometer der letzten 24 Stunden
create or replace function private.claims_need_km()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare km24 numeric; n24 int;
begin
  select coalesce(sum(a.km), 0) into km24 from public.activities a
   where a.user_id = new.user_id and a.source <> 'manual' and a.start_at > now() - interval '24 hours';
  select count(*) into n24 from public.territory_claim_log l where l.user_id = new.user_id and l.created_at > now() - interval '24 hours';
  if n24 >= ceil(km24 * 3) then raise exception 'claim needs distance' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function private.claims_need_km() from public, anon, authenticated;
drop trigger if exists claims_need_km on public.territory_claim_log;
create trigger claims_need_km before insert on public.territory_claim_log
  for each row execute function private.claims_need_km();

-- A7) Menschen in der Nähe zuerst (statt der 150 zuletzt aktiven aus ganz Deutschland)
create index if not exists profiles_place_idx on public.profiles (lat, lng) where onboarded;
create or replace function public.people_near(p_limit integer default 150)
returns setof public.profiles
language sql stable security definer set search_path = ''
as $$
  with me as (select p.lat, p.lng from public.profiles p where p.id = (select auth.uid())),
       gone as (select b.blocked_id as id from public.blocks b where b.blocker_id = (select auth.uid())
                union select b.blocker_id from public.blocks b where b.blocked_id = (select auth.uid()))
  select p.* from public.profiles p cross join me
  where (select auth.uid()) is not null and p.onboarded and p.id <> (select auth.uid())
    and p.id not in (select id from gone)
  order by case when p.lat is null or p.lng is null or me.lat is null or me.lng is null then 100000
                else floor(111.2 * sqrt(power(p.lat - me.lat, 2) + power((p.lng - me.lng) * cos(radians(me.lat)), 2)) / 10) end,
           p.updated_at desc
  limit least(greatest(coalesce(p_limit, 150), 1), 300);
$$;
revoke all on function public.people_near(integer) from public, anon;
grant execute on function public.people_near(integer) to authenticated;

-- ════════════════════════════════════════════════════════════════════════════
--  PHASE B · Schritt 3: Belegte Stunde + Der wahre Satz
-- ════════════════════════════════════════════════════════════════════════════

-- B3.1) Belegte Stunden: Anfang und Ende stempelt nur der Server. Das Handy darf höchstens kürzen.
create table if not exists public.hours (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  sport      text not null check (char_length(sport) between 1 and 24),
  started_at timestamptz not null default now(),
  ended_at   timestamptz,
  minutes    integer not null default 0 check (minutes between 0 and 240),
  effort     integer check (effort between 1 and 10),
  verification_level text not null default 'timer_only'
             check (verification_level in ('timer_only', 'gps_verified', 'health_sync', 'partner_verified')),
  partner_id uuid references public.profiles (id) on delete set null
);
create index if not exists hours_user_idx on public.hours (user_id, started_at desc);
create index if not exists hours_partner_idx on public.hours (partner_id) where partner_id is not null;
create unique index if not exists hours_one_open on public.hours (user_id) where ended_at is null;
alter table public.hours enable row level security;
revoke all on table public.hours from anon, authenticated;
grant select on table public.hours to authenticated;
drop policy if exists "hours_own" on public.hours;
create policy "hours_own" on public.hours for select to authenticated using (user_id = (select auth.uid()));

-- B3.2) Deine Schalter (sieht nur du)
create table if not exists public.takt_prefs (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  show_live   boolean not null default true,    -- Freund:innen sehen, wenn deine Stunde läuft
  rival_on    boolean not null default true,    -- Der stille Zweite
  rival_women boolean not null default false,   -- stiller Zweiter nur unter Frauen
  house_name  boolean not null default false,   -- Vorname am eigenen Fenster im Haus
  woman       boolean,                          -- eigene Angabe, nur für „nur unter Frauen“
  woman_at    timestamptz
);
alter table public.takt_prefs enable row level security;
revoke all on table public.takt_prefs from anon, authenticated;
grant select on table public.takt_prefs to authenticated;
drop policy if exists "takt_prefs_own" on public.takt_prefs;
create policy "takt_prefs_own" on public.takt_prefs for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.set_takt_prefs(p jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.takt_prefs;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  insert into public.takt_prefs (user_id) values (me) on conflict (user_id) do nothing;
  select * into r from public.takt_prefs where user_id = me for update;
  -- Die Angabe „Ich bin eine Frau“ lässt sich nur alle 90 Tage ändern (Schutz der Frauen-Räume)
  if p ? 'woman' and r.woman is distinct from (p ->> 'woman')::boolean then
    if r.woman_at is not null and r.woman_at > now() - interval '90 days' then raise exception 'woman locked' using errcode = 'P0001'; end if;
    r.woman := (p ->> 'woman')::boolean; r.woman_at := now();
  end if;
  update public.takt_prefs set
    show_live   = coalesce((p ->> 'show_live')::boolean, show_live),
    rival_on    = coalesce((p ->> 'rival_on')::boolean, rival_on),
    house_name  = coalesce((p ->> 'house_name')::boolean, house_name),
    woman       = r.woman, woman_at = r.woman_at,
    rival_women = coalesce((p ->> 'rival_women')::boolean, rival_women) and coalesce(r.woman, false)
  where user_id = me returning * into r;
  return to_jsonb(r) - 'user_id' - 'woman_at';
end $$;
revoke all on function public.set_takt_prefs(jsonb) from public, anon;
grant execute on function public.set_takt_prefs(jsonb) to authenticated;

create or replace function private.is_woman(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select t.woman from public.takt_prefs t where t.user_id = uid), false) $$;

-- B3.3) Start und Ende
create or replace function private.hour_json(h public.hours)
returns jsonb
language sql stable set search_path = ''
as $$ select jsonb_build_object('id', h.id, 'sport', h.sport, 'started_at', h.started_at, 'ended_at', h.ended_at, 'minutes', h.minutes,
                                'effort', h.effort, 'level', h.verification_level, 'partner_id', h.partner_id, 'now', clock_timestamp()) $$;

create or replace function public.start_hour(p_sport text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.hours;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  -- Vergessen zu beenden: nach 6 Stunden zählt die Einheit nicht mehr
  update public.hours set ended_at = now(), minutes = 0 where user_id = me and ended_at is null and started_at < now() - interval '6 hours';
  select * into r from public.hours where user_id = me and ended_at is null;
  if not found then
    if (select count(*) from public.hours h where h.user_id = me and h.started_at > now() - interval '24 hours') >= 12 then
      raise exception 'too many starts' using errcode = 'P0001';
    end if;
    insert into public.hours (user_id, sport) values (me, left(coalesce(nullif(trim(p_sport), ''), 'other'), 24)) returning * into r;
  end if;
  return private.hour_json(r);
end $$;

-- GPS-Lauf und Server-Uhr passen zusammen → „gps_verified“ für beide
create or replace function private.prove_gps(uid uuid)
returns void
language sql security definer set search_path = ''
as $$
  with hit as (
    select distinct on (h.id) h.id as hid, a.id as aid
      from public.hours h join public.activities a on a.user_id = h.user_id and a.source = 'gps' and a.km >= 0.5
       and a.start_at between h.started_at - interval '15 minutes' and h.started_at + interval '15 minutes'
       and a.minutes between h.minutes / 2 and h.minutes + 20
     where h.user_id = uid and h.minutes > 0 and h.verification_level = 'timer_only' and h.started_at > now() - interval '7 days'
     order by h.id, abs(a.minutes - h.minutes)
  ), up as (update public.hours set verification_level = 'gps_verified' where id in (select hid from hit) returning 1)
  update public.activities set verification_level = 'gps_verified' where id in (select aid from hit) and verification_level = 'claimed';
$$;

create or replace function private.activities_prove()
returns trigger
language plpgsql security definer set search_path = ''
as $$ begin perform private.prove_gps(new.user_id); return null; end $$;
drop trigger if exists activities_prove on public.activities;
create trigger activities_prove after insert or update of start_at, km, minutes, source on public.activities
  for each row when (new.source = 'gps' and pg_trigger_depth() = 0) execute function private.activities_prove();

create or replace function public.finish_hour(p_id uuid, p_effort integer default null, p_minutes integer default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.hours; m integer; heute integer;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into r from public.hours where id = p_id and user_id = me for update;
  if not found then raise exception 'hour not found' using errcode = 'P0002'; end if;
  if r.ended_at is null then
    m := floor(extract(epoch from clock_timestamp() - r.started_at) / 60)::int;
    if m > 360 then m := 0; end if;                                            -- vergessen
    m := least(m, 240, greatest(coalesce(p_minutes, 240), 0));                  -- das Handy darf nur kürzen
    select coalesce(sum(h.minutes), 0) into heute from public.hours h where h.user_id = me and h.started_at > now() - interval '24 hours';
    m := least(m, greatest(300 - heute, 0));                                    -- höchstens 5 Stunden in 24 Stunden
    if m < 20 then m := 0; end if;                                              -- unter 20 Minuten zählt nicht
    update public.hours set minutes = m, effort = case when p_effort between 1 and 10 then p_effort end,
      ended_at = case when p_minutes is not null and m > 0 and m = p_minutes then started_at + make_interval(mins => m) else clock_timestamp() end
     where id = r.id returning * into r;
    if m > 0 then perform private.prove_gps(me); select * into r from public.hours where id = p_id; end if;
  elsif p_effort between 1 and 10 then
    update public.hours set effort = p_effort where id = r.id returning * into r;
  end if;
  return private.hour_json(r);
end $$;

-- Verworfen: Eine laufende Stunde verschwindet ganz
create or replace function public.cancel_hour(p_id uuid)
returns void
language sql security definer set search_path = ''
as $$ delete from public.hours where id = p_id and user_id = (select auth.uid()) and ended_at is null $$;

revoke all on function public.start_hour(text), public.finish_hour(uuid, integer, integer), public.cancel_hour(uuid) from public, anon;
grant execute on function public.start_hour(text), public.finish_hour(uuid, integer, integer), public.cancel_hour(uuid) to authenticated;

-- B3.4) Kennzahlen (Grundlage für Takt, Tür und Profil)
create or replace function private.proven_minutes(uid uuid)
returns integer
language sql stable security definer set search_path = ''
as $$ select coalesce(sum(h.minutes), 0)::int from public.hours h where h.user_id = uid $$;

create or replace function private.proven_days(uid uuid)
returns integer
language sql stable security definer set search_path = ''
as $$ select count(distinct (h.started_at at time zone 'Europe/Berlin')::date)::int from public.hours h where h.user_id = uid and h.minutes >= 20 $$;

create or replace function public.my_takt()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('minutes', private.proven_minutes((select auth.uid())), 'days', private.proven_days((select auth.uid())),
    'units', (select count(*) from public.hours h where h.user_id = (select auth.uid()) and h.minutes >= 20),
    'since', (select min(h.started_at) from public.hours h where h.user_id = (select auth.uid()) and h.minutes >= 20))
$$;
revoke all on function public.my_takt() from public, anon;
grant execute on function public.my_takt() to authenticated;

-- Welche Freund:innen trainieren gerade? Nur echte, laufende Stunden, abschaltbar.
create or replace function public.live_friends()
returns table (user_id uuid, sport text, started_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select h.user_id, h.sport, h.started_at from public.hours h
   where (select auth.uid()) is not null and h.ended_at is null and h.started_at > now() - interval '4 hours'
     and private.are_friends(h.user_id, (select auth.uid())) and not private.is_blocked(h.user_id, (select auth.uid()))
     and coalesce((select t.show_live from public.takt_prefs t where t.user_id = h.user_id), true)
$$;
revoke all on function public.live_friends() from public, anon;
grant execute on function public.live_friends() to authenticated;

-- B3.5) Der wahre Satz: feste, geprüfte Vorlagen. Nur aus belegten Stunden, nie über Körper oder Gewicht.
create table if not exists public.sentences (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  period     date not null,
  key        text not null,
  body       text not null check (char_length(body) between 1 and 160),
  hour_ids   uuid[] not null default '{}',
  state      text not null default 'new' check (state in ('new', 'worn', 'past', 'thrown')),
  created_at timestamptz not null default now(),
  unique (user_id, period)
);
alter table public.sentences enable row level security;
revoke all on table public.sentences from anon, authenticated;
grant select on table public.sentences to authenticated;
drop policy if exists "sentences_own" on public.sentences;
create policy "sentences_own" on public.sentences for select to authenticated using (user_id = (select auth.uid()));

create or replace function private.sport_name(s text)
returns text
language sql immutable set search_path = ''
as $$ select case s when 'run' then 'Laufen' when 'trail' then 'Trail' when 'hike' then 'Wandern' when 'walk' then 'Gehen' when 'bike' then 'Rad' when 'swim' then 'Schwimmen'
  when 'row' then 'Rudern' when 'hybrid' then 'Hybrid' when 'strength' then 'Kraft' when 'climb' then 'Klettern' when 'yoga' then 'Yoga' when 'martial' then 'Kampfsport'
  when 'football' then 'Fußball' when 'basketball' then 'Basketball' when 'volleyball' then 'Volleyball' when 'tennis' then 'Tennis' else 'Training' end $$;
create or replace function private.day_name(d timestamp)
returns text
language sql immutable set search_path = ''
as $$ select (array['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'])[extract(dow from d)::int + 1] $$;
create or replace function private.h_text(m integer)
returns text
language sql immutable set search_path = ''
as $$ select replace(regexp_replace(round(m / 60.0, 1)::text, '\.0$', ''), '.', ',') || case when round(m / 60.0, 1) = 1 then ' Stunde' else ' Stunden' end $$;

create or replace function private.true_sentences(uid uuid, erster boolean)
returns table (rang integer, key text, body text, ids uuid[])
language plpgsql stable security definer set search_path = ''
as $$
begin
  return query
  with e as (
    select h.id, h.sport, h.minutes, h.effort, h.verification_level as lvl, h.started_at as at, h.started_at at time zone 'Europe/Berlin' as lt,
           lag(h.started_at) over (order by h.started_at) as vor, lead(h.started_at) over (order by h.started_at) as nach
      from public.hours h where h.user_id = uid and h.minutes >= 20 and h.started_at > now() - interval '120 days'
  ), v as (select * from e where e.at > now() - interval '28 days')
  -- der allererste Satz
  select 100, 'first', format('Dein erster Schlag: %s, %s Uhr, %s Minuten %s.', private.day_name(x.lt), to_char(x.lt, 'HH24:MI'), x.minutes, private.sport_name(x.sport)), array[x.id]
    from (select * from e order by e.at desc limit 1) x where erster
  union all  -- nach einer Pause wiedergekommen
  select 90, 'back', format('%s Tage Pause, und du bist wiedergekommen.', extract(day from x.at - x.vor)::int), array[x.id]
    from (select * from v where v.vor is not null and v.at - v.vor >= interval '10 days' order by v.at desc limit 1) x
  union all  -- hart und trotzdem wieder da
  select 80, 'hard', format('%s: %s von 10. %s warst du wieder da.', private.day_name(x.lt), x.effort, private.day_name(x.nach at time zone 'Europe/Berlin')),
         array[x.id, (select y.id from v y where y.at = x.nach limit 1)]
    from (select * from v where v.effort >= 8 and v.nach is not null and v.nach - v.at between interval '12 hours' and interval '72 hours' order by v.effort desc, v.at desc limit 1) x
  union all  -- ein fester Wochentag
  select 70, 'anchor', format('Der %s gehört dir: %s von 4 Wochen.', (array['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'])[x.d + 1], x.n), x.i
    from (select extract(dow from v.lt)::int as d, count(distinct date_trunc('week', v.lt))::int as n, array_agg(v.id) as i from v group by 1 having count(distinct date_trunc('week', v.lt)) between 3 and 4 order by 2 desc, 1 limit 1) x
  union all  -- nicht allein
  select 65, 'together', format('%s von %s Einheiten in vier Wochen warst du nicht allein.', x.n, x.g), x.i
    from (select count(*) filter (where v.lvl = 'partner_verified')::int as n, count(*)::int as g, array_agg(v.id) filter (where v.lvl = 'partner_verified') as i from v) x where x.n >= 2
  union all  -- früh
  select 60, 'dawn', format('In vier Wochen hast du %s-mal vor 7 Uhr angefangen.', x.n), x.i
    from (select count(*)::int as n, array_agg(v.id) as i from v where v.lt::time between '03:00' and '06:59:59') x where x.n >= 3
  union all  -- spät
  select 58, 'night', format('In vier Wochen hast du %s-mal nach 21 Uhr angefangen.', x.n), x.i
    from (select count(*)::int as n, array_agg(v.id) as i from v where v.lt::time >= '21:00' or v.lt::time < '03:00') x where x.n >= 3
  union all  -- mehrere Sportarten
  select 50, 'sports', format('%s Sportarten in vier Wochen: %s.', x.n, x.s), x.i
    from (select count(*)::int as n, regexp_replace(string_agg(private.sport_name(z.sport), ', ' order by z.c desc, z.sport), ', ([^,]+)$', ' und \1') as s, (select array_agg(v.id) from v) as i
            from (select v.sport, count(*) as c from v group by v.sport) z) x where x.n between 3 and 6
  union all  -- mehr als in der Woche davor
  select 45, 'more', format('%s in dieser Woche, %s in der davor.', private.h_text(x.a), private.h_text(x.b)), x.i
    from (select coalesce(sum(v.minutes) filter (where v.at > now() - interval '7 days'), 0)::int as a,
                 coalesce(sum(v.minutes) filter (where v.at between now() - interval '14 days' and now() - interval '7 days'), 0)::int as b,
                 array_agg(v.id) filter (where v.at > now() - interval '14 days') as i from v) x where x.b >= 30 and x.a >= x.b * 1.2
  union all  -- eine feste Uhrzeit
  select 40, 'clock', format('%s von %s Einheiten hast du zwischen %s und %s Uhr angefangen.', x.n, x.g, x.h, x.h + 1), x.i
    from (select extract(hour from v.lt)::int as h, count(*)::int as n, (select count(*)::int from v) as g, array_agg(v.id) as i from v group by 1 order by 2 desc, 1 limit 1) x where x.g >= 5 and x.n >= x.g * 0.6 and x.h < 23
  union all  -- die längste
  select 35, 'longest', format('Deine längste Einheit: %s am %s.', private.h_text(x.minutes), private.day_name(x.lt)), array[x.id]
    from (select * from v order by v.minutes desc, v.at desc limit 1) x where x.minutes >= 90
  union all  -- schlicht, aber wahr
  select 10, 'count', case when x.n = 1 then format('Eine Einheit in vier Wochen, %s Minuten, belegt.', x.m) else format('%s Einheiten in vier Wochen, %s, alle belegt.', x.n, private.h_text(x.m)) end, x.i
    from (select count(*)::int as n, sum(v.minutes)::int as m, array_agg(v.id) as i from v) x where x.n >= 1;
end $$;

-- Erster Satz nach der ersten Einheit, danach höchstens einer pro Sonntag (und nur, wenn es Neues gibt)
create or replace function public.my_sentence()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid()); heute date := (now() at time zone 'Europe/Berlin')::date; per date; r public.sentences; s record; erster boolean;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into r from public.sentences where user_id = me order by period desc limit 1;
  erster := not found;
  per := case when erster then heute else heute - extract(dow from heute)::int end;
  if (erster or (r.period < per and exists (select 1 from public.hours h where h.user_id = me and h.minutes >= 20 and h.started_at > r.created_at)))
     and private.proven_minutes(me) > 0 then
    select * into s from private.true_sentences(me, erster) t
     where erster or t.key not in (select x.key from public.sentences x where x.user_id = me order by x.period desc limit 3) or t.key = 'count'
     order by t.rang desc limit 1;
    if found then
      insert into public.sentences (user_id, period, key, body, hour_ids) values (me, per, s.key, left(s.body, 160), (coalesce(s.ids, '{}'))[1:40])
        on conflict (user_id, period) do nothing;
      select * into r from public.sentences where user_id = me order by period desc limit 1;
    end if;
  end if;
  if r.id is null then return null; end if;
  return jsonb_build_object(
    'neu', case when r.state = 'new' then jsonb_build_object('id', r.id, 'body', r.body, 'hours', r.hour_ids, 'period', r.period) end,
    'getragen', (select jsonb_build_object('id', w.id, 'body', w.body, 'hours', w.hour_ids, 'period', w.period) from public.sentences w where w.user_id = me and w.state = 'worn'));
end $$;

create or replace function public.choose_sentence(p_id uuid, p_wear boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if not exists (select 1 from public.sentences where id = p_id and user_id = me) then raise exception 'sentence not found' using errcode = 'P0002'; end if;
  if p_wear then
    update public.sentences set state = 'past' where user_id = me and state = 'worn' and id <> p_id;
    update public.sentences set state = 'worn' where id = p_id and state <> 'thrown';
  else -- weggeworfen heißt weg: Der Text wird gelöscht
    update public.sentences set state = 'thrown', body = '–', hour_ids = '{}' where id = p_id;
  end if;
end $$;
revoke all on function public.my_sentence(), public.choose_sentence(uuid, boolean) from public, anon;
grant execute on function public.my_sentence(), public.choose_sentence(uuid, boolean) to authenticated;

do $$
declare f text;
begin
  foreach f in array array['is_woman(uuid)', 'hour_json(public.hours)', 'prove_gps(uuid)', 'activities_prove()', 'proven_minutes(uuid)', 'proven_days(uuid)', 'sport_name(text)',
                           'day_name(timestamp)', 'h_text(integer)', 'true_sentences(uuid, boolean)'] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;
