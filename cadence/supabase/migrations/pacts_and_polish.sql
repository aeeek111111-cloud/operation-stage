-- ════════════════════════════════════════════════════════════════════════════
--  AVRAN · Migration „Pacts“: verbindliche Woche mit 2 bis 6 Freunden, Einladungs-Link, Anstupsen
--
--  Voraussetzung: precision_events_i18n.sql ist gelaufen (Coach-Noten).
--  · Läuft als EINE Transaktion: Geht etwas schief, ändert sich gar nichts.
--  · Idempotent: Ein zweiter Lauf schadet nicht. Löscht keine vorhandenen Daten.
--  · Die Tabellen heißen week_pacts…, weil „pacts“ schon den alten Zweier-Duellen gehört.
-- ════════════════════════════════════════════════════════════════════════════
begin;

do $$
begin
  if to_regclass('public.hours') is null or to_regclass('public.takt_prefs') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'activities' and column_name = 'coach_score') then
    raise exception 'Bitte zuerst precision_events_i18n.sql ausführen. Es wurde nichts geändert.';
  end if;
end $$;

-- ── P1) Tabellen. Zugriff nur über die Funktionen unten ─────────────────────
create table if not exists public.week_pacts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  owner_id uuid references public.profiles(id) on delete set null,
  stake text not null check (char_length(stake) between 2 and 40),
  goal integer not null check (goal between 1 and 7),
  week date not null check (extract(isodow from week) = 1),          -- Montag
  created_at timestamptz not null default now()
);
create table if not exists public.week_pact_members (
  pact_id uuid not null references public.week_pacts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  week date not null,
  joined_at timestamptz not null default now(),
  primary key (pact_id, user_id),
  constraint week_pact_one_per_week unique (user_id, week)            -- ein Pact pro Woche, dafür richtig
);
create table if not exists public.week_pact_nudges (
  pact_id uuid not null references public.week_pacts(id) on delete cascade,
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now(),
  seen boolean not null default false,
  primary key (pact_id, from_user, to_user)
);
create index if not exists week_pacts_week_idx on public.week_pacts (week);
create index if not exists week_pact_nudges_to_idx on public.week_pact_nudges (to_user) where not seen;
create index if not exists week_pact_nudges_from_idx on public.week_pact_nudges (from_user);
alter table public.week_pacts enable row level security;
alter table public.week_pact_members enable row level security;
alter table public.week_pact_nudges enable row level security;
revoke all on table public.week_pacts, public.week_pact_members, public.week_pact_nudges from public, anon, authenticated;

-- ── P2) Rechnen ─────────────────────────────────────────────────────────────
create or replace function private.week_of(ts timestamptz)
returns date language sql stable set search_path = ''
as $$ select date_trunc('week', ts at time zone 'Europe/Berlin')::date $$;
create or replace function private.week_at(d date)
returns timestamptz language sql stable set search_path = ''
as $$ select d::timestamp at time zone 'Europe/Berlin' $$;
/* Was zählt: eine Stunde mit Server-Uhr und mindestens 20 aktiven Minuten, dazu das live getrackte Workout
   vom selben Start mit einer Coach-Note ab 6,0. Nachgetragene Workouts zählen nie. */
create or replace function private.pact_done(uid uuid, w date)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.hours h
   where h.user_id = uid and h.ended_at is not null and h.minutes >= 20
     and h.started_at >= private.week_at(w) and h.started_at < private.week_at(w + 7)
     and exists (select 1 from public.activities a where a.user_id = uid and a.source = 'gps' and a.minutes >= 20 and a.coach_score >= 6.0
                  and a.start_at between h.started_at - interval '15 minutes' and h.started_at + interval '15 minutes')
$$;
create or replace function private.week_pact_json(p public.week_pacts, me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', p.id, 'code', p.code, 'einsatz', p.stake, 'ziel', p.goal, 'beginn', private.week_at(p.week), 'ende', private.week_at(p.week + 7), 'meins', coalesce(p.owner_id = me, false),
    'leute', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'ich', m.user_id = me, 'name', private.first_name(m.user_id), 'foto', coalesce(f.photos[1], ''), 'n', private.pact_done(m.user_id, p.week),
        'gestupst', exists (select 1 from public.week_pact_nudges s where s.pact_id = p.id and s.from_user = me and s.to_user = m.user_id and s.at > now() - interval '12 hours')) order by m.user_id <> me, m.joined_at)
      from public.week_pact_members m join public.profiles f on f.id = m.user_id where m.pact_id = p.id and (m.user_id = me or not private.is_blocked(m.user_id, me))), '[]'::jsonb))
$$;

-- ── P3) Funktionen für die App ──────────────────────────────────────────────
create or replace function public.my_week_pacts()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); w date := private.week_of(now()); l jsonb; s jsonb;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from public.week_pacts p where p.week < current_date - 60;   -- nach 60 Tagen ist alles weg
  select coalesce(jsonb_agg(private.week_pact_json(p, me) order by p.week), '[]'::jsonb) into l
    from public.week_pact_members m join public.week_pacts p on p.id = m.pact_id where m.user_id = me and m.week >= w - 7;
  -- Jeder Stups kommt genau einmal an
  with neu as (update public.week_pact_nudges n set seen = true where n.to_user = me and not n.seen returning n.from_user, n.at)
  select coalesce(jsonb_agg(private.first_name(neu.from_user) order by neu.at desc), '[]'::jsonb) into s from neu where neu.at > now() - interval '3 days' and not private.is_blocked(neu.from_user, me);
  return jsonb_build_object('pacts', l, 'stupser', s);
end $$;

