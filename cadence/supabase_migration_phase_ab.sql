-- ════════════════════════════════════════════════════════════════════════════
--  CADENCE / AVRAN · Migration Phase A + B (Schritte 1–7)
--
--  Vorher:    Supabase Dashboard → Database → Backups: Backup ziehen (gibt es nur im Pro-Plan).
--             Zur Sicherheit legt diese Datei zuerst selbst eine Kopie aller Tabellen an (Schema backup_ab, verschwindet nach 30 Tagen).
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
  foreach t in array array['profiles', 'friendships', 'likes', 'matches', 'messages', 'sessions', 'blocks', 'activities', 'clubs', 'club_members', 'status_pings', 'territories', 'territory_claim_log'] loop
    if to_regclass('public.' || t) is null then
      raise exception 'Tabelle public.% fehlt. Bitte zuerst supabase.sql komplett ausführen. Es wurde nichts geändert.', t;
    end if;
  end loop;
end $$;

-- 0b) Sicherung: beim ersten Lauf eine Kopie jeder Tabelle, nicht über die App erreichbar. Ein zweiter Lauf überschreibt sie nicht.
do $$
declare t record;
begin
  if to_regnamespace('backup_ab') is null then
    create schema backup_ab; revoke all on schema backup_ab from public, anon, authenticated;
    for t in select tablename as n from pg_tables where schemaname = 'public' loop execute format('create table backup_ab.%I as table public.%I', t.n, t.n); end loop;
    create table backup_ab.stand as select now() as at;
  end if;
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
  union all  -- ein Fenster im Haus zuerst angemacht
  select 88, 'founder', format('%s, %s Uhr: Vor dir war hier niemand.', (array['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'])[x.win / 24 + 1], x.win % 24),
         coalesce((select array_agg(v.id) from v where private.win_of(v.at) = x.win), '{}')
    from (select f.win from public.founders f where f.user_id = uid and f.founded_at > now() - interval '28 days' order by f.founded_at desc limit 1) x
  union all  -- ein Stammplatz im Haus
  select 75, 'seat', format('%s, %s Uhr gehört dir.', (array['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'])[x.win / 24 + 1], x.win % 24),
         coalesce((select array_agg(v.id) from v where private.win_of(v.at) = x.win), '{}')
    from (select s.win from public.seats s where s.user_id = uid and s.since > now() - interval '28 days' order by s.since desc limit 1) x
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

-- ════════════════════════════════════════════════════════════════════════════
--  PHASE B · Schritt 4: Die offene Hälfte (Ticket als Link)
-- ════════════════════════════════════════════════════════════════════════════
create table if not exists public.halves (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[a-z0-9]{12}$'),
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  sport      text not null check (char_length(sport) between 1 and 24),
  title      text not null default '' check (char_length(title) <= 60),
  place      text not null default '' check (char_length(place) <= 80),   -- sieht erst, wer zugesagt hat
  starts_at  timestamptz not null,
  audience   text not null default 'link' check (audience in ('link', 'circle', 'women', 'city')),
  status     text not null default 'open' check (status in ('open', 'taken', 'off')),
  taker_id   uuid references public.profiles (id) on delete set null,
  guest_name text check (char_length(guest_name) between 1 and 24),
  guest_key  text,                                                          -- Prüfsumme, damit nur der Gast selbst absagen kann
  taken_at   timestamptz,
  off_at     timestamptz,
  off_by     uuid,
  takes      integer not null default 0,
  created_at timestamptz not null default now(),
  check (taker_id is null or taker_id <> owner_id)
);
create index if not exists halves_owner_idx on public.halves (owner_id, starts_at desc);
create index if not exists halves_taker_idx on public.halves (taker_id, starts_at desc) where taker_id is not null;
create index if not exists halves_open_idx on public.halves (starts_at) where status = 'open';
alter table public.halves enable row level security;
revoke all on table public.halves from anon, authenticated;   -- nur über die Funktionen unten

-- Menschen mit mindestens einer belegten Einheit in 4 Wochen im Umkreis (Grundlage für „ab 30 Aktiven“)
create or replace function private.active_near(uid uuid, km double precision default 15)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(distinct h.user_id)::int from public.hours h join public.profiles p on p.id = h.user_id, (select m.lat, m.lng from public.profiles m where m.id = uid) me
   where h.minutes >= 20 and h.started_at > now() - interval '28 days' and me.lat is not null and p.lat is not null
     and 111.2 * sqrt(power(p.lat - me.lat, 2) + power((p.lng - me.lng) * cos(radians(me.lat)), 2)) <= km
$$;

create or replace function private.key_hash(k text)
returns text
language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(k, 'UTF8')), 'hex') $$;

-- Darf diese Person die offene Hälfte sehen und annehmen?
create or replace function private.half_for(h public.halves, me uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when me is null then h.audience in ('link', 'city')
    when h.owner_id = me or h.taker_id = me then true
    when private.is_blocked(h.owner_id, me) then false
    when h.audience = 'circle' then private.are_friends(h.owner_id, me)
    when h.audience = 'women' then private.is_woman(me)
    else true end
$$;

create or replace function private.half_json(h public.halves, me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', h.id, 'code', h.code, 'sport', h.sport, 'title', h.title, 'starts_at', h.starts_at, 'audience', h.audience, 'status', h.status,
    'mine', h.owner_id = me, 'dabei', coalesce(h.taker_id = me, false),
    'von', (select split_part(trim(p.name), ' ', 1) from public.profiles p where p.id = h.owner_id), 'von_id', case when me is not null then h.owner_id end,
    'stadt', (select p.city from public.profiles p where p.id = h.owner_id),
    -- Ort und zweiter Name nur für die beiden selbst
    'place', case when me in (h.owner_id, h.taker_id) then h.place end,
    'mit', case when me in (h.owner_id, h.taker_id) then coalesce((select split_part(trim(p.name), ' ', 1) from public.profiles p where p.id = h.taker_id), h.guest_name) end,
    'mit_id', case when me in (h.owner_id, h.taker_id) then h.taker_id end)
$$;

create or replace function public.create_half(p jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); h public.halves; a text := coalesce(p ->> 'audience', 'link'); w timestamptz := (p ->> 'starts_at')::timestamptz;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if w is null or w < now() + interval '5 minutes' or w > now() + interval '60 days' then raise exception 'bad time' using errcode = 'P0001'; end if;
  if (select count(*) from public.halves x where x.owner_id = me and x.status = 'open' and x.starts_at > now()) >= 5 then raise exception 'too many halves' using errcode = 'P0001'; end if;
  if a = 'women' and not private.is_woman(me) then raise exception 'women only' using errcode = 'P0001'; end if;
  if a = 'city' and private.active_near(me) < 30 then raise exception 'city too small' using errcode = 'P0001'; end if;
  insert into public.halves (code, owner_id, sport, title, place, starts_at, audience)
    values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), me,
            left(coalesce(nullif(trim(p ->> 'sport'), ''), 'other'), 24), left(trim(coalesce(p ->> 'title', '')), 60), left(trim(coalesce(p ->> 'place', '')), 80), w, a)
    returning * into h;
  return private.half_json(h, me);
end $$;

-- Vorschau für jeden mit dem Link, auch ohne Konto: Vorname, Sport, Zeit, Stadt. Sonst nichts.
create or replace function public.half_preview(p_code text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); h public.halves;
begin
  select * into h from public.halves where code = lower(coalesce(p_code, ''));
  if not found or h.starts_at < now() - interval '6 hours' then return null; end if;
  if me is not null and not private.half_for(h, me) and private.is_blocked(h.owner_id, me) then return null; end if;
  return private.half_json(h, me) || jsonb_build_object('darf', private.half_for(h, me) and h.status = 'open' and h.starts_at > now());
end $$;

create or replace function public.take_half(p_code text, p_name text default null, p_key text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); h public.halves; n text := left(regexp_replace(trim(coalesce(p_name, '')), '[<>@/\\0-9[:cntrl:]]', '', 'g'), 24);
begin
  select * into h from public.halves where code = lower(coalesce(p_code, '')) for update;
  if not found or h.starts_at < now() then raise exception 'half gone' using errcode = 'P0002'; end if;
  if h.owner_id = me then raise exception 'own half' using errcode = 'P0001'; end if;
  if h.status = 'taken' and h.taker_id = me then return private.half_json(h, me); end if;
  if h.status <> 'open' or h.takes >= 20 then raise exception 'half taken' using errcode = 'P0001'; end if;
  if not private.half_for(h, me) then raise exception 'half not for you' using errcode = 'P0001'; end if;
  if me is null then -- ohne Konto: Vorname und ein Schlüssel, der nur auf dem Handy des Gasts liegt
    if char_length(n) < 2 or char_length(coalesce(p_key, '')) < 16 then raise exception 'name missing' using errcode = 'P0001'; end if;
    if h.audience = 'city' then raise exception 'half needs account' using errcode = 'P0001'; end if;
    update public.halves set status = 'taken', guest_name = n, guest_key = private.key_hash(p_key), taker_id = null, taken_at = now(), takes = takes + 1 where id = h.id returning * into h;
  else
    -- Fremde aus der Stadtsuche brauchen mindestens eine belegte Einheit
    if h.audience = 'city' and not private.are_friends(h.owner_id, me) and private.proven_days(me) < 1 then raise exception 'half needs proof' using errcode = 'P0001'; end if;
    update public.halves set status = 'taken', taker_id = me, guest_name = null, guest_key = null, taken_at = now(), takes = takes + 1 where id = h.id returning * into h;
  end if;
  return private.half_json(h, me);
