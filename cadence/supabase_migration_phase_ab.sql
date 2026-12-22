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

-- ── Ende Phase A ────────────────────────────────────────────────────────────

notify pgrst, 'reload schema';
commit;