/* Ein eigener Pact, in dem noch niemand sonst ist, macht Platz. Mit Freunden darin bleibt er stehen. */
create or replace function private.pact_room(me uuid, w date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare alt uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('week_pact:' || me::text, 0));
  select m.pact_id into alt from public.week_pact_members m where m.user_id = me and m.week = w;
  if alt is null then return; end if;
  if (select count(*) from public.week_pact_members m where m.pact_id = alt) > 1 then raise exception 'pact exists' using errcode = 'P0001'; end if;
  delete from public.week_pacts where id = alt;
end $$;

create or replace function public.pact_new(p_stake text, p_goal integer, p_next boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); w date := private.week_of(now()); x text := regexp_replace(trim(coalesce(p_stake, '')), '[<>[:cntrl:]]', '', 'g'); p public.week_pacts;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if char_length(x) not between 2 and 40 or p_goal is null or p_goal not between 1 and 7 then raise exception 'bad pact' using errcode = 'P0001'; end if;
  if x ~* '(https?:|www\.|@|[0-9]{6,})' then raise exception 'no contacts' using errcode = 'P0001'; end if;
  if x ~* '([€$£]|\m(euros?|eur|dollars?|usd|bitcoin|paypal)\M)' then raise exception 'no money' using errcode = 'P0001'; end if;   -- Einladungen, keine Wetten um Geld
  if coalesce(p_next, false) then w := w + 7; end if;
  perform private.pact_room(me, w);
  insert into public.week_pacts (owner_id, stake, goal, week) values (me, x, p_goal, w) returning * into p;
  insert into public.week_pact_members (pact_id, user_id, week) values (p.id, me, w);
  return private.week_pact_json(p, me);
end $$;

/* Der Link. Ansehen geht ohne Konto und zeigt nur Vornamen und Stand, mitmachen braucht ein Konto. */
create or replace function public.pact_link(p_code text, p_do text default 'sehen')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); p public.week_pacts; dabei boolean; k integer;
begin
  select * into p from public.week_pacts where code = lower(coalesce(p_code, ''));
  if not found or private.week_at(p.week + 7) <= now() then return null; end if;
  if me is not null and exists (select 1 from public.week_pact_members m where m.pact_id = p.id and private.is_blocked(m.user_id, me)) then return null; end if;
  if p_do = 'ja' then
    if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
    if not exists (select 1 from public.week_pact_members m where m.pact_id = p.id and m.user_id = me) then
      perform private.pact_room(me, p.week);
      perform 1 from public.week_pacts x where x.id = p.id for update; if not found then return null; end if;
      select count(*) into k from public.week_pact_members m where m.pact_id = p.id;
      if k >= 6 then raise exception 'pact full' using errcode = 'P0001'; end if;
      insert into public.week_pact_members (pact_id, user_id, week) values (p.id, me, p.week);
    end if;
  end if;
  dabei := me is not null and exists (select 1 from public.week_pact_members m where m.pact_id = p.id and m.user_id = me);
  return jsonb_build_object('einsatz', p.stake, 'ziel', p.goal, 'beginn', private.week_at(p.week), 'ende', private.week_at(p.week + 7), 'dabei', dabei, 'von', coalesce(private.first_name(p.owner_id), ''),
    'voll', (select count(*) >= 6 from public.week_pact_members m where m.pact_id = p.id),
    'leute', coalesce((select jsonb_agg(jsonb_build_object('name', private.first_name(m.user_id), 'n', private.pact_done(m.user_id, p.week)) order by m.joined_at) from public.week_pact_members m where m.pact_id = p.id), '[]'::jsonb));
end $$;

create or replace function public.pact_leave(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); p public.week_pacts;
begin
  select * into p from public.week_pacts where id = p_id for update;
  if not found or private.week_at(p.week + 7) <= now() then return; end if;    -- eine vorbei gegangene Woche bleibt, wie sie war
  delete from public.week_pact_members where pact_id = p_id and user_id = me;
  if not found then return; end if;
  delete from public.week_pact_nudges where pact_id = p_id and me in (from_user, to_user);
  if not exists (select 1 from public.week_pact_members m where m.pact_id = p_id) then delete from public.week_pacts where id = p_id; end if;
end $$;

create or replace function public.pact_nudge(p_id uuid, p_to uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); p public.week_pacts;
begin
  select * into p from public.week_pacts where id = p_id;
  if not found or me is null or p_to = me or now() < private.week_at(p.week) or now() >= private.week_at(p.week + 7)
     or (select count(*) from public.week_pact_members m where m.pact_id = p_id and m.user_id in (me, p_to)) <> 2 or private.is_blocked(me, p_to) or private.pact_done(p_to, p.week) >= p.goal then
    raise exception 'not now' using errcode = 'P0001';
  end if;
  insert into public.week_pact_nudges as n (pact_id, from_user, to_user) values (p_id, me, p_to)
    on conflict (pact_id, from_user, to_user) do update set at = now(), seen = false where n.at < now() - interval '12 hours';
  if not found then raise exception 'nudged already' using errcode = 'P0001'; end if;
end $$;

-- ── P4) Rechte ──────────────────────────────────────────────────────────────
do $$
declare f text;
begin
  foreach f in array array['week_of(timestamptz)', 'week_at(date)', 'pact_done(uuid, date)', 'week_pact_json(public.week_pacts, uuid)', 'pact_room(uuid, date)'] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['my_week_pacts()', 'pact_new(text, integer, boolean)', 'pact_link(text, text)', 'pact_leave(uuid)', 'pact_nudge(uuid, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.pact_link(text, text) to anon;   -- der Link lässt sich ohne App im Browser ansehen

notify pgrst, 'reload schema';
commit;