end $$;

-- Absagen: Gast (mit Schlüssel), zweite Hälfte oder Besitzer:in. Bis 2 Stunden vorher wird die Hälfte wieder frei.
create or replace function public.leave_half(p_code text, p_key text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); h public.halves;
begin
  select * into h from public.halves where code = lower(coalesce(p_code, '')) for update;
  if not found or h.status = 'off' then return; end if;
  if h.owner_id = me then
    if h.status = 'open' then delete from public.halves where id = h.id;
    else update public.halves set status = 'off', off_at = now(), off_by = me where id = h.id; end if;
  elsif (me is not null and h.taker_id = me) or (h.guest_key is not null and p_key is not null and h.guest_key = private.key_hash(p_key)) then
    if h.starts_at > now() + interval '2 hours' then
      update public.halves set status = 'open', taker_id = null, guest_name = null, guest_key = null, taken_at = null where id = h.id;
    else update public.halves set status = 'off', off_at = now(), off_by = me where id = h.id; end if;
  else raise exception 'not yours' using errcode = '42501'; end if;
end $$;

-- Wer als Gast zugesagt hat und danach ein Konto anlegt, nimmt die Hälfte mit
create or replace function public.claim_half(p_code text, p_key text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); h public.halves;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  update public.halves set taker_id = me, guest_name = null, guest_key = null
   where code = lower(coalesce(p_code, '')) and status = 'taken' and taker_id is null and owner_id <> me
     and guest_key = private.key_hash(coalesce(p_key, '')) and not private.is_blocked(owner_id, me) returning * into h;
  return case when h.id is null then null else private.half_json(h, me) end;
end $$;

-- Aufräumen: läuft nebenbei mit, sobald irgendwer die App öffnet
create or replace function private.tidy()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  -- Vornamen von Gästen ohne Konto verschwinden 7 Tage nach dem Termin
  update public.halves set guest_name = null, guest_key = null where guest_name is not null and starts_at < now() - interval '7 days';
end $$;
revoke all on function private.tidy() from public, anon, authenticated;

-- Meine Hälften, dazu offene von Freund:innen, für Frauen und ab 30 Aktiven aus der Stadt
create or replace function public.my_halves()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.tidy();
  return (with me as (select (select auth.uid()) as id), stadt as (select private.active_near((select id from me)) as n)
  select jsonb_build_object('aktiv', case when (select n from stadt) >= 5 then (select n from stadt) end, 'stadt_offen', (select n from stadt) >= 30,
    'liste', coalesce((select jsonb_agg(private.half_json(h, (select id from me)) order by h.starts_at) from public.halves h, me
       where me.id is not null and h.starts_at > now() - interval '3 hours' and (
         ((h.owner_id = me.id or h.taker_id = me.id) and (h.status <> 'off' or h.off_at > now() - interval '1 day'))
         or (h.status = 'open' and h.starts_at > now() and h.starts_at < now() + interval '14 days' and not private.is_blocked(h.owner_id, me.id) and (
              (h.audience in ('circle', 'link', 'city') and private.are_friends(h.owner_id, me.id))
              or (h.audience = 'women' and private.is_woman(me.id) and private.are_friends(h.owner_id, me.id))
              or (h.audience in ('city', 'women') and (h.audience = 'city' or private.is_woman(me.id)) and (select n from stadt) >= 30
                  and exists (select 1 from public.profiles a, public.profiles b where a.id = h.owner_id and b.id = me.id
                    and 111.2 * sqrt(power(a.lat - b.lat, 2) + power((a.lng - b.lng) * cos(radians(b.lat)), 2)) <= 15)))))), '[]'::jsonb)));
end $$;

