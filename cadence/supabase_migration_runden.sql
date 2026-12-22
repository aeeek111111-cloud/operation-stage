-- ════════════════════════════════════════════════════════════════════════════
--  AVRAN · Migration „Runden“: 4er-Runden, Tap-In, Bürgen, ein Geschlecht pro Konto, Date-Schalter auf dem Server
--
--  Voraussetzung: supabase_migration_phase_ab.sql ist gelaufen.
--  Ausführen:     Supabase Dashboard → SQL Editor → komplett einfügen → Run (einmal reicht).
--
--  · Läuft als EINE Transaktion: Geht etwas schief, ändert sich gar nichts.
--  · Idempotent: Ein zweiter Lauf schadet nicht.
--  · Löscht keine Tabelle, keine Trainings, keine Chats.
-- ════════════════════════════════════════════════════════════════════════════
begin;

do $$
declare t text;
begin
  foreach t in array array['hours', 'takt_prefs', 'halves', 'seconds', 'dating_profiles', 'date_offers', 'sentences', 'profile_body'] loop
    if to_regclass('public.' || t) is null then
      raise exception 'Tabelle public.% fehlt. Bitte zuerst supabase_migration_phase_ab.sql ausführen. Es wurde nichts geändert.', t;
    end if;
  end loop;
end $$;

-- ── R1) Ein Geschlecht pro Konto + Date-Schalter ────────────────────────────
-- „gender“ ist die eine Quelle. Frauen-Räume prüfen nur noch diese Angabe, nie mehr einen eigenen Schalter.
alter table public.takt_prefs add column if not exists gender text;
alter table public.takt_prefs add column if not exists gender_at timestamptz;          -- leer = nur übernommen, einmal frei korrigierbar
alter table public.takt_prefs add column if not exists date_on boolean not null default false;
alter table public.takt_prefs drop constraint if exists takt_prefs_gender_check;
alter table public.takt_prefs add constraint takt_prefs_gender_check check (gender in ('w', 'm', 'd'));

-- Übernehmen, was schon dasteht. Widersprechen sich Angaben, gilt der Schutz der Frauen-Räume: dann nicht „Frau“.
insert into public.takt_prefs (user_id)
  select p.id from public.profiles p where (exists (select 1 from public.dating_profiles d where d.user_id = p.id) or exists (select 1 from public.profile_body b where b.user_id = p.id))
  on conflict (user_id) do nothing;
update public.takt_prefs t set gender = x.g from (
  select t2.user_id, case
      when d.gender in ('m', 'd') then d.gender
      when b.sex = 'male' then 'm' when b.sex = 'diverse' then 'd'
      when d.gender = 'w' or b.sex = 'female' or t2.woman then 'w' end as g
    from public.takt_prefs t2 left join public.dating_profiles d on d.user_id = t2.user_id left join public.profile_body b on b.user_id = t2.user_id
   where t2.gender is null) x
 where t.user_id = x.user_id and t.gender is null and x.g is not null;
update public.takt_prefs set woman = coalesce(gender = 'w', false), rival_women = rival_women and coalesce(gender = 'w', false)
 where woman is distinct from coalesce(gender = 'w', false) or (rival_women and gender is distinct from 'w');
update public.takt_prefs t set date_on = true from public.dating_profiles d where d.user_id = t.user_id and not d.paused and not t.date_on and t.gender_at is null;

create or replace function private.is_woman(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select t.gender = 'w' from public.takt_prefs t where t.user_id = uid), false) $$;

create or replace function public.set_takt_prefs(p jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.takt_prefs; g text := p ->> 'gender';
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  insert into public.takt_prefs (user_id) values (me) on conflict (user_id) do nothing;
  select * into r from public.takt_prefs where user_id = me for update;
  if p ? 'gender' and g is distinct from r.gender then
    if g is null or g not in ('w', 'm', 'd') then raise exception 'bad gender' using errcode = 'P0001'; end if;
    if r.gender_at is not null and r.gender_at > now() - interval '90 days' then raise exception 'gender locked' using errcode = 'P0001'; end if;
    r.gender := g; r.gender_at := now();
  end if;
  if coalesce((p ->> 'rival_women')::boolean, false) and r.gender is distinct from 'w' then raise exception 'women only' using errcode = 'P0001'; end if;
  update public.takt_prefs set
    show_live   = coalesce((p ->> 'show_live')::boolean, show_live),
    rival_on    = coalesce((p ->> 'rival_on')::boolean, rival_on),
    house_name  = false,
    gender      = r.gender, gender_at = r.gender_at, woman = coalesce(r.gender = 'w', false),
    rival_women = coalesce((p ->> 'rival_women')::boolean, rival_women) and coalesce(r.gender = 'w', false),
    date_on     = coalesce((p ->> 'date_on')::boolean, date_on)
  where user_id = me returning * into r;
  -- Aus heißt aus: Der Date-Eintrag verschwindet im selben Moment
  if not r.date_on then delete from public.dating_profiles where user_id = me; end if;
  if p ? 'gender' then
    update public.dating_profiles set gender = r.gender where user_id = me and gender is distinct from r.gender;
    update public.profile_body set sex = case r.gender when 'w' then 'female' when 'm' then 'male' else 'diverse' end where user_id = me;
  end if;
  return to_jsonb(r) - 'user_id' - 'woman' - 'woman_at' - 'gender_at' - 'house_name' || jsonb_build_object('gender_fest', r.gender_at is not null and r.gender_at > now() - interval '90 days');
end $$;
revoke all on function public.set_takt_prefs(jsonb) from public, anon;
grant execute on function public.set_takt_prefs(jsonb) to authenticated;

-- Date-Eintrag und Körperdaten folgen der einen Angabe. Wer sie im Date-Bereich zum ersten Mal macht, legt sie damit fest.
create or replace function private.dating_gender()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare g text;
begin
  insert into public.takt_prefs (user_id, date_on) values (new.user_id, true) on conflict (user_id) do update set date_on = true;
  select t.gender into g from public.takt_prefs t where t.user_id = new.user_id;
  if g is not null then new.gender := g;
  elsif new.gender is not null then update public.takt_prefs set gender = new.gender, gender_at = now(), woman = new.gender = 'w' where user_id = new.user_id; end if;
  return new;
end $$;
drop trigger if exists dating_gender on public.dating_profiles;
create trigger dating_gender before insert or update of gender on public.dating_profiles for each row execute function private.dating_gender();
create or replace function private.body_gender()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare g text;
begin
  select t.gender into g from public.takt_prefs t where t.user_id = new.user_id;
  if g is not null then new.sex := case g when 'w' then 'female' when 'm' then 'male' else 'diverse' end; end if;
  return new;
end $$;
drop trigger if exists body_gender on public.profile_body;
create trigger body_gender before insert or update on public.profile_body for each row execute function private.body_gender();

-- ── R2) Tabellen ────────────────────────────────────────────────────────────
create table if not exists public.rounds (
  id         uuid primary key default gen_random_uuid(),
  slot       text not null check (char_length(slot) between 1 and 24),
  sport      text not null, title text not null, dur integer not null default 60 check (dur between 20 and 240),
  city       text not null check (char_length(city) between 1 and 80), lat double precision, lng double precision,
  starts_at  timestamptz not null,
  audience   text not null default 'all' check (audience in ('all', 'women')),
  place      text not null default '' check (char_length(place) <= 80), place_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists rounds_when_idx on public.rounds (starts_at, slot);
create table if not exists public.round_seats (
  id           uuid primary key default gen_random_uuid(),
  round_id     uuid not null references public.rounds (id) on delete cascade,
  user_id      uuid references public.profiles (id) on delete cascade,
  code         text not null unique check (code ~ '^[a-z0-9]{12}$'),       -- persönlicher Link „Bring a Friend“
  invited_by   uuid references public.round_seats (id) on delete set null,
  guest_name   text check (char_length(guest_name) between 2 and 24),
  guest_key    text,
  created_at   timestamptz not null default now(),
  confirmed_at timestamptz, off_at timestamptz
);
create unique index if not exists round_seats_one on public.round_seats (round_id, user_id) where off_at is null and user_id is not null;
create index if not exists round_seats_round on public.round_seats (round_id);
create index if not exists round_seats_user on public.round_seats (user_id, created_at desc) where user_id is not null;
create index if not exists round_seats_guest on public.round_seats (guest_key) where guest_key is not null;
create table if not exists public.round_picks (
  round_id   uuid not null references public.rounds (id) on delete cascade,
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('friend', 'partner', 'date')),
  created_at timestamptz not null default now(),
  primary key (round_id, from_user, to_user), check (from_user <> to_user)
);
create table if not exists public.bonds (                                   -- beide haben Ja gesagt → Chat offen
  user_a uuid not null references public.profiles (id) on delete cascade, user_b uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('friend', 'partner', 'date')), created_at timestamptz not null default now(),
  primary key (user_a, user_b), check (user_a < user_b)
);
create table if not exists public.tapins (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique, owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  ticket     text, scanned_at timestamptz, done_at timestamptz,
  other_id   uuid references public.profiles (id) on delete cascade,
  guest_name text check (char_length(guest_name) between 2 and 24), guest_key text,
  check (other_id is null or other_id <> owner_id)
);
create index if not exists tapins_owner_idx on public.tapins (owner_id, created_at desc);
create index if not exists tapins_other_idx on public.tapins (other_id, done_at desc) where other_id is not null;
create table if not exists public.together (                                -- gemeinsam bestätigte Stunden, ein Eintrag je Paar und Einheit
  user_a uuid not null references public.profiles (id) on delete cascade, user_b uuid not null references public.profiles (id) on delete cascade,
  hour_a uuid not null references public.hours (id) on delete cascade, hour_b uuid not null references public.hours (id) on delete cascade,
  minutes integer not null, at timestamptz not null, tap boolean not null default false,
  primary key (hour_a, hour_b), check (user_a < user_b)
);
create index if not exists together_a on public.together (user_a, user_b); create index if not exists together_b on public.together (user_b);
create table if not exists public.vouches (
  from_user uuid not null references public.profiles (id) on delete cascade, to_user uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(), primary key (from_user, to_user), check (from_user <> to_user)
);
create index if not exists vouches_to_idx on public.vouches (to_user);
do $$
declare t text;
begin
  foreach t in array array['rounds', 'round_seats', 'round_picks', 'bonds', 'tapins', 'together', 'vouches'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);   -- nur über die Funktionen unten
  end loop;
end $$;