-- Beide starten ihre Uhr höchstens 30 Minuten um die verabredete Zeit → „zu zweit belegt“
create or replace function private.prove_partner(uid uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  for r in
    select a.id as a, b.id as b, h.owner_id, h.taker_id from public.halves h
      join public.hours a on a.user_id = h.owner_id and a.minutes >= 20 and a.started_at between h.starts_at - interval '30 minutes' and h.starts_at + interval '30 minutes'
      join public.hours b on b.user_id = h.taker_id and b.minutes >= 20 and b.started_at between h.starts_at - interval '30 minutes' and h.starts_at + interval '30 minutes'
     where h.status = 'taken' and h.taker_id is not null and uid in (h.owner_id, h.taker_id) and h.starts_at > now() - interval '2 days'
  loop
    update public.hours set verification_level = 'partner_verified', partner_id = r.taker_id where id = r.a and verification_level <> 'partner_verified';
    update public.hours set verification_level = 'partner_verified', partner_id = r.owner_id where id = r.b and verification_level <> 'partner_verified';
  end loop;
end $$;
create or replace function private.hours_partner()
returns trigger
language plpgsql security definer set search_path = ''
as $$ begin perform private.prove_partner(new.user_id); return null; end $$;
drop trigger if exists hours_partner on public.hours;
create trigger hours_partner after update of minutes on public.hours
  for each row when (new.minutes >= 20 and pg_trigger_depth() = 0) execute function private.hours_partner();

-- „hält 9 von 10“: die letzten 10 Zusagen. Gehalten = Uhr rund um die verabredete Zeit gestartet und durchgezogen.
-- Kurz vorher selbst abgesagt zählt als nicht gehalten, abgesagt werden dagegen nicht.
create or replace function private.words(uid uuid)
returns table (at timestamptz, kept boolean)
language sql stable security definer set search_path = ''
as $$
  select h.starts_at, h.status = 'taken' and exists (select 1 from public.hours x where x.user_id = uid and x.minutes >= 20 and x.started_at between h.starts_at - interval '30 minutes' and h.starts_at + interval '30 minutes')
    from public.halves h
   where (h.owner_id = uid or h.taker_id = uid) and h.starts_at < now() - interval '45 minutes'
     and (h.status = 'taken' or (h.status = 'off' and h.off_by = uid and h.off_at > h.starts_at - interval '2 hours' and h.taken_at is not null))
$$;
create or replace function private.word_of(uid uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$ select jsonb_build_object('kept', count(*) filter (where w.kept), 'of', count(*)) from (select * from private.words(uid) order by at desc limit 10) w $$;

create or replace function public.my_takt()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('minutes', private.proven_minutes((select auth.uid())), 'days', private.proven_days((select auth.uid())), 'word', private.word_of((select auth.uid())),
    'units', (select count(*) from public.hours h where h.user_id = (select auth.uid()) and h.minutes >= 20),
    'since', (select min(h.started_at) from public.hours h where h.user_id = (select auth.uid()) and h.minutes >= 20))
$$;

-- Wer eine Hälfte teilt, darf sich schreiben (Treffpunkt klären): ab Zusage bis 14 Tage danach
create or replace function private.share_half(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.halves h where h.taker_id is not null and h.taken_at is not null and h.starts_at > now() - interval '14 days'
                       and ((h.owner_id = a and h.taker_id = b) or (h.owner_id = b and h.taker_id = a))) $$;
create or replace function private.can_message(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select a <> b
     and not private.is_blocked(a, b)
     and (exists (select 1 from public.matches m where m.user_a = least(a, b) and m.user_b = greatest(a, b))
          or private.are_friends(a, b)
          or private.share_half(a, b));
$$;

do $$
declare f text;
begin
  foreach f in array array['active_near(uuid, double precision)', 'key_hash(text)', 'half_for(public.halves, uuid)', 'half_json(public.halves, uuid)', 'prove_partner(uuid)', 'hours_partner()', 'words(uuid)', 'word_of(uuid)', 'share_half(uuid, uuid)'] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
end $$;
revoke all on function public.create_half(jsonb), public.half_preview(text), public.take_half(text, text, text), public.leave_half(text, text), public.claim_half(text, text), public.my_halves() from public, anon;
grant execute on function public.create_half(jsonb), public.claim_half(text, text), public.my_halves() to authenticated;
grant execute on function public.half_preview(text), public.take_half(text, text, text), public.leave_half(text, text) to anon, authenticated;

-- ════════════════════════════════════════════════════════════════════════════
--  PHASE B · Schritt 5: Der stille Zweite (7 Tage, Ersatz nach 72 h, gemeinsamer Umschlag)
-- ════════════════════════════════════════════════════════════════════════════
create table if not exists public.seconds (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.profiles (id) on delete cascade,
  user_b     uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at    timestamptz not null default now() + interval '7 days',
  state      text not null default 'live' check (state in ('live', 'done', 'gone')),
  invited    boolean not null default false,            -- über einen Link mitgebracht: Ihr kennt euch
  question   smallint not null,
  word_a     smallint not null, word_b smallint not null,   -- eigenes Wort (Einheiten pro Woche) zu Beginn
  norm_a     integer not null,  norm_b integer not null,    -- eigene normale Woche in Minuten
  answer_a   text check (char_length(answer_a) between 1 and 240),
  answer_b   text check (char_length(answer_b) between 1 and 240),
  seen_a     timestamptz not null default now(), seen_b timestamptz not null default now(),
  kept_a     boolean, kept_b boolean,
  opened_at  timestamptz,
  keep_a     boolean not null default false, keep_b boolean not null default false,
  ack_a      boolean not null default false, ack_b boolean not null default false,
  banned     boolean not null default false,            -- gemeldet: Dieses Paar trifft sich nie wieder
  check (user_a <> user_b)
);
create index if not exists seconds_a_idx on public.seconds (user_a, started_at desc);
create index if not exists seconds_b_idx on public.seconds (user_b, started_at desc);
create table if not exists public.second_queue (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table public.seconds enable row level security;
alter table public.second_queue enable row level security;
revoke all on table public.seconds, public.second_queue from anon, authenticated;   -- niemand kann nachsehen, wer der Zweite ist

create or replace function private.second_question(n integer)
returns text
language sql immutable set search_path = ''
as $$ select (array[
  'Was hat dich diese Woche fast vom Training abgehalten?',
  'Wofür trainierst du wirklich?',
  'Welcher Satz im Kopf hilft dir, wenn es schwer wird?',
  'Was hättest du vor einem Jahr nicht geglaubt?',
  'Was machst du direkt nach dem Training als Erstes?',
  'Wann hast du zuletzt weitergemacht, obwohl aufhören leichter war?',
  'Wem würdest du gern mal zeigen, was du kannst?',
  'Was hörst du beim Training, und würdest du es zugeben?',
  'Welche Einheit hast du nie vergessen?',
  'Worauf bist du stolz, ohne darüber zu reden?'])[1 + mod(n, 10)] $$;

create or replace function private.word_goal(uid uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select least(greatest(coalesce((select round(case when jsonb_typeof(p.goal -> 'wort') = 'number' then (p.goal ->> 'wort')::numeric
           when p.goal ->> 'type' = 'sessions' and jsonb_typeof(p.goal -> 'value') = 'number' then (p.goal ->> 'value')::numeric end)::int from public.profiles p where p.id = uid), 3), 1), 7)
$$;
create or replace function private.span(uid uuid, von timestamptz, bis timestamptz, out units integer, out minutes integer)
language sql stable security definer set search_path = ''
as $$ select count(*)::int, coalesce(sum(h.minutes), 0)::int from public.hours h where h.user_id = uid and h.minutes >= 20 and h.started_at >= von and h.started_at < bis $$;
-- Eigene normale Woche: Schnitt der 4 Wochen davor. Wer neu ist, wird am eigenen Wort gemessen.
create or replace function private.norm_minutes(uid uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select greatest(60, case when (select min(h.started_at) from public.hours h where h.user_id = uid and h.minutes >= 20) > now() - interval '14 days' or s.minutes = 0
                           then private.word_goal(uid) * 45 else s.minutes / 4 end)
    from private.span(uid, now() - interval '28 days', now()) s
$$;
-- Je kleiner, desto besser: Ideal ist, wenn jeder in genau einer Sache 20 bis 70 % vorn liegt (öfter gegen länger)
create or replace function private.second_fit(a uuid, b uuid)
returns numeric
language sql stable security definer set search_path = ''
as $$
  with x as (select greatest(s.units, 1)::numeric as u, greatest(s.minutes, 20)::numeric as m from private.span(a, now() - interval '28 days', now()) s),
       y as (select greatest(s.units, 1)::numeric as u, greatest(s.minutes, 20)::numeric as m from private.span(b, now() - interval '28 days', now()) s)
  select case when (x.u / y.u between 1.2 and 1.7 and y.m / x.m between 1.2 and 1.7) or (y.u / x.u between 1.2 and 1.7 and x.m / y.m between 1.2 and 1.7) then 0 else 1 end
         + abs(ln(x.u / y.u)) + abs(ln(x.m / y.m)) from x, y
$$;
create or replace function private.second_start(a uuid, b uuid, frage integer, mitgebracht boolean)
returns uuid
language sql security definer set search_path = ''
as $$
  insert into public.seconds (user_a, user_b, question, invited, word_a, word_b, norm_a, norm_b)
  values (a, b, mod(frage, 10), mitgebracht, private.word_goal(a), private.word_goal(b), private.norm_minutes(a), private.norm_minutes(b)) returning id
$$;
-- Woche vorbei: Der Umschlag öffnet sich nur, wenn beide ihr Wort gehalten und beide geantwortet haben
create or replace function private.second_finish(pid uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare p public.seconds; a integer; b integer; auf boolean;
begin
  select * into p from public.seconds where id = pid and state = 'live' and ends_at <= now() for update;
  if not found then return; end if;
  select s.units into a from private.span(p.user_a, p.started_at, p.ends_at) s; select s.units into b from private.span(p.user_b, p.started_at, p.ends_at) s;
  auf := a >= p.word_a and b >= p.word_b and p.answer_a is not null and p.answer_b is not null;
  update public.seconds set state = 'done', kept_a = a >= p.word_a, kept_b = b >= p.word_b, opened_at = case when auf then now() end,
    answer_a = case when auf then answer_a end, answer_b = case when auf then answer_b end where id = pid;
end $$;

create or replace function private.second_side(p public.seconds, uid uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('units', r.units, 'minutes', r.minutes, 'word', case when p.user_a = uid then p.word_a else p.word_b end,
    'prozent', least(130, round(100.0 * r.minutes / case when p.user_a = uid then p.norm_a else p.norm_b end)),
    'min7', w.minutes, 'units7', w.units, 'sealed', (case when p.user_a = uid then p.answer_a else p.answer_b end) is not null)
    from private.span(uid, p.started_at, p.ends_at) r, private.span(uid, now() - interval '7 days', now()) w
$$;

create or replace function public.my_second()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid()); an boolean; p public.seconds; l public.seconds; d public.seconds; o uuid; k uuid; alt text; frage integer; grund text;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  perform private.tidy();
  perform pg_advisory_xact_lock(hashtext('cadence.second'));
  select coalesce((select t.rival_on from public.takt_prefs t where t.user_id = me), true) into an;
  perform private.second_finish(s.id) from public.seconds s where s.state = 'live' and s.ends_at <= now() and me in (s.user_a, s.user_b);
  select * into p from public.seconds s where s.state = 'live' and me in (s.user_a, s.user_b) order by s.started_at desc limit 1;
  if p.id is not null then
    o := case when p.user_a = me then p.user_b else p.user_a end;
    update public.seconds set seen_a = case when user_a = me then now() else seen_a end, seen_b = case when user_b = me then now() else seen_b end where id = p.id;
    if not an or private.is_blocked(me, o) then
      update public.seconds set state = 'gone', answer_a = null, answer_b = null where id = p.id; p := null;
    -- 72 Stunden weder in der App noch im Training: Du bekommst einen neuen Zweiten, deine Antwort nimmst du mit
    elsif not p.invited and greatest(case when p.user_a = o then p.seen_a else p.seen_b end, (select max(coalesce(h.ended_at, h.started_at)) from public.hours h where h.user_id = o)) < now() - interval '72 hours' then
      alt := case when p.user_a = me then p.answer_a else p.answer_b end; frage := p.question;
      update public.seconds set state = 'gone', answer_a = null, answer_b = null where id = p.id; p := null; grund := 'ersatz';
    end if;
  end if;
  if p.id is null and an then
    if not exists (select 1 from public.hours h where h.user_id = me and h.minutes >= 20 and h.started_at > now() - interval '14 days') then grund := 'erst_trainieren';
    else
      insert into public.second_queue (user_id) values (me) on conflict (user_id) do update set seen_at = now();
      select q.user_id into k from public.second_queue q
       where q.user_id <> me and q.seen_at > now() - interval '72 hours' and not private.is_blocked(q.user_id, me) and not private.are_friends(q.user_id, me)
         and coalesce((select t.rival_on from public.takt_prefs t where t.user_id = q.user_id), true)
         and (not coalesce((select t.rival_women from public.takt_prefs t where t.user_id = me), false) or private.is_woman(q.user_id))
         and (not coalesce((select t.rival_women from public.takt_prefs t where t.user_id = q.user_id), false) or private.is_woman(me))
         and exists (select 1 from public.hours h where h.user_id = q.user_id and h.minutes >= 20 and h.started_at > now() - interval '14 days')
         and not exists (select 1 from public.seconds s where s.state = 'live' and q.user_id in (s.user_a, s.user_b))
         and not exists (select 1 from public.seconds s where (s.banned or s.started_at > now() - interval '60 days') and least(s.user_a, s.user_b) = least(q.user_id, me) and greatest(s.user_a, s.user_b) = greatest(q.user_id, me))
       order by private.second_fit(me, q.user_id), q.seen_at limit 1;
      if k is null then grund := coalesce(grund, 'wartet');
      else
        o := private.second_start(me, k, coalesce(frage, extract(week from now())::int), false);
        select * into p from public.seconds where id = o;
        if alt is not null then update public.seconds set answer_a = alt where id = p.id returning * into p; end if;
        delete from public.second_queue where user_id in (me, k);
      end if;
    end if;
  end if;
  if not an then delete from public.second_queue where user_id = me; end if;
  if p.id is not null then select * into p from public.seconds where id = p.id; o := case when p.user_a = me then p.user_b else p.user_a end; end if;
  -- letzte fertige Runde, bis sie weggelegt ist
  select * into l from public.seconds s where s.state = 'done' and ((s.user_a = me and not s.ack_a) or (s.user_b = me and not s.ack_b)) and s.ends_at > now() - interval '14 days' order by s.ends_at desc limit 1;
  return jsonb_build_object('an', an, 'grund', case when p.id is null then grund end, 'neu', grund = 'ersatz' and p.id is not null,
    'jetzt', case when p.id is not null then jsonb_build_object('id', p.id, 'seit', p.started_at, 'bis', p.ends_at, 'frage', private.second_question(p.question), 'antwort', case when p.user_a = me then p.answer_a else p.answer_b end,
      'ich', private.second_side(p, me), 'andere', private.second_side(p, o), 'laeuft', exists (select 1 from public.hours h where h.user_id = o and h.ended_at is null and h.started_at > now() - interval '4 hours'),
      'name', case when p.invited then (select split_part(trim(x.name), ' ', 1) from public.profiles x where x.id = o) end) end,
    'letzte', case when l.id is not null then jsonb_build_object('id', l.id, 'frage', private.second_question(l.question), 'gehalten', case when l.user_a = me then l.kept_a else l.kept_b end,
      'offen', l.opened_at is not null and l.opened_at > now() - interval '7 days', 'ich', private.second_side(l, me),
      'antwort', case when l.user_a = me then l.answer_a else l.answer_b end,
      'andere_antwort', case when l.opened_at > now() - interval '7 days' then case when l.user_a = me then l.answer_b else l.answer_a end end,
      'name', case when l.opened_at > now() - interval '7 days' then (select split_part(trim(x.name), ' ', 1) from public.profiles x where x.id = case when l.user_a = me then l.user_b else l.user_a end) end,
      'gefragt', case when l.user_a = me then l.keep_a else l.keep_b end,
      'peer', case when l.keep_a and l.keep_b then case when l.user_a = me then l.user_b else l.user_a end end) end);
end $$;

-- Versiegeln, ändern oder zurückziehen (leer = zurückziehen). Keine Adressen, Nummern oder Namen aus anderen Netzwerken.
create or replace function public.seal_second(p_id uuid, p_text text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); x text := nullif(left(regexp_replace(trim(coalesce(p_text, '')), '[[:space:]]+', ' ', 'g'), 240), '');
begin
  if x ~* '(https?:|www\.|@|\.(de|com|net|org|me|io)\M|\d[\d /-]{5,}|insta|snap|telegram|whatsapp|tiktok)' then raise exception 'no contacts' using errcode = 'P0001'; end if;
  update public.seconds set answer_a = case when user_a = me then x else answer_a end, answer_b = case when user_b = me then x else answer_b end
   where id = p_id and me in (user_a, user_b) and (state = 'live' and ends_at > now() or (state = 'done' and x is null));
  if not found then raise exception 'second gone' using errcode = 'P0002'; end if;
end $$;

-- In Kontakt bleiben: erst wenn beide wollen, werdet ihr Freund:innen
create or replace function public.keep_second(p_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); p public.seconds;
begin
  update public.seconds set keep_a = keep_a or user_a = me, keep_b = keep_b or user_b = me where id = p_id and me in (user_a, user_b) and opened_at > now() - interval '7 days' returning * into p;
  if not found then raise exception 'second gone' using errcode = 'P0002'; end if;
  if not (p.keep_a and p.keep_b) or private.is_blocked(p.user_a, p.user_b) then return false; end if;
  update public.friendships set status = 'accepted' where least(requester_id, addressee_id) = least(p.user_a, p.user_b) and greatest(requester_id, addressee_id) = greatest(p.user_a, p.user_b);
  if not found then insert into public.friendships (requester_id, addressee_id, status) values (p.user_a, p.user_b, 'accepted'); end if;
  return true;
end $$;

create or replace function public.ack_second(p_id uuid)
returns void
language sql security definer set search_path = ''
as $$ update public.seconds set ack_a = ack_a or user_a = (select auth.uid()), ack_b = ack_b or user_b = (select auth.uid()) where id = p_id and (select auth.uid()) in (user_a, user_b) and state = 'done' $$;

-- Melden: Du erfährst nie, wer es war. Das Paar endet sofort und trifft sich nicht wieder.
create or replace function public.report_second(p_id uuid, p_reason text default 'abuse')
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); p public.seconds; o uuid;
begin
  select * into p from public.seconds where id = p_id and me in (user_a, user_b); if not found then raise exception 'second gone' using errcode = 'P0002'; end if;
  o := case when p.user_a = me then p.user_b else p.user_a end;
  insert into public.reports (reporter_id, reported_id, reason, details) values (me, o, case when p_reason in ('fake', 'spam', 'abuse') then p_reason else 'abuse' end,
    left('Stiller Zweiter: ' || coalesce(case when p.user_a = me then p.answer_b else p.answer_a end, ''), 500));
  -- Bewusst kein Eintrag in der Blockierliste: Sie würde verraten, wer es war
  update public.seconds set banned = true, state = case when state = 'live' then 'gone' else state end, answer_a = null, answer_b = null, opened_at = null, ack_a = true, ack_b = true where id = p_id;
end $$;

-- Jemanden mitbringen: Der Duell-Link macht euch zu Freund:innen und für 7 Tage zu Zweiten (alte Duell-Links funktionieren weiter)
create or replace function public.accept_second(p_code text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); v public.duel_invites;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('cadence.second'));
  select * into v from public.duel_invites where code = lower(btrim(p_code)) for update;
  if not found or private.is_blocked(v.inviter_id, me) then raise exception 'invite not found' using errcode = 'P0002'; end if;
  if v.inviter_id = me then raise exception 'own invite' using errcode = 'P0001'; end if;
  if v.redeemed_by is not null and v.redeemed_by <> me then raise exception 'invite already used' using errcode = 'P0001'; end if;
  if v.expires_at < now() then raise exception 'invite expired' using errcode = 'P0001'; end if;
  update public.friendships set status = 'accepted' where least(requester_id, addressee_id) = least(v.inviter_id, me) and greatest(requester_id, addressee_id) = greatest(v.inviter_id, me);
  if not found then insert into public.friendships (requester_id, addressee_id, status) values (v.inviter_id, me, 'accepted'); end if;
  if v.redeemed_by is null then
    update public.seconds set state = 'gone', answer_a = null, answer_b = null where state = 'live' and (me in (user_a, user_b) or v.inviter_id in (user_a, user_b));
    perform private.second_start(v.inviter_id, me, extract(week from now())::int, true);
    delete from public.second_queue where user_id in (me, v.inviter_id);
    update public.duel_invites set redeemed_by = me, redeemed_at = now() where code = v.code;
  end if;
  return true;
end $$;

create or replace function private.tidy()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  -- Vornamen von Gästen ohne Konto verschwinden 7 Tage nach dem Termin
  update public.halves set guest_name = null, guest_key = null where guest_name is not null and starts_at < now() - interval '7 days';
  -- Geöffnete Umschläge verschwinden nach 7 Tagen, liegen gebliebene Runden nach 30 Tagen samt Paarung
  update public.seconds set answer_a = null, answer_b = null where opened_at < now() - interval '7 days' and (answer_a is not null or answer_b is not null);
  update public.seconds set state = 'gone', answer_a = null, answer_b = null where state = 'live' and ends_at < now() - interval '14 days';
  delete from public.second_queue where seen_at < now() - interval '7 days';
end $$;

do $$
declare f text;
begin
  foreach f in array array['tidy()', 'second_question(integer)', 'word_goal(uuid)', 'span(uuid, timestamptz, timestamptz)', 'norm_minutes(uuid)', 'second_fit(uuid, uuid)', 'second_start(uuid, uuid, integer, boolean)', 'second_finish(uuid)', 'second_side(public.seconds, uuid)'] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
end $$;
revoke all on function public.my_second(), public.seal_second(uuid, text), public.keep_second(uuid), public.ack_second(uuid), public.report_second(uuid, text), public.accept_second(text) from public, anon;
grant execute on function public.my_second(), public.seal_second(uuid, text), public.keep_second(uuid), public.ack_second(uuid), public.report_second(uuid, text), public.accept_second(text) to authenticated;

-- ════════════════════════════════════════════════════════════════════════════
--  PHASE B · Schritt 6: Dating hinter der Wand, Tür in drei Stufen, die erste Stunde
-- ════════════════════════════════════════════════════════════════════════════

-- B6.1) Wer du bist und wen du sehen willst. „seeks“ liest niemand außer dem Server.
alter table public.dating_profiles add column if not exists gender text;
alter table public.dating_profiles add column if not exists seeks text[] not null default '{}';
alter table public.dating_profiles drop constraint if exists dating_gender_check;
alter table public.dating_profiles add constraint dating_gender_check check (gender in ('w', 'm', 'd') and seeks <@ array['w', 'm', 'd']);
grant insert (gender, seeks) on table public.dating_profiles to authenticated;
grant update (gender, seeks) on table public.dating_profiles to authenticated;

-- Die Wand: Auch wer datet, kann die Liste nicht abfragen. Andere Menschen kommen nur über dating_people().
drop policy if exists "dating_see" on public.dating_profiles;
create policy "dating_see" on public.dating_profiles for select to authenticated using (user_id = (select auth.uid()));
-- Stufe 1 der Tür: Eintragen geht erst mit einer belegten Einheit
grant execute on function private.proven_days(uuid) to authenticated;
drop policy if exists "dating_join" on public.dating_profiles;
create policy "dating_join" on public.dating_profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and private.proven_days((select auth.uid())) >= 1);

create table if not exists public.date_offers (
  id          uuid primary key default gen_random_uuid(),
  from_user   uuid not null references public.profiles (id) on delete cascade,
  to_user     uuid not null references public.profiles (id) on delete cascade,
  starts_at   timestamptz not null,
  status      text not null default 'open' check (status in ('open', 'yes', 'no', 'gone')),
  created_at  timestamptz not null default now(),
  answered_at timestamptz,
  here_from   timestamptz, here_to timestamptz,                 -- Start-Ritual: „Ich bin da“
  hour_from   uuid references public.hours (id) on delete set null,
  hour_to     uuid references public.hours (id) on delete set null,
  seen_from   boolean not null default false, seen_to boolean not null default false,  -- gemeinsamer Rückblick angesehen
  gone_by     uuid, gone_at timestamptz,
  check (from_user <> to_user)
);
create unique index if not exists date_offers_pair on public.date_offers (least(from_user, to_user), greatest(from_user, to_user)) where status in ('open', 'yes');
create index if not exists date_offers_to_idx on public.date_offers (to_user, created_at desc);
create index if not exists date_offers_from_idx on public.date_offers (from_user, created_at desc);
alter table public.date_offers enable row level security;
revoke all on table public.date_offers from anon, authenticated;   -- nur über die Funktionen unten

-- B6.2) Regeln der Tür
create or replace function private.offer_live(o public.date_offers)
returns boolean
language sql stable set search_path = ''
as $$ select o.status in ('open', 'no') and o.starts_at > now() and o.created_at > now() - interval '72 hours' $$;   -- ein Angebot gilt 3 Tage

-- Drin ist nur, wer beide Angaben selbst gemacht hat und volljährig ist. Alte Einträge ohne Angaben bleiben unsichtbar, bis der Mensch sie ergänzt.
create or replace function private.in_dating(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.dating_profiles d join public.profiles p on p.id = d.user_id where d.user_id = uid and not d.paused and d.gender is not null and cardinality(d.seeks) > 0 and p.age >= 18) $$;

create or replace function private.dating_fits(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.in_dating(a) and private.in_dating(b) and not private.is_blocked(a, b)
     and exists (select 1 from public.dating_profiles x, public.dating_profiles y where x.user_id = a and y.user_id = b and y.gender = any (x.seeks) and x.gender = any (y.seeks))
$$;

create or replace function private.first_name(uid uuid)
returns text
language sql stable security definer set search_path = ''
as $$ select split_part(trim(p.name), ' ', 1) from public.profiles p where p.id = uid $$;

-- Was andere im Date-Bereich sehen: Foto, Vorname, Alter, Stadt, Sport, belegte Zahlen. Kein Prozentwert, keine genaue Entfernung, keine Trainingszeiten.
create or replace function private.date_card(uid uuid, me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', p.id, 'name', private.first_name(uid), 'age', p.age, 'city', p.city, 'photos', to_jsonb(p.photos), 'sports', to_jsonb(p.sports),
    'prompts', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select jsonb_array_elements(d.prompts) x union all select jsonb_array_elements(case when jsonb_typeof(p.prompts) = 'array' then p.prompts else '[]'::jsonb end)) q where char_length(coalesce(x ->> 'a', '')) > 1),
    'minutes', private.proven_minutes(uid), 'min7', w.minutes, 'units7', w.units, 'word', private.word_of(uid), 'offen', private.proven_days(uid) >= 3,
    -- Nur Sätze ohne Tag und Uhrzeit: Niemand soll daraus lesen, wann du trainierst
    'satz', (select s.body from public.sentences s where s.user_id = uid and s.state = 'worn' and s.key in ('back', 'together', 'sports', 'more', 'count')),
    'nah', case when m.lat is null or p.lat is null then null else (case when k.km <= 10 then 10 when k.km <= 25 then 25 when k.km <= 60 then 60 else 100 end) end)
    from public.profiles p left join public.dating_profiles d on d.user_id = p.id, (select x.lat, x.lng from public.profiles x where x.id = me) m, private.span(uid, now() - interval '7 days', now()) w,
         lateral (select 111.2 * sqrt(power(p.lat - m.lat, 2) + power((p.lng - m.lng) * cos(radians(m.lat)), 2)) as km) k
   where p.id = uid
$$;

create or replace function public.dating_people(p_km integer default 60)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); lt double precision; lg double precision; g text; s text[];
begin
  if me is null or not private.in_dating(me) or private.proven_days(me) < 1 then return '[]'::jsonb; end if;   -- Stufe 1: Gesichter erst nach einer belegten Einheit
  select p.lat, p.lng into lt, lg from public.profiles p where p.id = me; select d.gender, d.seeks into g, s from public.dating_profiles d where d.user_id = me;
  return coalesce((select jsonb_agg(private.date_card(q.user_id, me) order by q.r) from (
    select c.user_id, private.second_fit(me, c.user_id) + case when c.km is null then 2 else least(c.km, 200) / 40.0 end as r
      from (  -- erst die billigen Bedingungen, dann höchstens 400 Menschen genau prüfen
        select d.user_id, k.km from public.dating_profiles d join public.profiles p on p.id = d.user_id,
               lateral (select 111.2 * sqrt(power(p.lat - lt, 2) + power((p.lng - lg) * cos(radians(lt)), 2)) as km) k
         where d.user_id <> me and not d.hidden and d.gender = any (s) and g = any (d.seeks) and (k.km is null or k.km <= least(greatest(coalesce(p_km, 60), 5), 500))
         order by k.km limit 400) c
     where private.dating_fits(me, c.user_id) and private.proven_days(c.user_id) >= 1
       and not exists (select 1 from public.date_offers o where least(o.from_user, o.to_user) = least(me, c.user_id) and greatest(o.from_user, o.to_user) = greatest(me, c.user_id) and (o.status = 'yes' or private.offer_live(o) or (o.status in ('no', 'gone') and o.created_at > now() - interval '60 days')))
     order by r limit 40) q), '[]'::jsonb);
end $$;

-- Tag 1: nur eine Zahl, und auch die erst ab 5 Menschen
create or replace function public.dating_preview()
returns integer
language sql stable security definer set search_path = ''
as $$ select case when (select auth.uid()) is null then null else (select case when count(*) >= 5 then count(*)::int end from public.dating_profiles d where private.in_dating(d.user_id) and not d.hidden and d.user_id <> (select auth.uid()) and private.proven_days(d.user_id) >= 1) end $$;

-- B6.3) Eine Stunde anbieten. Höchstens 3 offene Angebote.
create or replace function public.offer_date(p_to uuid, p_at timestamptz)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r uuid; alt public.date_offers;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if private.proven_days(me) < 3 then raise exception 'door closed' using errcode = 'P0001'; end if;                    -- Stufe 2
  if p_to is null or p_to = me or not private.dating_fits(me, p_to) or private.proven_days(p_to) < 3 then raise exception 'not possible' using errcode = 'P0001'; end if;
  if p_at is null or p_at < now() + interval '15 minutes' or p_at > now() + interval '14 days' then raise exception 'bad time' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('cadence.date'));
  -- abgelaufene Angebote dieses Paars machen Platz
  update public.date_offers o set status = 'gone' where o.status = 'open' and least(o.from_user, o.to_user) = least(me, p_to) and greatest(o.from_user, o.to_user) = greatest(me, p_to) and not private.offer_live(o);
  select * into alt from public.date_offers o where o.status in ('open', 'yes') and least(o.from_user, o.to_user) = least(me, p_to) and greatest(o.from_user, o.to_user) = greatest(me, p_to);
  if alt.status = 'yes' then raise exception 'already dated' using errcode = 'P0001'; end if;
  if (select count(*) from public.date_offers o where o.from_user = me and private.offer_live(o) and o.id is distinct from alt.id) >= 3 then raise exception 'too many offers' using errcode = 'P0001'; end if;
  if alt.id is not null then  -- Gegenvorschlag: andere Zeit, jetzt liegt der Ball drüben
    update public.date_offers set from_user = me, to_user = p_to, starts_at = p_at, created_at = now() where id = alt.id returning id into r;
  else insert into public.date_offers (from_user, to_user, starts_at) values (me, p_to, p_at) returning id into r; end if;
  return r;