-- ── R3) Gemeinsam bestätigt ─────────────────────────────────────────────────
-- Zwei Server-Stunden, die sich mindestens 15 Minuten überschneiden, plus Verabredung oder Tap-In.
create or replace function private.pair_up(h1 uuid, h2 uuid, p_tap boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare a public.hours; b public.hours; x public.hours; m integer;
begin
  select * into a from public.hours where id = h1; select * into b from public.hours where id = h2;
  if a.id is null or b.id is null or a.user_id = b.user_id or a.minutes < 20 or b.minutes < 20 then return; end if;
  if a.user_id > b.user_id then x := a; a := b; b := x; end if;
  m := floor(extract(epoch from least(a.started_at + make_interval(mins => a.minutes), b.started_at + make_interval(mins => b.minutes)) - greatest(a.started_at, b.started_at)) / 60)::int;
  if p_tap and m < 15 then return; end if;
  insert into public.together (user_a, user_b, hour_a, hour_b, minutes, at, tap) values (a.user_id, b.user_id, a.id, b.id, greatest(m, 0), a.started_at, p_tap)
    on conflict (hour_a, hour_b) do update set tap = public.together.tap or excluded.tap;
  update public.hours set verification_level = 'partner_verified', partner_id = b.user_id where id = a.id and verification_level <> 'partner_verified';
  update public.hours set verification_level = 'partner_verified', partner_id = a.user_id where id = b.id and verification_level <> 'partner_verified';
end $$;

create or replace function private.prove_partner(uid uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  for r in   -- verabredet: beide starten höchstens 30 Minuten um die Zeit
    select a.id as a, b.id as b from (
        select h.owner_id as u1, h.taker_id as u2, h.starts_at from public.halves h where h.status = 'taken' and h.taker_id is not null and uid in (h.owner_id, h.taker_id)
        union all select o.from_user, o.to_user, o.starts_at from public.date_offers o where o.status = 'yes' and uid in (o.from_user, o.to_user)) v
      join public.hours a on a.user_id = v.u1 and a.minutes >= 20 and a.started_at between v.starts_at - interval '30 minutes' and v.starts_at + interval '30 minutes'
      join public.hours b on b.user_id = v.u2 and b.minutes >= 20 and b.started_at between v.starts_at - interval '30 minutes' and v.starts_at + interval '30 minutes'
     where v.starts_at > now() - interval '2 days'
  loop perform private.pair_up(r.a, r.b, false); end loop;
  for r in   -- Tap-In während der Einheit oder bis 2 Stunden danach
    select a.id as a, b.id as b from public.tapins t
      join public.hours a on a.user_id = t.owner_id and a.minutes >= 20 and t.scanned_at between a.started_at - interval '30 minutes' and a.started_at + make_interval(mins => a.minutes + 120)
      join public.hours b on b.user_id = t.other_id and b.minutes >= 20 and t.scanned_at between b.started_at - interval '30 minutes' and b.started_at + make_interval(mins => b.minutes + 120)
     where t.done_at > now() - interval '2 days' and uid in (t.owner_id, t.other_id)
  loop perform private.pair_up(r.a, r.b, true); end loop;
end $$;
-- Schon belegte gemeinsame Stunden nachtragen
do $$
declare r record;
begin
  for r in select a.id as a, b.id as b from public.hours a join public.hours b on b.user_id = a.partner_id and b.partner_id = a.user_id and abs(extract(epoch from a.started_at - b.started_at)) <= 3600
            where a.user_id < b.user_id and a.verification_level = 'partner_verified' and b.verification_level = 'partner_verified'
  loop perform private.pair_up(r.a, r.b, false); end loop;
end $$;

create or replace function private.vouch_n(uid uuid)
returns integer
language sql stable security definer set search_path = ''
as $$ select count(*)::int from public.vouches v where v.to_user = uid and not private.is_blocked(v.from_user, uid) $$;

-- ── R4) Tap-In: 30 Sekunden gültig, jeder Code genau einmal ─────────────────
create or replace function public.tapin_new()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); c text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if (select count(*) from public.tapins where owner_id = me and created_at > now() - interval '1 hour') >= 300 then raise exception 'too many tapins' using errcode = 'P0001'; end if;
  delete from public.tapins where owner_id = me and scanned_at is null and created_at < now() - interval '1 hour';
  insert into public.tapins (code, owner_id) values (c, me);
  return jsonb_build_object('code', c, 'sek', 30);
end $$;
-- Der Scan selbst muss frisch sein (30 Sekunden + 15 für den Seitenaufbau). Danach bleibt Zeit für Anmeldung oder Vornamen.
create or replace function public.tapin_scan(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); t public.tapins; k text := replace(gen_random_uuid()::text, '-', '');
begin
  select * into t from public.tapins where code = lower(coalesce(p_code, '')) for update;
  if not found or t.scanned_at is not null or t.created_at < now() - interval '45 seconds' then raise exception 'tap expired' using errcode = 'P0002'; end if;
  if t.owner_id = me then raise exception 'own tap' using errcode = 'P0001'; end if;
  if me is not null and private.is_blocked(t.owner_id, me) then raise exception 'tap expired' using errcode = 'P0002'; end if;
  update public.tapins set scanned_at = clock_timestamp(), ticket = private.key_hash(k) where id = t.id;
  return jsonb_build_object('ticket', k, 'von', private.first_name(t.owner_id));
end $$;
create or replace function public.tapin_done(p_ticket text, p_name text default null, p_key text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); t public.tapins; n text := left(regexp_replace(trim(coalesce(p_name, '')), '[<>@/\\0-9[:cntrl:]]', '', 'g'), 24);
begin
  select * into t from public.tapins where ticket = private.key_hash(coalesce(p_ticket, '')) for update;
  if not found or t.scanned_at < now() - interval '15 minutes' then raise exception 'tap expired' using errcode = 'P0002'; end if;
  if t.owner_id = me then raise exception 'own tap' using errcode = 'P0001'; end if;
  if t.done_at is null then
    if me is null then
      if char_length(n) < 2 or char_length(coalesce(p_key, '')) < 16 then raise exception 'name missing' using errcode = 'P0001'; end if;
      update public.tapins set done_at = now(), guest_name = n, guest_key = private.key_hash(p_key) where id = t.id;
    else
      if private.is_blocked(t.owner_id, me) then raise exception 'tap expired' using errcode = 'P0002'; end if;
      update public.tapins set done_at = now(), other_id = me where id = t.id; perform private.prove_partner(me);
    end if;
  end if;
  return public.tapin_state(t.code, p_ticket);
end $$;
create or replace function public.tapin_state(p_code text, p_ticket text default null)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('stand', case when t.done_at is not null then 'fertig' when t.scanned_at is not null then 'scan' else 'offen' end,
      'mit', case when t.owner_id = (select auth.uid()) then coalesce(private.first_name(t.other_id), t.guest_name) else private.first_name(t.owner_id) end,
      'mit_id', case when t.owner_id = (select auth.uid()) then t.other_id when t.other_id = (select auth.uid()) then t.owner_id end,
      'gast', t.other_id is null and t.guest_name is not null,
      'bestaetigt', t.other_id is not null and exists (select 1 from public.together g where g.user_a = least(t.owner_id, t.other_id) and g.user_b = greatest(t.owner_id, t.other_id) and g.at > t.scanned_at - interval '7 hours'))
    from public.tapins t where t.code = lower(coalesce(p_code, '')) and (t.owner_id = (select auth.uid()) or t.other_id = (select auth.uid()) or (p_ticket is not null and t.ticket = private.key_hash(p_ticket)))