end $$;

create or replace function public.answer_date(p_id uuid, p_yes boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); o public.date_offers;
begin
  select * into o from public.date_offers where id = p_id and to_user = me and status = 'open' for update;
  if not found or not private.offer_live(o) then raise exception 'offer gone' using errcode = 'P0002'; end if;
  if p_yes and (private.proven_days(me) < 3 or not private.dating_fits(me, o.from_user)) then raise exception 'door closed' using errcode = 'P0001'; end if;
  update public.date_offers set status = case when p_yes then 'yes' else 'no' end, answered_at = now() where id = o.id;
end $$;

-- Beenden: jederzeit, ohne Grund. Kurz vor der Stunde zählt es als nicht gehaltenes Wort.
create or replace function public.leave_date(p_id uuid)
returns void
language sql security definer set search_path = ''
as $$ update public.date_offers set status = 'gone', gone_by = (select auth.uid()), gone_at = now() where id = p_id and (select auth.uid()) in (from_user, to_user) and status in ('open', 'yes') $$;

-- B6.4) Die erste Stunde: gemeinsam einchecken, Handy weg, jeder trainiert in seinem Studio, gemeinsamer Rückblick
create or replace function public.date_here(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  update public.date_offers set here_from = case when from_user = me then coalesce(here_from, now()) else here_from end, here_to = case when to_user = me then coalesce(here_to, now()) else here_to end
   where id = p_id and me in (from_user, to_user) and status = 'yes' and starts_at between now() - interval '90 minutes' and now() + interval '30 minutes';
  if not found then raise exception 'not now' using errcode = 'P0001'; end if;
end $$;
create or replace function public.date_go(p_id uuid, p_sport text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); h jsonb;
begin
  if not exists (select 1 from public.date_offers where id = p_id and me in (from_user, to_user) and status = 'yes' and (case when from_user = me then here_from else here_to end) is not null) then raise exception 'not now' using errcode = 'P0001'; end if;
  h := public.start_hour(p_sport);
  update public.date_offers set hour_from = case when from_user = me then (h ->> 'id')::uuid else hour_from end, hour_to = case when to_user = me then (h ->> 'id')::uuid else hour_to end where id = p_id;
  return h;
end $$;
create or replace function public.date_seen(p_id uuid)
returns void
language sql security definer set search_path = ''
as $$ update public.date_offers set seen_from = seen_from or from_user = (select auth.uid()), seen_to = seen_to or to_user = (select auth.uid()) where id = p_id and (select auth.uid()) in (from_user, to_user) $$;

create or replace function private.hour_done(h uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.hours x where x.id = h and x.ended_at is not null and x.minutes >= 20) $$;
-- Der Chat öffnet sich nach der ersten Stunde, spätestens 48 Stunden nach dem beidseitigen Ja. Danach läuft nie wieder eine Uhr.
create or replace function private.date_chat(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.date_offers o where o.status = 'yes' and ((o.from_user = a and o.to_user = b) or (o.from_user = b and o.to_user = a))
    and (o.answered_at < now() - interval '48 hours' or (private.hour_done(o.hour_from) and private.hour_done(o.hour_to))))
$$;

create or replace function private.hour_side(h uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$ select jsonb_build_object('minutes', x.minutes, 'effort', x.effort, 'sport', x.sport, 'laeuft', x.ended_at is null, 'start', x.started_at) from public.hours x where x.id = h $$;

create or replace function public.my_dates()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); tage integer;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  perform private.tidy(); tage := private.proven_days(me);
  return jsonb_build_object('tage', tage, 'stufe', case when tage >= 3 then 2 when tage >= 1 then 1 else 0 end, 'drin', private.in_dating(me), 'vorschau', public.dating_preview(),
    'offene', (select count(*) from public.date_offers o where o.from_user = me and private.offer_live(o)),
    'ich', (select jsonb_build_object('gender', d.gender, 'seeks', to_jsonb(d.seeks), 'hidden', d.hidden, 'prompts', d.prompts) from public.dating_profiles d where d.user_id = me),
    -- offene Chats aus Dates bleiben den beiden als Kontakt, auch wenn jemand Dating ausschaltet
    'kontakte', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', private.first_name(x.id), 'at', o.answered_at)) from public.date_offers o, lateral (select case when o.from_user = me then o.to_user else o.from_user end as id) x
       where me in (o.from_user, o.to_user) and o.status = 'yes' and private.date_chat(me, x.id) and not private.is_blocked(me, x.id)), '[]'::jsonb),
    'liste', case when not private.in_dating(me) then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'von_mir', o.from_user = me, 'at', o.starts_at,
        -- Eine Absage zeigen wir nicht als Absage: Das Angebot läuft einfach aus
        'status', case when o.status = 'no' then 'open' else o.status end, 'mensch', private.date_card(x.id, me),
        'ja_seit', o.answered_at, 'chat', o.status = 'yes' and private.date_chat(me, x.id), 'chat_ab', case when o.status = 'yes' then o.answered_at + interval '48 hours' end,
        'ich_da', (case when o.from_user = me then o.here_from else o.here_to end) is not null, 'andere_da', (case when o.from_user = me then o.here_to else o.here_from end) is not null,
        'meine_stunde', private.hour_side(case when o.from_user = me then o.hour_from else o.hour_to end), 'andere_stunde', private.hour_side(case when o.from_user = me then o.hour_to else o.hour_from end),
        'gesehen', case when o.from_user = me then o.seen_from else o.seen_to end) order by o.status = 'yes' desc, o.starts_at)
      from public.date_offers o, lateral (select case when o.from_user = me then o.to_user else o.from_user end as id) x
     where me in (o.from_user, o.to_user) and not private.is_blocked(me, x.id) and private.in_dating(x.id) and (o.status = 'yes' or (o.status = 'open' and private.offer_live(o)) or (o.status = 'no' and o.from_user = me and private.offer_live(o)))), '[]'::jsonb) end);