$$;

-- ── R5) Bürgen und dein Kreis ───────────────────────────────────────────────
create or replace function public.vouch(p_to uuid, p_on boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not coalesce(p_on, false) then delete from public.vouches where from_user = me and to_user = p_to; return; end if;   -- still, ohne Nachricht
  if private.is_blocked(me, p_to) or not exists (select 1 from public.together g where g.user_a = least(me, p_to) and g.user_b = greatest(me, p_to)) then raise exception 'not trained together' using errcode = 'P0001'; end if;
  insert into public.vouches (from_user, to_user) values (me, p_to) on conflict do nothing;
end $$;
-- Freund:innen und Trainingspartner: gemeinsame Stunden, letzter Trainingstag (nur mit deren Schalter), meine Bürgschaft
create or replace function public.my_circle()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with me as (select (select auth.uid()) as id),
  g as (select case when g.user_a = me.id then g.user_b else g.user_a end as u, sum(g.minutes)::int as m, count(*)::int as n, max(g.at) as at from public.together g, me where me.id in (g.user_a, g.user_b) group by 1),
  u as (select g.u from g union select case when f.requester_id = me.id then f.addressee_id else f.requester_id end from public.friendships f, me where f.status = 'accepted' and me.id in (f.requester_id, f.addressee_id))
  select jsonb_build_object('fuer_mich', private.vouch_n((select id from me)), 'leute', coalesce((select jsonb_agg(jsonb_build_object('id', u.u, 'name', private.first_name(u.u), 'min', coalesce(g.m, 0), 'n', coalesce(g.n, 0),
      'zuletzt', case when coalesce(t.show_live, true) then (select (max(h.started_at) at time zone 'Europe/Berlin')::date from public.hours h where h.user_id = u.u and h.minutes >= 20) end,
      'buerge', exists (select 1 from public.vouches v where v.from_user = me.id and v.to_user = u.u)) order by g.m desc nulls last)
    from u cross join me left join g on g.u = u.u left join public.takt_prefs t on t.user_id = u.u where not private.is_blocked(u.u, me.id)), '[]'::jsonb))
$$;

-- ── R6) Runden ──────────────────────────────────────────────────────────────
-- Fester Wochenplan. Eine Runde hat 4 Plätze, über persönliche Links bis zu 6. Ist sie voll, geht die nächste auf.
create or replace function private.round_plan()
returns table (slot text, dow integer, uhr time, sport text, title text, dur integer)
language sql immutable set search_path = ''
as $$ values ('do_hyrox', 4, time '18:30', 'hybrid', 'HYROX / Gym', 75), ('sa_kraft', 6, time '11:00', 'strength', 'Kraft + Frühstück', 75), ('so_lauf', 7, time '10:00', 'run', '6 km + Kaffee', 60) $$;
create or replace function private.km(la1 double precision, lo1 double precision, la2 double precision, lo2 double precision)
returns double precision
language sql immutable set search_path = ''
as $$ select 111.2 * sqrt(power(la1 - la2, 2) + power((lo1 - lo2) * cos(radians(la2)), 2)) $$;
-- Platz gilt: nicht abgesagt, und ab 3 Stunden vorher nur noch mit Bestätigung
create or replace function private.seat_ok(s public.round_seats, w timestamptz)
returns boolean
language sql stable set search_path = ''
as $$ select s.off_at is null and (s.confirmed_at is not null or now() < w - interval '3 hours') $$;
create or replace function private.round_n(r public.rounds)
returns integer
language sql stable security definer set search_path = ''
as $$ select count(*)::int from public.round_seats s where s.round_id = r.id and private.seat_ok(s, r.starts_at) $$;
create or replace function private.level_of(uid uuid)
returns integer
language sql stable security definer set search_path = ''
as $$ select case when w.units >= 14 then 3 when w.units >= 6 then 2 else 1 end from private.span(uid, now() - interval '28 days', now()) w $$;
create or replace function private.round_block(rid uuid, me uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.round_seats s where s.round_id = rid and s.off_at is null and s.user_id is not null and s.user_id <> me and private.is_blocked(s.user_id, me)) $$;