end $$;

-- B6.5) Schreiben: Freund:innen, alte Matches, geteilte Hälfte oder Date nach der ersten Stunde
create or replace function private.can_message(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select a <> b
     and not private.is_blocked(a, b)
     and (exists (select 1 from public.matches m where m.user_a = least(a, b) and m.user_b = greatest(a, b))
          or private.are_friends(a, b)
          or private.share_half(a, b)
          or private.date_chat(a, b));
$$;

-- Auch ein Date ist ein Wort
create or replace function private.words(uid uuid)
returns table (at timestamptz, kept boolean)
language sql stable security definer set search_path = ''
as $$
  with k as (
    select h.starts_at as at, h.status = 'taken' as gilt from public.halves h
     where (h.owner_id = uid or h.taker_id = uid) and (h.status = 'taken' or (h.status = 'off' and h.off_by = uid and h.off_at > h.starts_at - interval '2 hours' and h.taken_at is not null))
    union all
    select o.starts_at, o.status = 'yes' from public.date_offers o
     where uid in (o.from_user, o.to_user) and (o.status = 'yes' or (o.status = 'gone' and o.gone_by = uid and o.answered_at is not null and o.gone_at between o.starts_at - interval '2 hours' and o.starts_at))
  )
  select k.at, k.gilt and exists (select 1 from public.hours x where x.user_id = uid and x.minutes >= 20 and x.started_at between k.at - interval '30 minutes' and k.at + interval '30 minutes')
    from k where k.at < now() - interval '45 minutes'
$$;
create or replace function private.prove_partner(uid uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  for r in
    select a.id as a, b.id as b, v.u1, v.u2 from (
        select h.owner_id as u1, h.taker_id as u2, h.starts_at from public.halves h where h.status = 'taken' and h.taker_id is not null and uid in (h.owner_id, h.taker_id)
        union all select o.from_user, o.to_user, o.starts_at from public.date_offers o where o.status = 'yes' and uid in (o.from_user, o.to_user)) v
      join public.hours a on a.user_id = v.u1 and a.minutes >= 20 and a.started_at between v.starts_at - interval '30 minutes' and v.starts_at + interval '30 minutes'
      join public.hours b on b.user_id = v.u2 and b.minutes >= 20 and b.started_at between v.starts_at - interval '30 minutes' and v.starts_at + interval '30 minutes'
     where v.starts_at > now() - interval '2 days'
  loop
    update public.hours set verification_level = 'partner_verified', partner_id = r.u2 where id = r.a and verification_level <> 'partner_verified';
    update public.hours set verification_level = 'partner_verified', partner_id = r.u1 where id = r.b and verification_level <> 'partner_verified';
  end loop;
end $$;

create or replace function private.tidy()
returns void
language plpgsql security definer set search_path = ''
as $$
declare alt boolean;
begin
  -- Vornamen von Gästen ohne Konto verschwinden 7 Tage nach dem Termin
  update public.halves set guest_name = null, guest_key = null where guest_name is not null and starts_at < now() - interval '7 days';
  -- Geöffnete Umschläge verschwinden nach 7 Tagen, liegen gebliebene Runden nach 30 Tagen samt Paarung
  update public.seconds set answer_a = null, answer_b = null where opened_at < now() - interval '7 days' and (answer_a is not null or answer_b is not null);
  update public.seconds set state = 'gone', answer_a = null, answer_b = null where state = 'live' and ends_at < now() - interval '14 days';
  delete from public.second_queue where seen_at < now() - interval '7 days';
  -- Nicht angenommene Angebote verschwinden nach 60 Tagen ganz
  delete from public.date_offers where status in ('open', 'no', 'gone') and created_at < now() - interval '60 days';
  -- Die Sicherung der Migration enthält persönliche Daten und verschwindet nach 30 Tagen
  if to_regclass('backup_ab.stand') is not null then
    execute 'select exists (select 1 from backup_ab.stand where at < now() - interval ''30 days'')' into alt;
    if alt then drop schema backup_ab cascade; end if;
  end if;
end $$;

-- Wer Dating ausschaltet, verschwindet sofort: offene Angebote enden, bestehende Chats bleiben den beiden als Kontakt erhalten
create or replace function private.dating_left()
returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  update public.date_offers set status = 'gone', gone_by = old.user_id, gone_at = now() where status = 'open' and old.user_id in (from_user, to_user);
  return old;
end $$;
drop trigger if exists dating_left on public.dating_profiles;
create trigger dating_left after delete on public.dating_profiles for each row execute function private.dating_left();

do $$
declare f text;
begin
  foreach f in array array['tidy()', 'offer_live(public.date_offers)', 'dating_fits(uuid, uuid)', 'first_name(uuid)', 'date_card(uuid, uuid)', 'hour_done(uuid)', 'date_chat(uuid, uuid)', 'hour_side(uuid)', 'words(uuid)', 'prove_partner(uuid)', 'dating_left()', 'in_dating(uuid)'] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
end $$;
revoke all on function public.dating_people(integer), public.dating_preview(), public.offer_date(uuid, timestamptz), public.answer_date(uuid, boolean), public.leave_date(uuid), public.date_here(uuid), public.date_go(uuid, text), public.date_seen(uuid), public.my_dates() from public, anon;
grant execute on function public.dating_people(integer), public.dating_preview(), public.offer_date(uuid, timestamptz), public.answer_date(uuid, boolean), public.leave_date(uuid), public.date_here(uuid), public.date_go(uuid, text), public.date_seen(uuid), public.my_dates() to authenticated;

-- ════════════════════════════════════════════════════════════════════════════
--  PHASE B · Schritt 7: Das Haus mit 168 Fenstern
-- ════════════════════════════════════════════════════════════════════════════
-- Ein Fenster = ein Wochentag und eine Stunde. 0 = Montag 0 Uhr, 167 = Sonntag 23 Uhr (Ortszeit).
-- Wer ein Fenster zuerst anmacht, bleibt dort für immer Gründer. 12 Stammplätze je Fenster: 4 der letzten 5 Wochen, 30 Minuten Kulanz.
-- Niemand erfährt einen Ort. Namen stehen nur da, wo jemand es selbst eingeschaltet hat.

create table if not exists public.houses (
  house      text primary key check (char_length(house) between 1 and 60),   -- '*' = ganz Deutschland, sonst die Stadt klein geschrieben
  name       text not null,
  active     integer not null default 0,
  opened_at  timestamptz,                                                     -- eigenes Haus ab 30 Aktiven, danach bleibt es stehen
  checked_at timestamptz not null default now(),
  lights     smallint[], women smallint[], lit_at timestamptz                 -- Zwischenspeicher der Lichter (Stufen 0 bis 4, nie Zahlen)
);
create table if not exists public.seats (
  user_id uuid not null references public.profiles (id) on delete cascade,
  win     smallint not null check (win between 0 and 167),
  house   text not null,
  since   timestamptz not null default now(),
  primary key (user_id, win)
);
create index if not exists seats_house_idx on public.seats (house, win);
create table if not exists public.founders (
  house      text not null,
  win        smallint not null check (win between 0 and 167),
  user_id    uuid references public.profiles (id) on delete set null,         -- Konto gelöscht: Der Platz bleibt gegründet, aber ohne Mensch
  founded_at timestamptz not null default now(),
  primary key (house, win)
);
create index if not exists founders_user_idx on public.founders (user_id) where user_id is not null;
create index if not exists profiles_city_key on public.profiles (lower(btrim(split_part(city, ',', 1))));
create index if not exists hours_started_idx on public.hours (started_at) where minutes >= 20;
insert into public.houses (house, name, opened_at) values ('*', 'Deutschland', now()) on conflict (house) do nothing;
alter table public.houses enable row level security; alter table public.seats enable row level security; alter table public.founders enable row level security;
revoke all on table public.houses, public.seats, public.founders from anon, authenticated;   -- nur über my_house()

-- B7.1) Zeit → Fenster
create or replace function private.win_of(ts timestamptz)
returns integer
language sql immutable set search_path = ''
as $$ select (extract(isodow from ts at time zone 'Europe/Berlin')::int - 1) * 24 + extract(hour from ts at time zone 'Europe/Berlin')::int $$;

-- Die letzten fünf Termine eines Fensters, der jüngste zuerst: gehalten oder nicht? Der laufende Termin zählt erst mit, wenn er gehalten ist.
create or replace function private.win_row(uid uuid, w integer)
returns boolean[]
language sql stable security definer set search_path = ''
as $$
  with t as (select now() at time zone 'Europe/Berlin' as lt),
  a as (select t.lt, t.lt::date - ((extract(isodow from t.lt)::int + 6 - w / 24) % 7) as d from t),
  p as (select case when a.d + make_interval(hours => w % 24, mins => 90) <= a.lt then a.d else a.d - 7 end as d from a),   -- letzter Termin, der ganz vorbei ist
  k as (select i, exists (select 1 from public.hours h where h.user_id = uid and h.minutes >= 20
             and h.started_at >= ((p.d + 7 - 7 * i) + make_interval(hours => w % 24, mins => -30)) at time zone 'Europe/Berlin'
             and h.started_at <  ((p.d + 7 - 7 * i) + make_interval(hours => w % 24, mins => 90)) at time zone 'Europe/Berlin') as ok
          from p, generate_series(0, 5) i),
  z as (select case when (select ok from k where i = 0) then 0 else 1 end as von)
  select array_agg(k.ok order by k.i) from k, z where k.i between z.von and z.von + 4
$$;
create or replace function private.win_n(uid uuid, w integer)
returns integer
language sql stable security definer set search_path = ''
as $$ select count(*)::int from unnest(private.win_row(uid, w)) x where x $$;

-- Alle Fenster, in denen dieser Mensch zuletzt war (mit Kulanz zum nächsten Nachbarn)
create or replace function private.my_wins(uid uuid)
returns table (win integer, genau integer, n integer, wochen boolean[])
language sql stable security definer set search_path = ''
as $$
  with h as (select h.started_at as at from public.hours h where h.user_id = uid and h.minutes >= 20 and h.started_at > now() - interval '37 days'),
  c as (select x.w, count(*) filter (where x.g)::int as g from (
          select private.win_of(h.at) as w, true as g from h
          union all select private.win_of(h.at + case when extract(minute from h.at) >= 30 then interval '30 minutes' else interval '-30 minutes' end), false from h) x group by x.w)
  select c.w, c.g, (select count(*)::int from unnest(r.a) q where q), r.a from c, lateral (select private.win_row(uid, c.w) as a) r
$$;

-- B7.2) Welches Haus? Ab 30 Aktiven bekommt eine Stadt ihr eigenes, vorher wohnen alle im großen Haus für ganz Deutschland.
create or replace function private.house_active(k text)
returns integer
language sql stable security definer set search_path = ''
as $$ select count(*)::int from public.profiles p where lower(btrim(split_part(p.city, ',', 1))) = k and exists (select 1 from public.hours h where h.user_id = p.id and h.minutes >= 20 and h.started_at > now() - interval '28 days') $$;

create or replace function private.house_of(uid uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare k text; n text; a integer; h public.houses;
begin
  select lower(btrim(split_part(p.city, ',', 1))), btrim(split_part(p.city, ',', 1)) into k, n from public.profiles p where p.id = uid;
  if k is null or char_length(k) not between 2 and 60 then return '*'; end if;
  select * into h from public.houses where house = k;
  if h.opened_at is not null then return k; end if;
  if h.house is not null and h.checked_at > now() - interval '5 minutes' then return '*'; end if;
  a := private.house_active(k);
  if a < 5 then return '*'; end if;                                            -- für erfundene Städte wird nichts angelegt
  perform pg_advisory_xact_lock(hashtext('cadence.haus'), hashtext(k));
  insert into public.houses (house, name, active, opened_at) values (k, n, a, case when a >= 30 then now() end)
    on conflict (house) do update set active = excluded.active, checked_at = now(), opened_at = coalesce(public.houses.opened_at, excluded.opened_at);
  if a < 30 then return '*'; end if;
  -- Einzug: Stammplätze ziehen mit, und wer in dieser Stadt zuerst Licht gemacht hat, gründet das Fenster
  update public.seats s set house = k from public.profiles p where p.id = s.user_id and lower(btrim(split_part(p.city, ',', 1))) = k and s.house = '*';
  insert into public.founders (house, win, user_id, founded_at)
    select distinct on (private.win_of(x.started_at)) k, private.win_of(x.started_at), x.user_id, x.started_at
      from public.hours x join public.profiles p on p.id = x.user_id where x.minutes >= 20 and lower(btrim(split_part(p.city, ',', 1))) = k
     order by private.win_of(x.started_at), x.started_at
    on conflict do nothing;
  return k;
end $$;

-- B7.3) Lichter: 0 dunkel · 1 glimmt nach (letzte 4 Wochen) · 2 bis 4 diese Woche, je mehr Menschen, desto heller. Höchstens alle 10 Minuten neu.
create or replace function private.house_light(k text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.houses where house = k and lit_at > now() - interval '10 minutes') then return; end if;
  if not pg_try_advisory_xact_lock(hashtext('cadence.licht'), hashtext(k)) then return; end if;   -- jemand anderes rechnet gerade
  delete from public.seats s where s.house = k and private.win_n(s.user_id, s.win) < 4;            -- Wer nicht mehr kommt, macht Platz
  -- Wo Licht ist, gibt es einen Gründer, auch wenn der die App seitdem nicht geöffnet hat
  insert into public.founders (house, win, user_id, founded_at)
    select distinct on (private.win_of(h.started_at)) k, private.win_of(h.started_at), h.user_id, h.started_at from public.hours h join public.profiles p on p.id = h.user_id
     where h.minutes >= 20 and h.started_at > now() - interval '28 days' and (k = '*' or lower(btrim(split_part(p.city, ',', 1))) = k) order by private.win_of(h.started_at), h.started_at
    on conflict do nothing;
  with e as (
    select private.win_of(h.started_at) as w, h.user_id as u, h.started_at > now() - interval '7 days' as neu, coalesce(t.woman, false) as f
      from public.hours h join public.profiles p on p.id = h.user_id left join public.takt_prefs t on t.user_id = h.user_id
     where h.minutes >= 20 and h.started_at > now() - interval '28 days' and (k = '*' or lower(btrim(split_part(p.city, ',', 1))) = k)
  ), c as (select e.w, count(distinct e.u) filter (where e.neu)::int as c7, count(distinct e.u)::int as c28, count(distinct e.u) filter (where e.f)::int as f28 from e group by e.w),
  m as (select greatest(max(c.c7), 10) as m7, greatest(max(c.f28), 10) as mf from c),
  l as (select i, case when coalesce(c.c28, 0) = 0 then 0 when c.c7 = 0 then 1 else 2 + least(2, floor(3 * sqrt(c.c7::numeric / m.m7)))::int end as x,
               -- Frauen: in Stadthäusern erst ab 3 Menschen, sonst bleibt das Fenster dunkel
               case when coalesce(c.f28, 0) < case when k = '*' then 1 else 3 end then 0 else 2 + least(2, floor(3 * sqrt(c.f28::numeric / m.mf)))::int end as y
          from generate_series(0, 167) i cross join m left join c on c.w = i)
  update public.houses h set lights = (select array_agg(l.x order by l.i) from l)::smallint[], women = (select array_agg(l.y order by l.i) from l)::smallint[], lit_at = now(),
         active = case when k = '*' then h.active else private.house_active(k) end
   where h.house = k;