create or replace function private.open_rounds(me uuid, aud text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare p public.profiles; t record; w timestamptz; jetzt timestamp := now() at time zone 'Europe/Berlin'; stadt text;
begin
  select * into p from public.profiles where id = me; stadt := btrim(split_part(coalesce(p.city, ''), ',', 1));
  if char_length(stadt) < 2 or p.lat is null then return; end if;
  for t in select * from private.round_plan() loop
    w := (jetzt::date + ((t.dow - extract(isodow from jetzt)::int + 7) % 7) + t.uhr) at time zone 'Europe/Berlin';
    if w < now() + interval '1 hour' then w := ((w at time zone 'Europe/Berlin') + interval '7 days') at time zone 'Europe/Berlin'; end if;
    continue when exists (select 1 from public.rounds r join public.round_seats s on s.round_id = r.id where r.slot = t.slot and r.starts_at = w and r.audience = aud and s.user_id = me and s.off_at is null);
    perform pg_advisory_xact_lock(hashtext('avran.runde'), hashtext(t.slot || aud));
    continue when exists (select 1 from public.rounds r where r.slot = t.slot and r.starts_at = w and r.audience = aud and private.km(r.lat, r.lng, p.lat, p.lng) <= 25 and private.round_n(r) < 4 and not private.round_block(r.id, me));
    insert into public.rounds (slot, sport, title, dur, city, lat, lng, starts_at, audience) values (t.slot, t.sport, t.title, t.dur, left(stadt, 80), p.lat, p.lng, w, aud);
  end loop;
end $$;

create or replace function private.seat_json(s public.round_seats, r public.rounds, me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', s.id, 'ich', coalesce(s.user_id = me, false), 'gast', s.user_id is null, 'uid', s.user_id, 'name', coalesce(private.first_name(s.user_id), s.guest_name, 'Gast'),
    'foto', (select p.photos[1] from public.profiles p where p.id = s.user_id), 'fest', s.confirmed_at is not null,
    'minutes', case when s.user_id is not null then private.proven_minutes(s.user_id) end, 'word', case when s.user_id is not null then private.word_of(s.user_id) end, 'buergen', case when s.user_id is not null then private.vouch_n(s.user_id) end,
    'von', case when s.user_id is null then (select private.first_name(i.user_id) from public.round_seats i where i.id = s.invited_by) end,
    'wahl', (select k.kind from public.round_picks k where k.round_id = r.id and k.from_user = me and k.to_user = s.user_id),
    'treffer', (select b.kind from public.bonds b where s.user_id <> me and b.user_a = least(me, s.user_id) and b.user_b = greatest(me, s.user_id)))
$$;
create or replace function private.round_json(r public.rounds, me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with s as (select x.* from public.round_seats x where x.round_id = r.id and private.seat_ok(x, r.starts_at)),
  i as (select x.* from public.round_seats x where x.round_id = r.id and x.user_id = me and x.off_at is null)
  select jsonb_build_object('id', r.id, 'slot', r.slot, 'sport', r.sport, 'title', r.title, 'starts_at', r.starts_at, 'dur', r.dur, 'stadt', r.city, 'frauen', r.audience = 'women',
    'n', (select count(*) from s), 'frei', greatest(0, 4 - (select count(*)::int from s)), 'level', (select round(avg(private.level_of(s.user_id)))::int from s where s.user_id is not null),
    -- Zeit und Zahl sagen, ob sie stattfindet: ab 3 Zusagen steht sie
    'stand', case when now() > r.starts_at + make_interval(mins => r.dur) then case when (select count(*) from s) >= 3 then 'vorbei' else 'aus' end
                  when (select count(*) from s) >= 3 then 'steht' when now() > r.starts_at - interval '3 hours' then 'aus' else 'offen' end,
    'dabei', coalesce((select private.seat_ok(i, r.starts_at) from i), false), 'fest', coalesce((select i.confirmed_at is not null from i), false),
    'fragen', coalesce((select i.confirmed_at is null and now() between r.starts_at - interval '24 hours' and r.starts_at - interval '3 hours' from i), false),
    -- Treffpunkt, Menschen und Link nur für die, die dabei sind
    'ort', case when exists (select 1 from i) then r.place end, 'ort_von_mir', coalesce(r.place_by = me, false),
    'code', (select i.code from i where now() < r.starts_at and (select count(*) from s) < 6 and not exists (select 1 from public.round_seats g where g.invited_by = i.id and g.off_at is null)),
    'leute', case when exists (select 1 from i where private.seat_ok(i, r.starts_at)) then (select jsonb_agg(private.seat_json(s, r, me) order by s.created_at) from s) end)
$$;

create or replace function public.my_rounds(p_women boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); p public.profiles; aud text := case when p_women then 'women' else 'all' end;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_women and not private.is_woman(me) then raise exception 'women only' using errcode = 'P0001'; end if;
  perform private.tidy(); perform private.open_rounds(me, aud);
  select * into p from public.profiles where id = me;
  return jsonb_build_object('stadt', nullif(btrim(split_part(coalesce(p.city, ''), ',', 1)), ''), 'ort_fehlt', p.lat is null, 'level', private.level_of(me),
    'kontakte', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', private.first_name(x.id), 'art', b.kind, 'at', b.created_at)) from public.bonds b, lateral (select case when b.user_a = me then b.user_b else b.user_a end as id) x
                           where me in (b.user_a, b.user_b) and not private.is_blocked(me, x.id)), '[]'::jsonb),
    'meine', coalesce((select jsonb_agg(private.round_json(r, me) order by r.starts_at) from public.rounds r where r.starts_at > now() - interval '7 days'
                        and exists (select 1 from public.round_seats s where s.round_id = r.id and s.user_id = me and s.off_at is null)), '[]'::jsonb),
    'offen', coalesce((select jsonb_agg(q.j order by q.w) from (select distinct on (r.slot, r.starts_at) private.round_json(r, me) as j, r.starts_at as w from public.rounds r
                        where r.audience = aud and r.starts_at > now() and p.lat is not null and private.km(r.lat, r.lng, p.lat, p.lng) <= 25 and private.round_n(r) < 4 and not private.round_block(r.id, me)
                          and not exists (select 1 from public.rounds r2 join public.round_seats s on s.round_id = r2.id where r2.slot = r.slot and r2.starts_at = r.starts_at and s.user_id = me and s.off_at is null)
                        -- ähnliches Level zuerst, dann die vollste, damit sich Runden füllen statt zu zerfallen
                        order by r.slot, r.starts_at, abs(coalesce((select avg(private.level_of(s.user_id)) from public.round_seats s where s.round_id = r.id and s.off_at is null and s.user_id is not null), private.level_of(me)) - private.level_of(me)), private.round_n(r) desc, r.created_at) q), '[]'::jsonb));
end $$;