end $$;

-- B7.4) Eigene Plätze prüfen: Gründen, bekommen, verlieren, umziehen
create or replace function private.seat_check(uid uuid, k text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  insert into public.founders (house, win, user_id, founded_at)
    select k, w.win, uid, (select min(h.started_at) from public.hours h where h.user_id = uid and h.minutes >= 20 and h.started_at > now() - interval '37 days' and private.win_of(h.started_at) = w.win)
      from private.my_wins(uid) w where w.genau > 0
    on conflict do nothing;
  delete from public.seats s where s.user_id = uid and private.win_n(uid, s.win) < 4;
  if exists (select 1 from public.seats s where s.user_id = uid and s.house <> k) then   -- umgezogen: Der Platz kommt mit, wenn dort noch einer frei ist
    perform pg_advisory_xact_lock(hashtext('cadence.haus'), hashtext(k));
    delete from public.seats s where s.user_id = uid and s.house <> k and (select count(*) from public.seats x where x.house = k and x.win = s.win) >= 12;
    update public.seats s set house = k where s.user_id = uid and s.house <> k;
  end if;
  for r in select w.win from private.my_wins(uid) w where w.n >= 4 and w.genau > 0 order by w.genau desc, w.win desc loop
    continue when exists (select 1 from public.seats s where s.user_id = uid and s.win in (r.win, (r.win + 1) % 168, (r.win + 167) % 168));   -- ein Training, ein Platz
    perform pg_advisory_xact_lock(hashtext('cadence.haus'), hashtext(k));                 -- damit nie ein 13. dazukommt
    if (select count(*) from public.seats s where s.house = k and s.win = r.win) >= 12 then
      delete from public.seats s where s.house = k and s.win = r.win and private.win_n(s.user_id, s.win) < 4;
      continue when (select count(*) from public.seats s where s.house = k and s.win = r.win) >= 12;
    end if;
    insert into public.seats (user_id, win, house) values (uid, r.win, k);
  end loop;
end $$;

-- B7.5) Alles, was die Ansicht „Haus“ braucht. Kein Ort, keine Uhrzeit eines Menschen, Namen nur mit Schalter.
create or replace function public.my_house()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); k text; h public.houses; stadt text;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  k := private.house_of(me); perform private.seat_check(me, k); perform private.house_light(k);
  select * into h from public.houses where house = k;
  select nullif(btrim(split_part(p.city, ',', 1)), '') into stadt from public.profiles p where p.id = me;
  return jsonb_build_object(
    'eigen', k <> '*', 'name', h.name, 'stadt', stadt, 'aktiv', case when k = '*' then private.house_active(lower(stadt)) else h.active end, 'ab', 30,
    'jetzt', (select count(*) from public.hours x join public.profiles p on p.id = x.user_id where x.ended_at is null and x.started_at > now() - interval '4 hours' and (k = '*' or lower(btrim(split_part(p.city, ',', 1))) = k)),
    'licht', to_jsonb(h.lights), 'frauen', case when private.is_woman(me) then to_jsonb(h.women) end,
    'plaetze', (select coalesce(jsonb_object_agg(x.win, x.n), '{}'::jsonb) from (select s.win, count(*) as n from public.seats s where s.house = k group by s.win) x),
    'gruender', (select coalesce(jsonb_object_agg(f.win, case when f.user_id = me then 2 else 1 end), '{}'::jsonb) from public.founders f where f.house = k),
    'namen', (select coalesce(jsonb_object_agg(x.win, x.l), '{}'::jsonb) from (
        select q.win, jsonb_agg(jsonb_build_object('name', private.first_name(q.user_id), 'gruender', q.g, 'platz', q.s) order by q.g desc, q.since) as l from (
          select coalesce(s.win, f.win) as win, coalesce(s.user_id, f.user_id) as user_id, f.user_id is not null as g, s.user_id is not null as s, coalesce(f.founded_at, s.since) as since
            from (select * from public.seats where house = k) s full join (select * from public.founders where house = k and user_id is not null) f on f.win = s.win and f.user_id = s.user_id) q
          join public.takt_prefs t on t.user_id = q.user_id and t.house_name
         where q.user_id <> me and not private.is_blocked(q.user_id, me) group by q.win) x),
    'meine', (select coalesce(jsonb_agg(jsonb_build_object('win', w.win, 'n', w.n, 'genau', w.genau, 'wochen', to_jsonb(w.wochen), 'platz', exists (select 1 from public.seats s where s.user_id = me and s.win = w.win and s.house = k)) order by w.n desc, w.genau desc, w.win), '[]'::jsonb)
                from private.my_wins(me) w where w.n > 0));
end $$;

-- B7.6) Reviere gibt es in der neuen App nicht mehr. Die Tabelle bleibt, solange die alte Version läuft, aber mit einem Konto verschwinden jetzt auch seine alten Einträge.
alter table public.territories drop constraint if exists territories_owner_id_fkey;
alter table public.territories add constraint territories_owner_id_fkey foreign key (owner_id) references auth.users (id) on delete cascade;
update public.territories set owner_name = '' where owner_id is null and owner_name <> '';   -- Namen schon gelöschter Konten

do $$
declare f text;
begin
  foreach f in array array['win_of(timestamptz)', 'win_row(uuid, integer)', 'win_n(uuid, integer)', 'my_wins(uuid)', 'house_active(text)', 'house_of(uuid)', 'house_light(text)', 'seat_check(uuid, text)'] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
end $$;
revoke all on function public.my_house() from public, anon;
grant execute on function public.my_house() to authenticated;

notify pgrst, 'reload schema';
commit;