create or replace function private.seat_take(r public.rounds, me uuid, inv uuid, n text, k text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if r.starts_at < now() then raise exception 'round gone' using errcode = 'P0002'; end if;
  if r.audience = 'women' and (me is null or not private.is_woman(me)) then raise exception 'women only' using errcode = 'P0001'; end if;
  if me is not null and private.round_block(r.id, me) then raise exception 'round gone' using errcode = 'P0002'; end if;
  if me is not null and exists (select 1 from public.round_seats s where s.round_id = r.id and s.user_id = me and s.off_at is null) then
    update public.round_seats set confirmed_at = coalesce(confirmed_at, now()) where round_id = r.id and user_id = me and off_at is null and now() > r.starts_at - interval '24 hours'; return;
  end if;
  if private.round_n(r) >= (case when inv is null then 4 else 6 end) then raise exception 'round full' using errcode = 'P0001'; end if;
  if me is not null then
    if (select count(*) from public.round_seats s join public.rounds x on x.id = s.round_id where s.user_id = me and s.off_at is null and x.starts_at > now()) >= 3 then raise exception 'too many seats' using errcode = 'P0001'; end if;
    if (select count(*) from public.round_seats s where s.user_id = me and s.created_at > now() - interval '24 hours') >= 8 then raise exception 'too many seats' using errcode = 'P0001'; end if;
  end if;
  -- Wer in den letzten 24 Stunden zusagt, hat damit schon bestätigt
  insert into public.round_seats (round_id, user_id, code, invited_by, guest_name, guest_key, confirmed_at)
    values (r.id, me, substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), inv, n, k, case when r.starts_at < now() + interval '24 hours' then now() end);
end $$;
create or replace function public.take_seat(p_round uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.rounds;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into r from public.rounds where id = p_round for update;
  if not found or not exists (select 1 from public.profiles p where p.id = me and p.lat is not null and private.km(r.lat, r.lng, p.lat, p.lng) <= 25) then raise exception 'round gone' using errcode = 'P0002'; end if;
  perform private.seat_take(r, me, null, null, null);
  return private.round_json(r, me);
end $$;

-- „Bring a Friend“: persönlicher Link, eine Begleitung je Platz, geht auch ohne Konto
create or replace function private.guest_json(r public.rounds, i public.round_seats, s public.round_seats)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('sport', r.sport, 'title', r.title, 'starts_at', r.starts_at, 'dur', r.dur, 'stadt', r.city, 'von', coalesce(private.first_name(i.user_id), 'Jemand'), 'n', private.round_n(r), 'frauen', r.audience = 'women',
    'dabei', s.id is not null, 'name', s.guest_name, 'ort', case when s.id is not null then r.place end, 'fest', s.confirmed_at is not null,
    'fragen', s.id is not null and s.confirmed_at is null and now() between r.starts_at - interval '24 hours' and r.starts_at - interval '3 hours',
    'frei', s.id is null and r.starts_at > now() and i.off_at is null and private.round_n(r) < 6 and not exists (select 1 from public.round_seats g where g.invited_by = i.id and g.off_at is null))
$$;
create or replace function public.round_link(p_code text, p_do text default 'sehen', p_name text default null, p_key text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); i public.round_seats; r public.rounds; s public.round_seats; k text := case when char_length(coalesce(p_key, '')) >= 16 then private.key_hash(p_key) end;
        n text := left(regexp_replace(trim(coalesce(p_name, '')), '[<>@/\\0-9[:cntrl:]]', '', 'g'), 24);
begin
  select * into i from public.round_seats where code = lower(coalesce(p_code, ''));
  if not found then return null; end if;
  if p_do = 'sehen' then select * into r from public.rounds where id = i.round_id; else select * into r from public.rounds where id = i.round_id for update; end if;
  if r.starts_at < now() - interval '6 hours' or (me is not null and private.round_block(r.id, me)) then return null; end if;
  select * into s from public.round_seats x where x.round_id = r.id and x.off_at is null and ((me is not null and x.user_id = me) or (me is null and k is not null and x.guest_key = k)) limit 1;
  if p_do = 'ja' and s.id is null then
    if i.off_at is not null or exists (select 1 from public.round_seats g where g.invited_by = i.id and g.off_at is null) then raise exception 'link used' using errcode = 'P0001'; end if;
    if me is null and (char_length(n) < 2 or k is null) then raise exception 'name missing' using errcode = 'P0001'; end if;
    perform private.seat_take(r, me, i.id, case when me is null then n end, case when me is null then k end);
  elsif p_do = 'fest' and s.id is not null and now() > r.starts_at - interval '24 hours' then update public.round_seats set confirmed_at = coalesce(confirmed_at, now()) where id = s.id;
  elsif p_do = 'nein' and s.id is not null then update public.round_seats set off_at = now() where id = s.id;
  end if;
  select * into s from public.round_seats x where x.round_id = r.id and x.off_at is null and ((me is not null and x.user_id = me) or (me is null and k is not null and x.guest_key = k)) limit 1;
  return private.guest_json(r, i, s);
end $$;

create or replace function public.confirm_seat(p_round uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.rounds;
begin
  select * into r from public.rounds where id = p_round;
  update public.round_seats set confirmed_at = coalesce(confirmed_at, now()) where round_id = p_round and user_id = me and off_at is null and now() between r.starts_at - interval '24 hours' and r.starts_at - interval '3 hours';
  if not found then raise exception 'not now' using errcode = 'P0001'; end if;
  return private.round_json(r, me);
end $$;
create or replace function public.leave_seat(p_round uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.rounds; s uuid;
begin
  select * into r from public.rounds where id = p_round for update;
  update public.round_seats set off_at = now() where round_id = p_round and user_id = me and off_at is null returning id into s;
  -- Die eigene Begleitung kommt nicht allein zu Fremden
  if s is not null then update public.round_seats set off_at = now() where invited_by = s and user_id is null and off_at is null; end if;
  if r.place_by = me and r.starts_at > now() then update public.rounds set place = '', place_by = null where id = p_round; end if;
end $$;
create or replace function public.round_place(p_round uuid, p_place text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.rounds; o text := left(btrim(regexp_replace(coalesce(p_place, ''), '[<>[:cntrl:]]', '', 'g')), 80);
begin
  select * into r from public.rounds where id = p_round for update;
  if not found or not exists (select 1 from public.round_seats s where s.round_id = r.id and s.user_id = me and private.seat_ok(s, r.starts_at)) then raise exception 'not yours' using errcode = '42501'; end if;
  if r.starts_at < now() or (r.place <> '' and r.place_by is distinct from me) then raise exception 'place set' using errcode = 'P0001'; end if;
  if o ~* '(https?:|www\.|@|[0-9]{6,})' then raise exception 'no contacts' using errcode = 'P0001'; end if;
  update public.rounds set place = o, place_by = case when o = '' then null else me end where id = r.id returning * into r;
  return private.round_json(r, me);
end $$;

-- Nach der Runde: geheime Wahl. Erst wenn beide Ja sagen, erfahren es beide. Wählt ihr Verschiedenes, gilt das Ruhigere; ein Date-Wunsch bleibt dann geheim.
create or replace function public.round_pick(p_round uuid, p_to uuid, p_kind text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); r public.rounds; g text; k text; a uuid := least(me, p_to); b uuid := greatest(me, p_to);
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into r from public.rounds where id = p_round;
  if not found or now() not between r.starts_at + make_interval(mins => r.dur) and r.starts_at + interval '7 days' or private.round_n(r) < 3 or private.is_blocked(me, p_to)
     or (select count(*) from public.round_seats s where s.round_id = r.id and s.user_id in (me, p_to) and private.seat_ok(s, r.starts_at)) <> 2 then raise exception 'not now' using errcode = 'P0001'; end if;
  if p_kind is null then delete from public.round_picks where round_id = r.id and from_user = me and to_user = p_to; return jsonb_build_object('treffer', null); end if;
  if p_kind not in ('friend', 'partner', 'date') then raise exception 'bad kind' using errcode = 'P0001'; end if;
  if p_kind = 'date' and not coalesce((select t.date_on from public.takt_prefs t where t.user_id = me), false) then raise exception 'date off' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('avran.wahl'), hashtext(a::text || b::text));
  insert into public.round_picks (round_id, from_user, to_user, kind) values (r.id, me, p_to, p_kind) on conflict (round_id, from_user, to_user) do update set kind = excluded.kind, created_at = now();
  select x.kind into g from public.round_picks x where x.round_id = r.id and x.from_user = p_to and x.to_user = me;
  if g is null then return jsonb_build_object('treffer', null); end if;
  k := case when g = 'date' and p_kind = 'date' then 'date' when g = 'date' then p_kind when p_kind = 'date' then g when g = p_kind then g else 'partner' end;
  insert into public.bonds (user_a, user_b, kind) values (a, b, k) on conflict do nothing;
  if k = 'friend' then
    update public.friendships set status = 'accepted' where least(requester_id, addressee_id) = a and greatest(requester_id, addressee_id) = b;
    if not found then insert into public.friendships (requester_id, addressee_id, status) values (p_to, me, 'accepted'); end if;
  end if;
  return jsonb_build_object('treffer', k);
end $$;

-- Wer als Gast dabei war und danach ein Konto anlegt, nimmt Plätze und Tap-Ins mit
create or replace function public.claim_guest(p_key text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); k text := private.key_hash(coalesce(p_key, ''));
begin
  if me is null or char_length(coalesce(p_key, '')) < 16 then return; end if;
  update public.round_seats s set user_id = me, guest_name = null, guest_key = null where s.guest_key = k and s.off_at is null and not private.round_block(s.round_id, me)
     and not exists (select 1 from public.round_seats x where x.round_id = s.round_id and x.user_id = me and x.off_at is null);
  update public.tapins t set other_id = me, guest_name = null, guest_key = null where t.guest_key = k and t.owner_id <> me and t.done_at > now() - interval '7 days' and not private.is_blocked(t.owner_id, me);
end $$;

-- ── R7) Was sich an bestehenden Regeln ändert ───────────────────────────────
create or replace function private.can_message(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select a <> b
     and not private.is_blocked(a, b)
     and (exists (select 1 from public.matches m where m.user_a = least(a, b) and m.user_b = greatest(a, b))
          or exists (select 1 from public.bonds o where o.user_a = least(a, b) and o.user_b = greatest(a, b))
          or private.are_friends(a, b)
          or private.share_half(a, b)
          or private.date_chat(a, b));
$$;

-- Verlässlich: Zusagen aus Tickets, Dates und Runden. Ein Tap-In zur Zeit der Runde zählt wie die gestartete Uhr.
create or replace function private.words(uid uuid)
returns table (at timestamptz, kept boolean)
language sql stable security definer set search_path = ''
as $$
  with k as (
    select h.starts_at as at, h.status = 'taken' as gilt, false as runde from public.halves h
     where (h.owner_id = uid or h.taker_id = uid) and (h.status = 'taken' or (h.status = 'off' and h.off_by = uid and h.off_at > h.starts_at - interval '2 hours' and h.taken_at is not null))
    union all
    select o.starts_at, o.status = 'yes', false from public.date_offers o
     where uid in (o.from_user, o.to_user) and (o.status = 'yes' or (o.status = 'gone' and o.gone_by = uid and o.answered_at is not null and o.gone_at between o.starts_at - interval '2 hours' and o.starts_at))
    union all
    select r.starts_at, s.off_at is null, true from public.round_seats s join public.rounds r on r.id = s.round_id
     where s.user_id = uid and s.confirmed_at is not null and (s.off_at is null or s.off_at between r.starts_at - interval '3 hours' and r.starts_at)
       and (select count(*) from public.round_seats x where x.round_id = r.id and x.confirmed_at is not null and (x.off_at is null or x.off_at > r.starts_at - interval '3 hours')) >= 3
  )
  select k.at, k.gilt and (exists (select 1 from public.hours x where x.user_id = uid and x.minutes >= 20 and x.started_at between k.at - interval '30 minutes' and k.at + interval '30 minutes')
      or (k.runde and exists (select 1 from public.tapins t where uid in (t.owner_id, t.other_id) and t.done_at is not null and t.scanned_at between k.at - interval '30 minutes' and k.at + interval '3 hours')))
    from k where k.at < now() - interval '45 minutes'
$$;

create or replace function private.date_card(uid uuid, me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', p.id, 'name', private.first_name(uid), 'age', p.age, 'city', p.city, 'photos', to_jsonb(p.photos), 'sports', to_jsonb(p.sports),
    'prompts', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select jsonb_array_elements(d.prompts) x union all select jsonb_array_elements(case when jsonb_typeof(p.prompts) = 'array' then p.prompts else '[]'::jsonb end)) q where char_length(coalesce(x ->> 'a', '')) > 1),
    'minutes', private.proven_minutes(uid), 'min7', w.minutes, 'units7', w.units, 'word', private.word_of(uid), 'offen', private.proven_days(uid) >= 3, 'buergen', private.vouch_n(uid),
    'satz', (select s.body from public.sentences s where s.user_id = uid and s.state = 'worn' and s.key in ('back', 'together', 'sports', 'more', 'count')),
    'nah', case when m.lat is null or p.lat is null then null else (case when k.km <= 10 then 10 when k.km <= 25 then 25 when k.km <= 60 then 60 else 100 end) end)
    from public.profiles p left join public.dating_profiles d on d.user_id = p.id, (select x.lat, x.lng from public.profiles x where x.id = me) m, private.span(uid, now() - interval '7 days', now()) w,
         lateral (select 111.2 * sqrt(power(p.lat - m.lat, 2) + power((p.lng - m.lng) * cos(radians(m.lat)), 2)) as km) k
   where p.id = uid
$$;

create or replace function public.my_takt()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('minutes', private.proven_minutes((select auth.uid())), 'days', private.proven_days((select auth.uid())), 'word', private.word_of((select auth.uid())), 'buergen', private.vouch_n((select auth.uid())),
    'units', (select count(*) from public.hours h where h.user_id = (select auth.uid()) and h.minutes >= 20),
    'since', (select min(h.started_at) from public.hours h where h.user_id = (select auth.uid()) and h.minutes >= 20))
$$;

-- Das 168-Stunden-Haus ist weg: keine Abfrage mehr, keine Namen, keine Plätze
revoke all on function public.my_house() from public, anon, authenticated;
update public.takt_prefs set house_name = false where house_name;
delete from public.seats; delete from public.founders;                      -- nur berechnete Werte, jederzeit aus den Stunden herleitbar

create or replace function private.tidy_rounds()
returns void
language plpgsql security definer set search_path = ''
as $$ begin
  update public.round_seats s set guest_name = null, guest_key = null from public.rounds r where r.id = s.round_id and s.guest_name is not null and r.starts_at < now() - interval '7 days';
  update public.tapins set guest_name = null, guest_key = null where guest_name is not null and done_at < now() - interval '7 days';
  delete from public.tapins where done_at is null and created_at < now() - interval '1 day';
  delete from public.rounds r where r.starts_at < now() - interval '1 day' and not exists (select 1 from public.round_seats s where s.round_id = r.id);
  delete from public.round_picks where created_at < now() - interval '8 days';   -- was nicht beidseitig war, erfährt nie jemand
end $$;
create or replace function private.tidy()
returns void
language plpgsql security definer set search_path = ''
as $$
declare alt boolean;
begin
  update public.halves set guest_name = null, guest_key = null where guest_name is not null and starts_at < now() - interval '7 days';
  update public.seconds set answer_a = null, answer_b = null where opened_at < now() - interval '7 days' and (answer_a is not null or answer_b is not null);
  update public.seconds set state = 'gone', answer_a = null, answer_b = null where state = 'live' and ends_at < now() - interval '14 days';
  delete from public.second_queue where seen_at < now() - interval '7 days';
  delete from public.date_offers where status in ('open', 'no', 'gone') and created_at < now() - interval '60 days';
  if to_regclass('backup_ab.stand') is not null then
    execute 'select exists (select 1 from backup_ab.stand where at < now() - interval ''30 days'')' into alt;
    if alt then drop schema backup_ab cascade; end if;
  end if;
  perform private.tidy_rounds();
end $$;

-- ── R8) Rechte ──────────────────────────────────────────────────────────────
do $$
declare f text;
begin
  foreach f in array array['is_woman(uuid)', 'dating_gender()', 'body_gender()', 'pair_up(uuid, uuid, boolean)', 'prove_partner(uuid)', 'vouch_n(uuid)', 'round_plan()', 'km(double precision, double precision, double precision, double precision)',
      'seat_ok(public.round_seats, timestamptz)', 'round_n(public.rounds)', 'level_of(uuid)', 'round_block(uuid, uuid)', 'open_rounds(uuid, text)', 'seat_json(public.round_seats, public.rounds, uuid)', 'round_json(public.rounds, uuid)',
      'seat_take(public.rounds, uuid, uuid, text, text)', 'guest_json(public.rounds, public.round_seats, public.round_seats)', 'words(uuid)', 'date_card(uuid, uuid)', 'tidy()', 'tidy_rounds()'] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['tapin_new()', 'vouch(uuid, boolean)', 'my_circle()', 'my_rounds(boolean)', 'take_seat(uuid)', 'confirm_seat(uuid)', 'leave_seat(uuid)', 'round_place(uuid, text)', 'round_pick(uuid, uuid, text)', 'claim_guest(text)', 'my_takt()',
      'tapin_scan(text)', 'tapin_done(text, text, text)', 'tapin_state(text, text)', 'round_link(text, text, text, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- Diese vier gehen auch ohne Konto (Gast-Links); jede prüft Code oder Schlüssel selbst
grant execute on function public.tapin_scan(text), public.tapin_done(text, text, text), public.tapin_state(text, text), public.round_link(text, text, text, text) to anon;

notify pgrst, 'reload schema';
commit;
