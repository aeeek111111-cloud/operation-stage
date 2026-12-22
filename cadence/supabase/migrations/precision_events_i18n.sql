-- Präzisions-Tracking mit Note · Sport-Events weltweit · drei Sprachen
-- Eine Datei für alles. Mehrfach ausführbar, löscht keine Daten von Nutzern.
begin;
create schema if not exists private;

-- ── P1) Workout-Note und Messwerte ──────────────────────────────────────────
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

-- KI kostet Geld: pro Mensch und Tag höchstens 15 Auswertungen und 10 Importe
create table if not exists private.coach_calls (
  user_id uuid not null references auth.users(id) on delete cascade, day date not null, n integer not null default 0, primary key (user_id, day)
);
create table if not exists private.import_calls (
  user_id uuid not null references auth.users(id) on delete cascade, day date not null, n integer not null default 0, primary key (user_id, day)
);
revoke all on table private.coach_calls, private.import_calls from public, anon, authenticated;
create or replace function public.coach_take()
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); heute date := (now() at time zone 'Europe/Berlin')::date; stand integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from private.coach_calls c where c.user_id = me and c.day < heute;
  insert into private.coach_calls as c (user_id, day, n) values (me, heute, 1) on conflict (user_id, day) do update set n = c.n + 1 where c.n < 15 returning c.n into stand;
  return stand is not null;
end $$;
create or replace function public.import_take()
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); heute date := (now() at time zone 'Europe/Berlin')::date; stand integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from private.import_calls c where c.user_id = me and c.day < heute;
  insert into private.import_calls as c (user_id, day, n) values (me, heute, 1) on conflict (user_id, day) do update set n = c.n + 1 where c.n < 10 returning c.n into stand;
  return stand is not null;
end $$;

-- ── P2) Sport-Events ────────────────────────────────────────────────────────
-- kind: event = Termin · spot = fester Treffpunkt ohne Termin. all_day: Startzeit unbekannt, date_time steht dann auf 12:00 vor Ort, das ist fast überall auf der Welt derselbe Tag.
create table if not exists public.sport_events (
  id               uuid primary key default gen_random_uuid(),
  slug             text unique check (char_length(slug) <= 200),               -- fester Schlüssel für Startdaten und Auto-Sync
  kind             text not null default 'event' check (kind in ('event', 'spot')),
  title            text not null check (char_length(title) between 3 and 90),
  sport_type       text not null check (sport_type ~ '^[a-z]{2,24}$'),
  date_time        timestamptz, ends_at timestamptz,
  all_day          boolean not null default true,
  date_tbc         boolean not null default false,                              -- nur der Monat steht fest
  tz               text not null default 'Europe/Berlin',
  city             text not null check (char_length(city) between 2 and 80),
  country          text not null check (country ~ '^[A-Z]{2}$'),
  address          text not null default '' check (char_length(address) <= 160),
  approx           boolean not null default false,                              -- Startpunkt vom Veranstalter noch nicht genau genannt
  lat              double precision not null check (lat between -90 and 90),
  lng              double precision not null check (lng between -180 and 180),
  instagram_handle text check (instagram_handle ~ '^[A-Za-z0-9._]{1,30}$'),
  tiktok_handle    text check (tiktok_handle ~ '^[A-Za-z0-9._]{1,30}$'),
  source_url       text check (source_url ~ '^https://' and char_length(source_url) <= 300),
  description_de   text not null default '' check (char_length(description_de) <= 400),
  description_en   text not null default '' check (char_length(description_en) <= 400),
  description_fr   text not null default '' check (char_length(description_fr) <= 400),
  verified         boolean not null default false,
  hidden           boolean not null default false,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  check (kind = 'spot' or date_time is not null)
);
create index if not exists sport_events_when_idx on public.sport_events (date_time) where not hidden;
create index if not exists sport_events_by_idx on public.sport_events (created_by, created_at) where created_by is not null;
create table if not exists public.sport_event_going (
  event_id uuid not null references public.sport_events (id) on delete cascade, user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(), primary key (event_id, user_id)
);
create index if not exists sport_event_going_user_idx on public.sport_event_going (user_id);
create table if not exists private.event_reports (
  event_id uuid not null references public.sport_events (id) on delete cascade, user_id uuid not null references auth.users (id) on delete cascade, created_at timestamptz not null default now(), primary key (event_id, user_id)
);
-- Alles läuft über Funktionen: Wer hingeht, sieht niemand als Liste, nur die Zahl
alter table public.sport_events enable row level security;
alter table public.sport_event_going enable row level security;
revoke all on table public.sport_events, public.sport_event_going from public, anon, authenticated;
revoke all on table private.event_reports from public, anon, authenticated;

-- 4er-Runden zu einem Event laufen über die vorhandenen Runden, tauchen aber nicht im Wochenplan auf
alter table public.rounds add column if not exists event_id uuid references public.sport_events (id) on delete cascade;
create index if not exists rounds_event_idx on public.rounds (event_id) where event_id is not null;
alter table public.rounds drop constraint if exists rounds_audience_check;
alter table public.rounds add constraint rounds_audience_check check (audience in ('all', 'women', 'event'));

create or replace function private.event_json(e public.sport_events, me uuid, lang text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', e.id, 'art', e.kind, 'title', e.title, 'sport', e.sport_type, 'start', e.date_time, 'ende', e.ends_at, 'ganz', e.all_day, 'tbc', e.date_tbc, 'tz', e.tz,
    'stadt', e.city, 'land', e.country, 'adresse', e.address, 'ca', e.approx, 'lat', e.lat, 'lng', e.lng, 'ig', e.instagram_handle, 'tt', e.tiktok_handle, 'url', e.source_url,
    'text', case lang when 'fr' then coalesce(nullif(e.description_fr, ''), nullif(e.description_en, ''), e.description_de) when 'en' then coalesce(nullif(e.description_en, ''), e.description_de) else coalesce(nullif(e.description_de, ''), e.description_en) end,
    'sicher', e.verified, 'meins', coalesce(e.created_by = me, false),
    'n', (select count(*) from public.sport_event_going g where g.event_id = e.id), 'dabei', exists (select 1 from public.sport_event_going g where g.event_id = e.id and g.user_id = me),
    'runde', (select r.id from public.rounds r join public.round_seats s on s.round_id = r.id where r.event_id = e.id and s.user_id = me and s.off_at is null limit 1),
    'suchen', (select count(*) from public.rounds r join public.round_seats s on s.round_id = r.id where r.event_id = e.id and s.off_at is null and r.starts_at > now()))
$$;
create or replace function public.sport_events_list(p_lang text default 'de')
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(private.event_json(q, me, p_lang) order by q.date_time nulls last, q.title)
    from (select e.* from public.sport_events e
           where not e.hidden and (e.kind = 'spot' or coalesce(e.ends_at, e.date_time) > now() - interval '12 hours') and (e.created_by is null or e.created_by = me or not private.is_blocked(e.created_by, me))
           order by e.date_time nulls first limit 600) q), '[]'::jsonb);
end $$;

create or replace function public.event_go(p_event uuid, p_on boolean, p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); e public.sport_events;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into e from public.sport_events where id = p_event and not hidden;
  if not found or (e.kind = 'event' and coalesce(e.ends_at, e.date_time) < now() - interval '12 hours') then raise exception 'event gone' using errcode = 'P0002'; end if;
  if p_on then insert into public.sport_event_going (event_id, user_id) values (e.id, me) on conflict do nothing;
  else delete from public.sport_event_going where event_id = e.id and user_id = me; end if;
  return private.event_json(e, me, p_lang);
end $$;

-- Eigene Events: Der Server prüft Ort, Zeit, Links und Dubletten. Sie gehen sofort auf die Karte, ohne Haken.
create or replace function public.event_add(p jsonb, p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); e public.sport_events; w timestamptz; zone text := coalesce(p->>'tz', 'Europe/Berlin'); tag text := coalesce(p->>'tag', ''); uhr text := nullif(p->>'uhr', ''); la double precision; lo double precision;
  t text := btrim(regexp_replace(coalesce(p->>'title', ''), '\s+', ' ', 'g')); u text := nullif(btrim(coalesce(p->>'url', '')), '');
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles x where x.id = me) then raise exception 'no profile' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('avran.event'), hashtext(me::text));
  if (select count(*) from public.sport_events x where x.created_by = me and x.created_at > now() - interval '24 hours') >= 5 then raise exception 'too many events' using errcode = 'P0001'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = zone) then zone := 'Europe/Berlin'; end if;
  if tag !~ '^\d{4}-\d{2}-\d{2}$' or (uhr is not null and uhr !~ '^([01]\d|2[0-3]):[0-5]\d$') then raise exception 'bad date' using errcode = '22007'; end if;
  begin w := (tag || ' ' || coalesce(uhr, '12:00'))::timestamp at time zone zone; exception when others then raise exception 'bad date' using errcode = '22007'; end;
  if w < now() - interval '1 day' or w > now() + interval '2 years' then raise exception 'bad date' using errcode = '22007'; end if;
  begin la := (p->>'lat')::double precision; lo := (p->>'lng')::double precision; exception when others then raise exception 'bad place' using errcode = '22023'; end;
  if la is null or lo is null or abs(la) > 90 or abs(lo) > 180 or (la = 0 and lo = 0) then raise exception 'bad place' using errcode = '22023'; end if;
  if char_length(t) not between 3 and 90 or coalesce(p->>'sport', '') !~ '^[a-z]{2,24}$' or char_length(btrim(coalesce(p->>'stadt', ''))) not between 2 and 80 or coalesce(p->>'land', '') !~ '^[A-Z]{2}$' then raise exception 'incomplete' using errcode = '22023'; end if;
  -- Nur Links zu bekannten Event-Seiten, damit niemand über die Karte phisht
  if u is not null and u !~* '^https://([a-z0-9-]+\.)*(instagram\.com|tiktok\.com|strava\.com|luma\.com|lu\.ma|eventbrite\.[a-z.]{2,6}|hyrox\.com|meetup\.com)(/|$)' then u := null; end if;
  -- Dublette: derselbe Post oder am selben Tag, im selben Umkreis, dieselbe Sportart
  select x.* into e from public.sport_events x where not x.hidden and x.kind = 'event'
    and ((u is not null and x.source_url = u and x.created_by is not null) or (abs(extract(epoch from x.date_time - w)) < 86400 and private.km(x.lat, x.lng, la, lo) < 1.5 and x.sport_type = p->>'sport')) order by x.verified desc, x.created_at limit 1;
  if found then
    insert into public.sport_event_going (event_id, user_id) values (e.id, me) on conflict do nothing;
    return private.event_json(e, me, p_lang) || jsonb_build_object('neu', false);
  end if;
  insert into public.sport_events (title, sport_type, date_time, all_day, tz, city, country, address, lat, lng, instagram_handle, tiktok_handle, source_url, description_de, description_en, description_fr, created_by)
    values (t, p->>'sport', w, uhr is null, zone, btrim(p->>'stadt'), p->>'land', left(btrim(coalesce(p->>'adresse', '')), 160), la, lo,
      (select m[1] from regexp_match(coalesce(p->>'ig', ''), '^@?([A-Za-z0-9._]{1,30})$') m), (select m[1] from regexp_match(coalesce(p->>'tt', ''), '^@?([A-Za-z0-9._]{1,30})$') m), u,
      left(btrim(coalesce(p->>'de', '')), 400), left(btrim(coalesce(p->>'en', '')), 400), left(btrim(coalesce(p->>'fr', '')), 400), me) returning * into e;
  insert into public.sport_event_going (event_id, user_id) values (e.id, me);
  return private.event_json(e, me, p_lang) || jsonb_build_object('neu', true);
end $$;
create or replace function public.event_delete(p_event uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.sport_events e where e.id = p_event and e.created_by = (select auth.uid()) and not e.verified; return found;
end $$;
-- Drei Meldungen von verschiedenen Menschen nehmen ein Mitglieder-Event von der Karte
create or replace function public.event_report(p_event uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  insert into private.event_reports (event_id, user_id) select e.id, me from public.sport_events e where e.id = p_event on conflict do nothing;
  update public.sport_events e set hidden = true where e.id = p_event and not e.verified and (select count(*) from private.event_reports r where r.event_id = e.id) >= 3;
  return true;
end $$;

-- Platz in einer Runde: Event-Runden zählen getrennt, damit ein Marathon im Herbst nicht deine Woche blockiert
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
    if (select count(*) from public.round_seats s join public.rounds x on x.id = s.round_id where s.user_id = me and s.off_at is null and x.starts_at > now() and (x.audience = 'event') = (r.audience = 'event')) >= (case when r.audience = 'event' then 6 else 3 end) then raise exception 'too many seats' using errcode = 'P0001'; end if;
    if (select count(*) from public.round_seats s where s.user_id = me and s.created_at > now() - interval '24 hours') >= 8 then raise exception 'too many seats' using errcode = 'P0001'; end if;
  end if;
  -- Wer in den letzten 24 Stunden zusagt, hat damit schon bestätigt
  insert into public.round_seats (round_id, user_id, code, invited_by, guest_name, guest_key, confirmed_at)
    values (r.id, me, substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), inv, n, k, case when r.starts_at < now() + interval '24 hours' then now() end);
end $$;
create or replace function public.event_round(p_event uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); e public.sport_events; r public.rounds;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into e from public.sport_events where id = p_event and not hidden;
  if not found or e.kind <> 'event' or e.date_tbc or e.date_time < now() + interval '1 hour' then raise exception 'round gone' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtext('avran.eventrunde'), hashtext(e.id::text));
  select x.* into r from public.rounds x join public.round_seats s on s.round_id = x.id where x.event_id = e.id and s.user_id = me and s.off_at is null limit 1;
  if not found then
    -- vollste Runde zuerst, damit sie sich füllen
    select x.* into r from public.rounds x where x.event_id = e.id and x.starts_at = e.date_time and private.round_n(x) < 4 and not private.round_block(x.id, me) order by private.round_n(x) desc, x.created_at limit 1;
    if not found then
      -- slot: ev = nur der Tag steht fest · et = mit Uhrzeit
      insert into public.rounds (slot, sport, title, dur, city, lat, lng, starts_at, audience, event_id)
        values ((case when e.all_day then 'ev' else 'et' end) || left(replace(e.id::text, '-', ''), 22), e.sport_type, left(e.title, 80), case when e.all_day then 240 else 120 end, e.city, e.lat, e.lng, e.date_time, 'event', e.id) returning * into r;
    end if;
    perform private.seat_take(r, me, null, null, null);
  end if;
  insert into public.sport_event_going (event_id, user_id) values (e.id, me) on conflict do nothing;
  return private.round_json(r, me);
end $$;
-- Verschiebt sich ein Event, ziehen seine Runden mit
create or replace function private.event_moved()
returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  if new.date_time is distinct from old.date_time then update public.rounds set starts_at = new.date_time where event_id = new.id and starts_at > now(); end if;
  return new;
end $$;
drop trigger if exists sport_events_moved on public.sport_events;
create trigger sport_events_moved after update of date_time on public.sport_events for each row execute function private.event_moved();

-- Gast-Link: sagt jetzt auch, ob die Uhrzeit feststeht
create or replace function private.guest_json(r public.rounds, i public.round_seats, s public.round_seats)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('sport', r.sport, 'title', r.title, 'slot', r.slot, 'starts_at', r.starts_at, 'dur', r.dur, 'stadt', r.city, 'von', coalesce(private.first_name(i.user_id), 'Jemand'), 'n', private.round_n(r), 'frauen', r.audience = 'women',
    'dabei', s.id is not null, 'name', s.guest_name, 'ort', case when s.id is not null then r.place end, 'fest', s.confirmed_at is not null,
    'fragen', s.id is not null and s.confirmed_at is null and now() between r.starts_at - interval '24 hours' and r.starts_at - interval '3 hours',
    'frei', s.id is null and r.starts_at > now() and i.off_at is null and private.round_n(r) < 6 and not exists (select 1 from public.round_seats g where g.invited_by = i.id and g.off_at is null))
$$;
-- Verlässlichkeit: Event-Runden bleiben außen vor, weil dort niemand die genaue Startzeit kennt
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
     where s.user_id = uid and r.audience <> 'event' and s.confirmed_at is not null and (s.off_at is null or s.off_at between r.starts_at - interval '3 hours' and r.starts_at)
       and (select count(*) from public.round_seats x where x.round_id = r.id and x.confirmed_at is not null and (x.off_at is null or x.off_at > r.starts_at - interval '3 hours')) >= 3
  )
  select k.at, k.gilt and (exists (select 1 from public.hours x where x.user_id = uid and x.minutes >= 20 and x.started_at between k.at - interval '30 minutes' and k.at + interval '30 minutes')
      or (k.runde and exists (select 1 from public.tapins t where uid in (t.owner_id, t.other_id) and t.done_at is not null and t.scanned_at between k.at - interval '30 minutes' and k.at + interval '3 hours')))
    from k where k.at < now() - interval '45 minutes'
$$;

-- ── P3) Rechte ──────────────────────────────────────────────────────────────
do $$
declare f text;
begin
  foreach f in array array['event_json(public.sport_events, uuid, text)', 'seat_take(public.rounds, uuid, uuid, text, text)', 'guest_json(public.rounds, public.round_seats, public.round_seats)', 'words(uuid)', 'event_moved()'] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['coach_take()', 'import_take()', 'sport_events_list(text)', 'event_go(uuid, boolean, text)', 'event_add(jsonb, text)', 'event_delete(uuid)', 'event_report(uuid)', 'event_round(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ── P4) Echte Termine ───────────────────────────────────────────────────────
-- Stand 22.12.2026, geprüft auf den Seiten der Veranstalter (HYROX: offizieller Kalender). Koordinaten: OpenStreetMap.
insert into public.sport_events (slug, kind, title, sport_type, date_time, ends_at, date_tbc, tz, city, country, address, approx, lat, lng, instagram_handle, tiktok_handle, source_url, description_de, description_en, description_fr, verified)
values
  ('mc-run-2027', 'event', 'Monaco Run Gramaglia', 'run', timestamp '2027-02-13 12:00' at time zone 'Europe/Monaco', timestamp '2027-02-14 20:00' at time zone 'Europe/Monaco', false, 'Europe/Monaco', 'Monaco', 'MC', 'Quai Albert 1er, Port Hercule, 98000 Monaco', false, 43.7348, 7.4213, null, null, 'https://www.monacorun.com/', '5 km, 10 km, City Trail und Trail. Alle starten am Port Hercule.', '5 km, 10 km, City Trail and trail run. All start at Port Hercule.', '5 km, 10 km, City Trail et trail. Départs au Port Hercule.', true),
  ('nice-promclassic-2027', 'event', 'Prom''Classic', 'run', timestamp '2027-01-10 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Nizza', 'FR', 'Promenade des Anglais, 06000 Nice', true, 43.69497, 7.2656, null, null, 'https://www.promclassic.com/', '10 km.', '10 km.', '10 km.', true),
  ('nice-cannes-2027', 'event', 'Marathon des Alpes-Maritimes Nice-Cannes', 'run', timestamp '2027-11-07 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Nizza', 'FR', 'Promenade des Anglais, 06000 Nice', true, 43.69497, 7.2656, null, null, 'https://www.marathon06.com/', '42,2 km. Von Nizza am Meer entlang bis Cannes.', '42.2 km. From Nice along the sea to Cannes.', '42,2 km. De Nice à Cannes, le long de la mer.', true),
  ('st-tropez-2027', 'event', 'Marathon du Golfe de Saint-Tropez', 'run', timestamp '2027-03-14 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Saint-Tropez', 'FR', 'Saint-Tropez', true, 43.27272, 6.64052, null, null, 'https://marathondugolfedesainttropez.com/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('paris-14e-2027', 'event', 'Les 10 km du 14e', 'run', timestamp '2027-01-17 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', '2 place Ferdinand Brunot, 75014 Paris', false, 48.83309, 2.32688, null, null, 'https://www.paris.fr/pages/l-agenda-des-courses-parisiennes-2027-37305', '10 km.', '10 km.', '10 km.', true),
  ('paris-montmartre-2027', 'event', '10K Montmartre', 'run', timestamp '2027-01-24 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', '1 place Jules Joffrin, 75018 Paris', false, 48.89209, 2.34445, null, null, 'https://www.paris.fr/pages/l-agenda-des-courses-parisiennes-2027-37305', '10 km.', '10 km.', '10 km.', true),
  ('paris-champs-2027', 'event', 'Les 10 km des Champs-Élysées', 'run', timestamp '2027-02-07 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', 'Avenue des Champs-Élysées, Pavillon Ledoyen, 75008 Paris', false, 48.8661, 2.31649, null, null, 'https://www.paris.fr/pages/l-agenda-des-courses-parisiennes-2027-37305', '10 km.', '10 km.', '10 km.', true),
  ('paris-valentin-2027', 'event', 'Course de la Saint-Valentin', 'run', timestamp '2027-02-13 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', 'Parc des Buttes-Chaumont, place Armand-Carrel, 75019 Paris', false, 48.88264, 2.38211, null, null, 'https://www.paris.fr/pages/l-agenda-des-courses-parisiennes-2027-37305', '5 km zu zweit oder 10 km allein.', '5 km as a duo or 10 km solo.', '5 km en duo ou 10 km en solo.', true),
  ('paris-semi-2027', 'event', 'HOKA Semi de Paris', 'run', timestamp '2027-03-07 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', 'Paris', true, 48.8566, 2.3522, null, null, 'https://www.sortiraparis.com/en/what-to-do-in-paris/sport-wellness/articles/210126-paris-half-marathon-2027-when-it-takes-place-and-how-to-register', '21,1 km.', '21.1 km.', '21,1 km.', true),
  ('paris-ecotrail-2027', 'event', 'EcoTrail Paris', 'trail', timestamp '2027-03-20 12:00' at time zone 'Europe/Paris', timestamp '2027-03-21 20:00' at time zone 'Europe/Paris', false, 'Europe/Paris', 'Paris', 'FR', 'Paris', true, 48.85826, 2.2945, 'ecotrailparis', 'ecotrailparis', 'https://www.ecotrailparis.com/', '10 bis 120 km. Der Startort hängt von der Distanz ab.', '10 to 120 km. The start depends on your distance.', 'De 10 à 120 km. Le départ dépend de la distance.', true),
  ('paris-sinequanon-2027', 'event', 'Sine Qua Non Run', 'run', timestamp '2027-03-27 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', 'Place de la République, Paris', false, 48.86754, 2.36396, null, null, 'https://www.paris.fr/pages/l-agenda-des-courses-parisiennes-2027-37305', '5,5 / 10 km. Lauf gegen sexualisierte Gewalt.', '5.5 / 10 km. A run against sexual violence.', '5,5 / 10 km. La course contre les violences sexistes et sexuelles.', true),
  ('paris-marathon-2027', 'event', 'ASICS Marathon de Paris', 'run', timestamp '2027-04-04 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', 'Paris', true, 48.86749, 2.31443, 'paris.marathon', 'paris.marathon', 'https://www.asicsmarathondeparis.com/fr', '42,2 km. 50. Ausgabe. Start und Strecke zeigt der Veranstalter Anfang 2027.', '42.2 km. 50th edition. Start and course will be revealed in early 2027.', '42,2 km. 50e édition. Départ et parcours dévoilés début 2027.', true),
  ('paris-education-2027', 'event', 'Les 10 km de l''éducation', 'run', timestamp '2027-04-18 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', 'Bois de Boulogne, rond-point du Bout des Lacs, 75016 Paris', false, 48.86352, 2.26108, null, null, 'https://www.paris.fr/pages/l-agenda-des-courses-parisiennes-2027-37305', '10 km.', '10 km.', '10 km.', true),
  ('paris-adidas-2027', 'event', 'adidas 10K Paris', 'run', timestamp '2027-05-23 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Paris', 'FR', 'Avenue Raymond Poincaré, 75016 Paris', true, 48.86644, 2.28616, 'adidas10kparis', 'adidas10kparis', 'https://www.adidas10kparis.fr/fr', '10 km.', '10 km.', '10 km.', true),
  ('lyon-2027', 'event', 'Run in Lyon', 'run', timestamp '2027-10-03 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Lyon', 'FR', 'Lyon', true, 45.75766, 4.83243, 'run_in_lyon', null, 'https://www.runinlyon.com/fr', '42,2 / 21,1 / 10 km.', '42.2 / 21.1 / 10 km.', '42,2 / 21,1 / 10 km.', true),
  ('marseille-cassis-2027', 'event', 'Marseille-Cassis', 'run', timestamp '2027-10-31 12:00' at time zone 'Europe/Paris', null, false, 'Europe/Paris', 'Marseille', 'FR', 'Orange Vélodrome, 3 boulevard Michelet, 13008 Marseille', false, 43.26985, 5.39591, 'marscassis', 'marscassis', 'https://www.marseille-cassis.com/fr/', '20 km. Über den Col de la Gineste bis ans Meer.', '20 km. Over the Col de la Gineste down to the sea.', '20 km. Par le col de la Gineste jusqu''à la mer.', true),
  ('bordeaux-2027', 'event', 'Marathon de Bordeaux', 'run', timestamp '2027-11-07 12:00' at time zone 'Europe/Paris', null, true, 'Europe/Paris', 'Bordeaux', 'FR', 'Bordeaux', true, 44.84146, -0.57038, null, null, 'https://www.marathonbordeaux.fr/', '42,2 / 21,1 / 10 / 5 km.', '42.2 / 21.1 / 10 / 5 km.', '42,2 / 21,1 / 10 / 5 km.', true),
  ('nantes-2027', 'event', 'Abalone Marathon de Nantes', 'run', timestamp '2027-04-24 12:00' at time zone 'Europe/Paris', timestamp '2027-04-25 20:00' at time zone 'Europe/Paris', false, 'Europe/Paris', 'Nantes', 'FR', 'Nantes', true, 47.21864, -1.55414, 'marathonnantes', null, 'https://www.marathondenantes.com/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('annecy-2027', 'event', 'Marathon du Lac d''Annecy', 'run', timestamp '2027-04-24 12:00' at time zone 'Europe/Paris', timestamp '2027-04-25 20:00' at time zone 'Europe/Paris', false, 'Europe/Paris', 'Annecy', 'FR', 'Annecy', true, 45.89923, 6.12888, null, null, 'https://www.campus.coach/blog/calendrier-des-marathons', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('montblanc-2027', 'event', 'Marathon du Mont-Blanc', 'trail', timestamp '2027-06-24 12:00' at time zone 'Europe/Paris', timestamp '2027-06-27 20:00' at time zone 'Europe/Paris', false, 'Europe/Paris', 'Chamonix', 'FR', 'Chamonix-Mont-Blanc', true, 45.92341, 6.86879, 'marathondumontblanc', null, 'https://www.marathonmontblanc.fr/', '42 km.', '42 km.', '42 km.', true),
  ('duesseldorf-2027', 'event', 'Uniper Düsseldorf Marathon', 'run', timestamp '2027-04-18 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Düsseldorf', 'DE', 'Düsseldorf', true, 51.227, 6.771, 'duesseldorfmarathon', null, 'https://www.uniper-duesseldorfmarathon.de/', '42,2 / 21,1 km.', '42.2 / 21.1 km.', '42,2 / 21,1 km.', true),
  ('koeln-2027', 'event', 'Generali Köln Marathon', 'run', timestamp '2027-10-03 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Köln', 'DE', 'Ottoplatz, 50679 Köln', true, 50.94009, 6.97438, 'generalikoelnmarathon', null, 'https://generali-koeln-marathon.de/', '42,2 / 21,1 / 4 km.', '42.2 / 21.1 / 4 km.', '42,2 / 21,1 / 4 km.', true),
  ('duisburg-2027', 'event', 'Rhein-Ruhr-Marathon', 'run', timestamp '2027-05-02 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Duisburg', 'DE', 'Duisburg', true, 51.40907, 6.77864, 'rheinruhrmarathon_duisburg', null, 'https://www.rhein-ruhr-marathon.de/', '42,2 / 21,1 km.', '42.2 / 21.1 km.', '42,2 / 21,1 km.', true),
  ('bonn-2027', 'event', 'Deutsche Post Marathon Bonn', 'run', timestamp '2027-04-11 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Bonn', 'DE', 'Bonn', true, 50.73533, 7.10224, null, null, 'https://www.deutschepost-marathonbonn.de/', '42,2 / 21,1 / 10 km.', '42.2 / 21.1 / 10 km.', '42,2 / 21,1 / 10 km.', true),
  ('muenster-2027', 'event', 'Volksbank-Münster-Marathon', 'run', timestamp '2027-09-12 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Münster', 'DE', 'Schlossplatz, 48149 Münster', true, 51.96472, 7.61594, 'muenstermarathon', null, 'https://www.volksbank-muenster-marathon.de/', '42,2 / 28 / 10 / 6,2 km.', '42.2 / 28 / 10 / 6.2 km.', '42,2 / 28 / 10 / 6,2 km.', true),
  ('wuppertal-2027', 'event', 'Schwebebahn-Lauf', 'run', timestamp '2027-06-13 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Wuppertal', 'DE', 'Wuppertal', true, 51.26402, 7.17804, 'schwebebahnlauf', null, 'https://schwebebahn-lauf.de/', '21,1 / 10 / 5 km.', '21.1 / 10 / 5 km.', '21,1 / 10 / 5 km.', true),
  ('hermannslauf-2027', 'event', 'Hermannslauf', 'trail', timestamp '2027-04-25 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Detmold', 'DE', 'Hermannsdenkmal, 32760 Detmold', false, 51.91165, 8.83948, 'hermannslauf', null, 'https://hermannslauf.de/', '31,1 km. Vom Hermannsdenkmal nach Bielefeld.', '31.1 km. From the Hermannsdenkmal to Bielefeld.', '31,1 km. Du Hermannsdenkmal à Bielefeld.', true),
  ('remscheid-2027', 'event', 'Röntgenlauf', 'trail', timestamp '2027-10-31 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Remscheid', 'DE', 'Remscheid-Lennep', true, 51.19076, 7.25291, null, null, 'https://www.hdsports.org/running/germany-races-running-calendar', '63,3 / 42,2 / 21,1 / 10 / 5 km.', '63.3 / 42.2 / 21.1 / 10 / 5 km.', '63,3 / 42,2 / 21,1 / 10 / 5 km.', true),
  ('berlin-halb-2027', 'event', 'Generali Berliner Halbmarathon', 'run', timestamp '2027-04-04 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Berlin', 'DE', 'Straße des 17. Juni, 10785 Berlin', true, 52.51373, 13.33781, 'berlinerhalbmarathon', null, 'https://www.generali-berliner-halbmarathon.de/', '21,1 km.', '21.1 km.', '21,1 km.', true),
  ('berlin-2027', 'event', 'Generali Berlin-Marathon', 'run', timestamp '2027-09-26 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Berlin', 'DE', 'Straße des 17. Juni, 10785 Berlin', true, 52.51373, 13.33781, 'berlinmarathon', 'berlinmarathon', 'https://www.bmw-berlin-marathon.com/', '42,2 km. World Marathon Major.', '42.2 km. World Marathon Major.', '42,2 km. World Marathon Major.', true),
  ('berlin-s25-2027', 'event', 'S 25 Berlin', 'run', timestamp '2027-04-18 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Berlin', 'DE', 'Olympischer Platz, 14053 Berlin', true, 52.51458, 13.23981, null, null, 'https://www.hdsports.org/running/germany-races-running-calendar', '25 / 21,1 / 10 / 5 km.', '25 / 21.1 / 10 / 5 km.', '25 / 21,1 / 10 / 5 km.', true),
  ('berlin-frauen-2027', 'event', 'Berliner Frauenlauf', 'run', timestamp '2027-05-22 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Berlin', 'DE', 'Straße des 17. Juni, 10785 Berlin', true, 52.51373, 13.33781, null, null, 'https://www.hdsports.org/running/germany-races-running-calendar', '10 / 5 km.', '10 / 5 km.', '10 / 5 km.', true),
  ('hamburg-2027', 'event', 'Haspa Marathon Hamburg', 'run', timestamp '2027-04-25 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Hamburg', 'DE', 'Karolinenstraße, 20357 Hamburg', true, 53.55748, 9.9755, 'haspamarathonhamburg', null, 'https://haspa-marathon-hamburg.de/', '42,2 / 21,1 km.', '42.2 / 21.1 km.', '42,2 / 21,1 km.', true),
  ('hamburg-halb-2027', 'event', 'Hamburg Halbmarathon', 'run', timestamp '2027-06-27 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Hamburg', 'DE', 'Reeperbahn, 20359 Hamburg', true, 53.54964, 9.95745, 'dielaufgesellschaft', null, 'https://www.hamburg-halbmarathon.de/', '21,1 km.', '21.1 km.', '21,1 km.', true),
  ('hamburg-im-2027', 'event', 'IRONMAN Hamburg', 'tri', timestamp '2027-06-06 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Hamburg', 'DE', 'Jungfernstieg, 20354 Hamburg', true, 53.5521, 9.9934, null, null, 'https://www.ironman.com/', '3,8 km Schwimmen, 180 km Rad, 42,2 km Laufen.', '3.8 km swim, 180 km bike, 42.2 km run.', '3,8 km de natation, 180 km de vélo, 42,2 km de course.', true),
  ('hamburg-tri-2027', 'event', 'World Triathlon Championship Finals', 'tri', timestamp '2027-09-08 12:00' at time zone 'Europe/Berlin', timestamp '2027-09-12 20:00' at time zone 'Europe/Berlin', false, 'Europe/Berlin', 'Hamburg', 'DE', 'Rathausmarkt, 20095 Hamburg', true, 53.55086, 9.9929, 'wtcshamburg', null, 'https://www.hamburgtriathlon.com/de', 'WM-Finale im Triathlon, mitten in der Stadt.', 'The triathlon world championship finals, right in the city.', 'La finale du championnat du monde de triathlon, en plein centre.', true),
  ('frankfurt-2027', 'event', 'Frankfurt Marathon', 'run', timestamp '2027-10-31 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Frankfurt am Main', 'DE', 'Friedrich-Ebert-Anlage, 60327 Frankfurt am Main', true, 50.11272, 8.65306, 'frankfurtmarathon', null, 'https://www.frankfurt-marathon.com/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('frankfurt-halb-2027', 'event', 'Frankfurter Mainova Halbmarathon', 'run', timestamp '2027-03-21 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Frankfurt am Main', 'DE', 'Mörfelder Landstraße 362, 60528 Frankfurt am Main', true, 50.06861, 8.64542, null, null, 'https://www.hdsports.org/running/germany-races-running-calendar', '21,1 km.', '21.1 km.', '21,1 km.', true),
  ('frankfurt-im-2027', 'event', 'IRONMAN Frankfurt', 'tri', timestamp '2027-06-27 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Langen', 'DE', 'Langener Waldsee, 63225 Langen', true, 50.01392, 8.6205, null, null, 'https://www.ironman.com/', '3,8 km Schwimmen, 180 km Rad, 42,2 km Laufen.', '3.8 km swim, 180 km bike, 42.2 km run.', '3,8 km de natation, 180 km de vélo, 42,2 km de course.', true),
  ('duisburg-703-2027', 'event', 'IRONMAN 70.3 Duisburg', 'tri', timestamp '2027-08-29 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Duisburg', 'DE', 'Duisburg', true, 51.40907, 6.77864, null, null, 'https://www.ironman.com/', '1,9 km Schwimmen, 90 km Rad, 21,1 km Laufen.', '1.9 km swim, 90 km bike, 21.1 km run.', '1,9 km de natation, 90 km de vélo, 21,1 km de course.', true),
  ('roth-2027', 'event', 'Challenge Roth', 'tri', timestamp '2027-07-04 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'Roth', 'DE', 'Roth', true, 49.2471, 11.09105, 'challengeroth', null, 'https://www.challenge-roth.com/de/', '3,8 km Schwimmen, 180 km Rad, 42,2 km Laufen.', '3.8 km swim, 180 km bike, 42.2 km run.', '3,8 km de natation, 180 km de vélo, 42,2 km de course.', true),
  ('muenchen-2027', 'event', 'Marathon München', 'run', timestamp '2027-10-10 12:00' at time zone 'Europe/Berlin', null, true, 'Europe/Berlin', 'München', 'DE', 'Olympiapark, 80809 München', true, 48.16871, 11.55036, 'marathonmuenchen', null, 'https://marathonmuenchen.org/', '42,2 / 21,1 / 10 km.', '42.2 / 21.1 / 10 km.', '42,2 / 21,1 / 10 km.', true),
  ('muenchen-wings-2027', 'event', 'Wings for Life World Run', 'run', timestamp '2027-05-09 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'München', 'DE', 'Olympiapark, 80809 München', true, 48.16871, 11.55036, 'wflworldrun', null, 'https://www.wingsforlifeworldrun.com/de', 'Kein Ziel: Du läufst, bis dich das Catcher Car einholt.', 'No finish line: you run until the Catcher Car gets you.', 'Pas de ligne d''arrivée : tu cours jusqu''à ce que la Catcher Car te rattrape.', true),
  ('muenchen-sc-2027', 'event', 'SportScheck RUN München', 'run', timestamp '2027-07-04 12:00' at time zone 'Europe/Berlin', null, false, 'Europe/Berlin', 'München', 'DE', 'München', true, 48.16871, 11.55036, null, null, 'https://www.hdsports.org/running/germany-races-running-calendar', '21,1 / 10 / 5 km.', '21.1 / 10 / 5 km.', '21,1 / 10 / 5 km.', true),
  ('tokio-2027', 'event', 'Tokyo Marathon', 'run', timestamp '2027-03-07 12:00' at time zone 'Asia/Tokyo', null, false, 'Asia/Tokyo', 'Tokio', 'JP', '2-8-1 Nishi-Shinjuku, Shinjuku, Tokyo', true, 35.68974, 139.693, 'tokyomarathonfoundation', null, 'https://www.marathon.tokyo/en/', '42,2 km. World Marathon Major.', '42.2 km. World Marathon Major.', '42,2 km. World Marathon Major.', true),
  ('boston-2027', 'event', 'Boston Marathon', 'run', timestamp '2027-04-19 12:00' at time zone 'America/New_York', null, false, 'America/New_York', 'Boston', 'US', 'Main Street, Hopkinton, MA 01748', true, 42.22938, -71.5188, 'teambaa', 'boston_marathon', 'https://www.baa.org/races/boston-marathon/', '42,2 km. World Marathon Major.', '42.2 km. World Marathon Major.', '42,2 km. World Marathon Major.', true),
  ('london-2027', 'event', 'TCS London Marathon', 'run', timestamp '2027-04-24 12:00' at time zone 'Europe/London', timestamp '2027-04-25 20:00' at time zone 'Europe/London', false, 'Europe/London', 'London', 'GB', 'Blackheath, London', true, 51.47034, 0.00581, 'londonmarathon', 'londonmarathon', 'https://www.londonmarathonevents.co.uk/london-marathon', '42,2 km. World Marathon Major, 2027 an zwei Tagen.', '42.2 km. World Marathon Major, over two days in 2027.', '42,2 km. World Marathon Major, sur deux jours en 2027.', true),
  ('kapstadt-2027', 'event', 'Sanlam Cape Town Marathon', 'run', timestamp '2027-05-22 12:00' at time zone 'Africa/Johannesburg', timestamp '2027-05-23 20:00' at time zone 'Africa/Johannesburg', false, 'Africa/Johannesburg', 'Kapstadt', 'ZA', 'Green Point, Cape Town', true, -33.90426, 18.40597, 'capetownmarathon', null, 'https://capetownmarathon.com/', '42,2 km. World Marathon Major.', '42.2 km. World Marathon Major.', '42,2 km. World Marathon Major.', true),
  ('sydney-2027', 'event', 'TCS Sydney Marathon', 'run', timestamp '2027-08-29 12:00' at time zone 'Australia/Sydney', null, false, 'Australia/Sydney', 'Sydney', 'AU', 'Miller Street, North Sydney', true, -33.83582, 151.20747, 'sydney_marathon', 'sydneymarathon', 'https://www.tcssydneymarathon.com/', '42,2 km. World Marathon Major.', '42.2 km. World Marathon Major.', '42,2 km. World Marathon Major.', true),
  ('chicago-2027', 'event', 'Bank of America Chicago Marathon', 'run', timestamp '2027-10-10 12:00' at time zone 'America/Chicago', null, false, 'America/Chicago', 'Chicago', 'US', 'Grant Park, Chicago', true, 41.88273, -87.61873, 'chimarathon', 'chicagomarathon', 'https://www.chicagomarathon.com/', '42,2 km. World Marathon Major.', '42.2 km. World Marathon Major.', '42,2 km. World Marathon Major.', true),
  ('newyork-2027', 'event', 'TCS New York City Marathon', 'run', timestamp '2027-11-07 12:00' at time zone 'America/New_York', null, false, 'America/New_York', 'New York', 'US', 'Fort Wadsworth, Staten Island, New York', true, 40.60087, -74.05767, null, null, 'https://www.nyrr.org/tcsnycmarathon', '42,2 km. World Marathon Major.', '42.2 km. World Marathon Major.', '42,2 km. World Marathon Major.', true),
  ('amsterdam-2027', 'event', 'TCS Amsterdam Marathon', 'run', timestamp '2027-10-30 12:00' at time zone 'Europe/Amsterdam', timestamp '2027-10-31 20:00' at time zone 'Europe/Amsterdam', false, 'Europe/Amsterdam', 'Amsterdam', 'NL', 'Olympisch Stadion, Amsterdam', true, 52.34344, 4.85405, 'tcsamsterdammarathon', 'tcsamsterdammarathon', 'https://www.tcsamsterdammarathon.nl/en/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('rotterdam-2027', 'event', 'NN Marathon Rotterdam', 'run', timestamp '2027-04-10 12:00' at time zone 'Europe/Amsterdam', timestamp '2027-04-11 20:00' at time zone 'Europe/Amsterdam', false, 'Europe/Amsterdam', 'Rotterdam', 'NL', 'Coolsingel, Rotterdam', true, 51.91819, 4.48104, 'marathonrotterdam', null, 'https://nnmarathonrotterdam.nl/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('wien-2027', 'event', 'Vienna City Marathon', 'run', timestamp '2027-04-18 12:00' at time zone 'Europe/Vienna', null, false, 'Europe/Vienna', 'Wien', 'AT', 'Wien', true, 48.23505, 16.41779, 'vienna_city_marathon', null, 'https://www.vienna-marathon.com/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('barcelona-2027', 'event', 'Zurich Marató Barcelona', 'run', timestamp '2027-03-14 12:00' at time zone 'Europe/Madrid', null, false, 'Europe/Madrid', 'Barcelona', 'ES', 'Barcelona', true, 41.38258, 2.17707, 'maratobarcelona', null, 'https://zurichmaratobarcelona.es/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('rom-2027', 'event', 'Run Rome The Marathon', 'run', timestamp '2027-03-14 12:00' at time zone 'Europe/Rome', null, false, 'Europe/Rome', 'Rom', 'IT', 'Via dei Fori Imperiali, Roma', true, 41.89503, 12.48398, 'runrome_themarathon', null, 'https://www.runromethemarathon.com/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('kopenhagen-2027', 'event', 'Copenhagen Marathon', 'run', timestamp '2027-05-09 12:00' at time zone 'Europe/Copenhagen', null, false, 'Europe/Copenhagen', 'Kopenhagen', 'DK', 'København', true, 55.68672, 12.57007, 'cphmarathon', null, 'https://copenhagenmarathon.dk/', '42,2 km.', '42.2 km.', '42,2 km.', true),
  ('spot-port-hercule', 'spot', 'Port Hercule', 'run', null, null, false, 'Europe/Monaco', 'Monaco', 'MC', 'Quai Albert 1er, 98000 Monaco', false, 43.7348, 7.4213, null, null, 'https://www.strava.com/clubs/MonacoRunClub', 'Flach am Hafen. Der Monaco Run Club wechselt zwischen Hafen, Larvotto und Fontvieille.', 'Flat along the harbour. The Monaco Run Club alternates between here, Larvotto and Fontvieille.', 'Plat, le long du port. Le Monaco Run Club alterne entre le port, le Larvotto et Fontvieille.', true),
  ('spot-larvotto', 'spot', 'Larvotto', 'run', null, null, false, 'Europe/Monaco', 'Monaco', 'MC', 'Plage du Larvotto, 98000 Monaco', false, 43.74595, 7.43307, null, null, 'https://www.strava.com/clubs/MonacoRunClub', 'Strandpromenade, flach und direkt am Meer.', 'Seafront promenade, flat and right by the water.', 'Promenade plate, au bord de la mer.', true),
  ('spot-massena', 'spot', 'Place Masséna', 'run', null, null, false, 'Europe/Paris', 'Nizza', 'FR', 'Place Masséna, 06000 Nice', false, 43.69695, 7.27032, null, null, 'https://www.monaco-tribune.com/en/2025/08/running-on-the-cote-dazur-clubs-and-routes-for-all-levels/', 'Treffpunkt des Vibes Run Club, dann an die Promenade.', 'Meeting point of the Vibes Run Club, then on to the promenade.', 'Point de rendez-vous du Vibes Run Club, puis direction la Prom''.', true),
  ('spot-seine', 'spot', 'Quais de Seine', 'run', null, null, false, 'Europe/Paris', 'Paris', 'FR', 'Parc Rives de Seine, 75001 Paris', false, 48.85843, 2.34218, null, null, null, '5,3 km am Ufer, vom Pont de Sully zum Pont d''Iéna.', '5.3 km by the river, from Pont de Sully to Pont d''Iéna.', '5,3 km sur les quais, du pont de Sully au pont d''Iéna.', true),
  ('spot-tuileries', 'spot', 'Jardin des Tuileries', 'run', null, null, false, 'Europe/Paris', 'Paris', 'FR', 'Jardin des Tuileries, 75001 Paris', false, 48.86357, 2.32696, null, null, null, 'Zwischen Louvre und Place de la Concorde.', 'Between the Louvre and Place de la Concorde.', 'Entre le Louvre et la place de la Concorde.', true),
  ('spot-boulogne', 'spot', 'Bois de Boulogne', 'run', null, null, false, 'Europe/Paris', 'Paris', 'FR', 'Lac Inférieur, Bois de Boulogne, 75016 Paris', false, 48.86352, 2.26108, null, null, null, 'Etwa 5 km um die Seen.', 'About 5 km around the lakes.', 'Environ 5 km autour des lacs.', true),
  ('spot-circle', 'spot', 'Circle Run Club', 'run', null, null, false, 'Europe/Paris', 'Paris', 'FR', 'Rue de Marseille, 75010 Paris', false, 48.87158, 2.36358, 'circle_sportswear', null, 'https://www.lebonbon.fr/paris/lifestyle/meilleurs-running-clubs-paris/', 'Offener Run Club ab dem Circle Shop. Termine auf Instagram.', 'Open run club from the Circle shop. Dates on Instagram.', 'Run club ouvert, départ du Circle Shop. Dates sur Instagram.', true),
  ('spot-kiin', 'spot', 'Kiin Paris Run Club', 'run', null, null, false, 'Europe/Paris', 'Paris', 'FR', 'Le Peloton Café, 17 rue du Pont Louis-Philippe, 75004 Paris', false, 48.85552, 2.35592, 'we.are.kiin', null, 'https://www.lebonbon.fr/paris/lifestyle/meilleurs-running-clubs-paris/', 'Offener Run Club ab dem Peloton Café. Termine auf Instagram.', 'Open run club from Peloton Café. Dates on Instagram.', 'Run club ouvert, départ du Peloton Café. Dates sur Instagram.', true),
  ('hyrox-hong-kong-2027', 'event', 'AIA HYROX Hong Kong', 'hybrid', timestamp '2027-01-07 12:00' at time zone 'Asia/Hong_Kong', timestamp '2027-01-10 20:00' at time zone 'Asia/Hong_Kong', false, 'Asia/Hong_Kong', 'Hongkong', 'HK', '', true, 22.34924, 114.18578, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-hong-kong/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-noida-2027', 'event', 'HYROX Noida', 'hybrid', timestamp '2027-01-16 12:00' at time zone 'Asia/Kolkata', timestamp '2027-01-17 20:00' at time zone 'Asia/Kolkata', false, 'Asia/Kolkata', 'Noida', 'IN', 'India Expo Mart, Knowledge Park II, Greater Noida', false, 28.4627, 77.4989, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-noida/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-manchester-2027', 'event', 'HYROX Manchester', 'hybrid', timestamp '2027-01-20 12:00' at time zone 'Europe/London', timestamp '2027-01-31 20:00' at time zone 'Europe/London', false, 'Europe/London', 'Manchester', 'GB', 'Manchester Central, Windmill Street, M2 3GX Manchester', false, 53.47638, -2.24711, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-manchester/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('byd-hyrox-osaka-2027', 'event', 'HYROX Osaka', 'hybrid', timestamp '2027-01-21 12:00' at time zone 'Asia/Tokyo', timestamp '2027-01-25 20:00' at time zone 'Asia/Tokyo', false, 'Asia/Tokyo', 'Osaka', 'JP', '', true, 34.69376, 135.50145, 'hyroxworld', null, 'https://hyrox.com/event/byd-hyrox-osaka/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-amsterdam-2027', 'event', 'HYROX Amsterdam', 'hybrid', timestamp '2027-01-22 12:00' at time zone 'Europe/Amsterdam', timestamp '2027-01-31 20:00' at time zone 'Europe/Amsterdam', false, 'Europe/Amsterdam', 'Amsterdam', 'NL', '', true, 52.37308, 4.89245, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-amsterdam/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-verona-2027', 'event', 'HYROX Verona', 'hybrid', timestamp '2027-01-28 12:00' at time zone 'Europe/Rome', timestamp '2027-01-31 20:00' at time zone 'Europe/Rome', false, 'Europe/Rome', 'Verona', 'IT', 'Fiera di Verona, Viale del Lavoro 8, 37135 Verona', false, 45.41767, 10.98017, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-verona/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-toulouse-s26-27-2027', 'event', 'HYROX Toulouse', 'hybrid', timestamp '2027-02-03 12:00' at time zone 'Europe/Paris', timestamp '2027-02-07 20:00' at time zone 'Europe/Paris', false, 'Europe/Paris', 'Toulouse', 'FR', 'MEETT, Avenue Concorde, 31840 Toulouse', false, 43.66563, 1.35389, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-toulouse-s26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-auckland-2027', 'event', 'HYROX Auckland', 'hybrid', timestamp '2027-02-04 12:00' at time zone 'Pacific/Auckland', timestamp '2027-02-07 20:00' at time zone 'Pacific/Auckland', false, 'Pacific/Auckland', 'Auckland', 'NZ', '', true, -36.85209, 174.76318, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-auckland/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-bilbao-2027', 'event', 'HYROX Bilbao', 'hybrid', timestamp '2027-02-05 12:00' at time zone 'Europe/Madrid', timestamp '2027-02-07 20:00' at time zone 'Europe/Madrid', false, 'Europe/Madrid', 'Bilbao', 'ES', 'Azkue Kalea 1, 48902 Barakaldo', false, 43.28795, -2.9902, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-bilbao/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-bangkok-2027', 'event', 'HYROX Bangkok', 'hybrid', timestamp '2027-02-11 12:00' at time zone 'Asia/Bangkok', timestamp '2027-02-14 20:00' at time zone 'Asia/Bangkok', false, 'Asia/Bangkok', 'Bangkok', 'TH', '', true, 13.75249, 100.49351, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-bangkok/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-chicago-26-27-2027', 'event', 'HYROX Chicago', 'hybrid', timestamp '2027-02-11 12:00' at time zone 'America/Chicago', timestamp '2027-02-15 20:00' at time zone 'America/Chicago', false, 'America/Chicago', 'Chicago', 'US', 'Navy Pier, 600 E Grand Ave, Chicago, IL 60611', false, 41.8918, -87.60414, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-chicago-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-basel-2027', 'event', 'HYROX Basel', 'hybrid', timestamp '2027-02-12 12:00' at time zone 'Europe/Zurich', timestamp '2027-02-14 20:00' at time zone 'Europe/Zurich', false, 'Europe/Zurich', 'Basel', 'CH', 'Messe Basel, Messeplatz 10, 4005 Basel', false, 47.56448, 7.6021, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-basel/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-cancun-2027', 'event', 'HYROX Cancún', 'hybrid', timestamp '2027-02-17 12:00' at time zone 'America/Cancun', timestamp '2027-02-21 20:00' at time zone 'America/Cancun', false, 'America/Cancun', 'Cancún', 'MX', 'Zona Hotelera, 77500 Cancún', false, 21.15275, -86.84258, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-cancun/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-katowice-2027', 'event', 'HYROX Katowice', 'hybrid', timestamp '2027-02-19 12:00' at time zone 'Europe/Warsaw', timestamp '2027-02-21 20:00' at time zone 'Europe/Warsaw', false, 'Europe/Warsaw', 'Kattowitz', 'PL', 'Plac Sławika i Antalla 1, 40-163 Katowice', false, 50.26625, 19.02762, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-katowice/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-vienna-2027', 'event', 'HYROX Vienna', 'hybrid', timestamp '2027-02-19 12:00' at time zone 'Europe/Vienna', timestamp '2027-02-21 20:00' at time zone 'Europe/Vienna', false, 'Europe/Vienna', 'Wien', 'AT', 'Halle A, Trabrennstraße 7, 1020 Wien', false, 48.21313, 16.41272, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-vienna/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('inbody-hyrox-phoenix-26-27-2027', 'event', 'HYROX Phoenix', 'hybrid', timestamp '2027-02-25 12:00' at time zone 'America/Phoenix', timestamp '2027-02-28 20:00' at time zone 'America/Phoenix', false, 'America/Phoenix', 'Phoenix', 'US', 'State Farm Stadium, 1 Cardinals Drive, Glendale, AZ', false, 33.52704, -112.26171, 'hyroxworld', null, 'https://hyrox.com/event/inbody-hyrox-phoenix-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-shanghai-2027', 'event', 'HYROX Shanghai', 'hybrid', timestamp '2027-02-26 12:00' at time zone 'Asia/Shanghai', timestamp '2027-02-28 20:00' at time zone 'Asia/Shanghai', false, 'Asia/Shanghai', 'Shanghai', 'CN', '', true, 31.23127, 121.47002, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-shanghai/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-mechelen-2027', 'event', 'HYROX Mechelen', 'hybrid', timestamp '2027-03-03 12:00' at time zone 'Europe/Brussels', timestamp '2027-03-07 20:00' at time zone 'Europe/Brussels', false, 'Europe/Brussels', 'Mechelen', 'BE', '', true, 51.02814, 4.48035, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-mechelen/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-hanoi-2027', 'event', 'HYROX Hanoi', 'hybrid', timestamp '2027-03-06 12:00' at time zone 'Asia/Ho_Chi_Minh', timestamp '2027-03-07 20:00' at time zone 'Asia/Ho_Chi_Minh', false, 'Asia/Ho_Chi_Minh', 'Hanoi', 'VN', '', true, 21.02833, 105.85404, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-hanoi/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-santiago-2027', 'event', 'HYROX Santiago', 'hybrid', timestamp '2027-03-06 12:00' at time zone 'America/Santiago', timestamp '2027-03-07 20:00' at time zone 'America/Santiago', false, 'America/Santiago', 'Santiago', 'CL', '', true, -33.4377, -70.65107, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-santiago/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-glasgow-2-2027', 'event', 'HYROX Glasgow', 'hybrid', timestamp '2027-03-10 12:00' at time zone 'Europe/London', timestamp '2027-03-14 20:00' at time zone 'Europe/London', false, 'Europe/London', 'Glasgow', 'GB', 'Scottish Event Campus, Exhibition Way, Glasgow G3 8YW', false, 55.86072, -4.28802, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-glasgow-2/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-taipei-2027', 'event', 'HYROX Taipei', 'hybrid', timestamp '2027-03-12 12:00' at time zone 'Asia/Taipei', timestamp '2027-03-14 20:00' at time zone 'Asia/Taipei', false, 'Asia/Taipei', 'Taipeh', 'TW', '', true, 25.03752, 121.56368, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-taipei/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-las-vegas-26-27-2027', 'event', 'HYROX Las Vegas', 'hybrid', timestamp '2027-03-12 12:00' at time zone 'America/Los_Angeles', timestamp '2027-03-14 20:00' at time zone 'America/Los_Angeles', false, 'America/Los_Angeles', 'Las Vegas', 'US', 'Las Vegas Convention Center, 3150 Paradise Rd', false, 36.13102, -115.15018, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-las-vegas-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-madrid-2027', 'event', 'HYROX Madrid', 'hybrid', timestamp '2027-03-17 12:00' at time zone 'Europe/Madrid', timestamp '2027-03-21 20:00' at time zone 'Europe/Madrid', false, 'Europe/Madrid', 'Madrid', 'ES', 'Avenida del Partenón 5, 28042 Madrid', false, 40.4669, -3.6166, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-madrid/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-guadalajara-2027', 'event', 'HYROX Guadalajara', 'hybrid', timestamp '2027-03-19 12:00' at time zone 'America/Mexico_City', timestamp '2027-03-21 20:00' at time zone 'America/Mexico_City', false, 'America/Mexico_City', 'Guadalajara', 'MX', 'Av. Mariano Otero 1499, 44550 Guadalajara', false, 20.65311, -103.39146, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-guadalajara/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-buenos-aires-2027', 'event', 'HYROX Buenos Aires', 'hybrid', timestamp '2027-03-19 12:00' at time zone 'America/Argentina/Buenos_Aires', timestamp '2027-03-21 20:00' at time zone 'America/Argentina/Buenos_Aires', false, 'America/Argentina/Buenos_Aires', 'Buenos Aires', 'AR', '', true, -34.60956, -58.38879, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-buenos-aires/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-copenhagen-2027', 'event', 'HYROX Copenhagen', 'hybrid', timestamp '2027-03-25 12:00' at time zone 'Europe/Copenhagen', timestamp '2027-03-28 20:00' at time zone 'Europe/Copenhagen', false, 'Europe/Copenhagen', 'Kopenhagen', 'DK', 'Bella Center, Center Boulevard 5, 2300 København', false, 55.63807, 12.58293, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-copenhagen/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('virgin-active-hyrox-cape-town-2027', 'event', 'HYROX Cape Town', 'hybrid', timestamp '2027-03-25 12:00' at time zone 'Africa/Johannesburg', timestamp '2027-03-28 20:00' at time zone 'Africa/Johannesburg', false, 'Africa/Johannesburg', 'Kapstadt', 'ZA', '1 Lower Long Street, Cape Town', false, -33.91597, 18.42736, 'hyroxworld', null, 'https://hyrox.com/event/virgin-active-hyrox-cape-town/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('sweat-pals-hyrox-miami-beach-26-27-2027', 'event', 'HYROX Miami Beach', 'hybrid', timestamp '2027-03-26 12:00' at time zone 'America/New_York', timestamp '2027-03-28 20:00' at time zone 'America/New_York', false, 'America/New_York', 'Miami Beach', 'US', 'Miami Beach Convention Center, 1901 Convention Center Drive', false, 25.79553, -80.13352, 'hyroxworld', null, 'https://hyrox.com/event/sweat-pals-hyrox-miami-beach-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-brisbane-2027', 'event', 'HYROX Brisbane', 'hybrid', timestamp '2027-03-31 12:00' at time zone 'Australia/Brisbane', timestamp '2027-04-05 20:00' at time zone 'Australia/Brisbane', false, 'Australia/Brisbane', 'Brisbane', 'AU', '', true, -27.46896, 153.0235, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-brisbane/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-rotterdam-2027', 'event', 'HYROX Rotterdam', 'hybrid', timestamp '2027-04-01 12:00' at time zone 'Europe/Amsterdam', timestamp '2027-04-04 20:00' at time zone 'Europe/Amsterdam', false, 'Europe/Amsterdam', 'Rotterdam', 'NL', '', true, 51.92444, 4.47775, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-rotterdam/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-houston-26-27-2027', 'event', 'HYROX Houston', 'hybrid', timestamp '2027-04-01 12:00' at time zone 'America/Chicago', timestamp '2027-04-04 20:00' at time zone 'America/Chicago', false, 'America/Chicago', 'Houston', 'US', 'NRG Center, NRG Park, Houston, TX 77054', false, 29.68781, -95.40635, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-houston-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-bari-2027', 'event', 'HYROX Bari', 'hybrid', timestamp '2027-04-02 12:00' at time zone 'Europe/Rome', timestamp '2027-04-04 20:00' at time zone 'Europe/Rome', false, 'Europe/Rome', 'Bari', 'IT', 'Nuova Fiera del Levante, Bari', false, 41.13566, 16.83898, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-bari/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-warsaw-26-27-2027', 'event', 'HYROX Warsaw', 'hybrid', timestamp '2027-04-07 12:00' at time zone 'Europe/Warsaw', timestamp '2027-04-11 20:00' at time zone 'Europe/Warsaw', false, 'Europe/Warsaw', 'Warschau', 'PL', 'PGE Narodowy, al. Księcia Józefa Poniatowskiego 1, 03-901 Warszawa', false, 52.23977, 21.04544, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-warsaw-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-paris-grand-palais-s26-27-2027', 'event', 'HYROX Paris Grand Palais', 'hybrid', timestamp '2027-04-08 12:00' at time zone 'Europe/Paris', timestamp '2027-04-12 20:00' at time zone 'Europe/Paris', false, 'Europe/Paris', 'Paris', 'FR', 'Grand Palais, 3 avenue Winston-Churchill, 75008 Paris', false, 48.86616, 2.31222, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-paris-grand-palais-s26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('all-inclusive-fitness-hyrox-cologne-2027', 'event', 'HYROX Cologne', 'hybrid', timestamp '2027-04-08 12:00' at time zone 'Europe/Berlin', timestamp '2027-04-11 20:00' at time zone 'Europe/Berlin', false, 'Europe/Berlin', 'Köln', 'DE', 'Koelnmesse, Halle 10.1, Eingang Ost, Messeplatz 1, 50679 Köln', false, 50.94827, 6.98394, 'hyroxworld', null, 'https://hyrox.com/event/all-inclusive-fitness-hyrox-cologne/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-malaga-2027', 'event', 'HYROX Málaga', 'hybrid', timestamp '2027-04-15 12:00' at time zone 'Europe/Madrid', timestamp '2027-04-18 20:00' at time zone 'Europe/Madrid', false, 'Europe/Madrid', 'Málaga', 'ES', '', true, 36.76479, -4.4422, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-malaga/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-nagoya-2027', 'event', 'HYROX Nagoya', 'hybrid', timestamp '2027-04-16 12:00' at time zone 'Asia/Tokyo', timestamp '2027-04-18 20:00' at time zone 'Asia/Tokyo', false, 'Asia/Tokyo', 'Nagoya', 'JP', '', true, 35.1851, 136.89984, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-nagoya/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-helsinki-2027', 'event', 'HYROX Helsinki', 'hybrid', timestamp '2027-04-16 12:00' at time zone 'Europe/Helsinki', timestamp '2027-04-18 20:00' at time zone 'Europe/Helsinki', false, 'Europe/Helsinki', 'Helsinki', 'FI', 'Messukeskus, Messuaukio 1, 00520 Helsinki', false, 60.20295, 24.93644, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-helsinki/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-monterrey-2027', 'event', 'HYROX Monterrey', 'hybrid', timestamp '2027-04-16 12:00' at time zone 'America/Monterrey', timestamp '2027-04-18 20:00' at time zone 'America/Monterrey', false, 'America/Monterrey', 'Monterrey', 'MX', 'Av. Fundidora 501, 64010 Monterrey', false, 25.67859, -100.28813, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-monterrey/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-ottawa-26-27-2027', 'event', 'HYROX Ottawa', 'hybrid', timestamp '2027-04-21 12:00' at time zone 'America/Toronto', timestamp '2027-04-25 20:00' at time zone 'America/Toronto', false, 'America/Toronto', 'Ottawa', 'CA', '', true, 45.42088, -75.69011, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-ottawa-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-london-olympia-2-2027', 'event', 'HYROX London Olympia', 'hybrid', timestamp '2027-04-24 12:00' at time zone 'Europe/London', timestamp '2027-05-02 20:00' at time zone 'Europe/London', false, 'Europe/London', 'London', 'GB', 'Olympia London, Hammersmith Road, London W14 8UX', false, 51.49629, -0.21058, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-london-olympia-2/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-krakow-26-27-2027', 'event', 'HYROX Kraków', 'hybrid', timestamp '2027-05-07 12:00' at time zone 'Europe/Warsaw', timestamp '2027-05-09 20:00' at time zone 'Europe/Warsaw', false, 'Europe/Warsaw', 'Krakau', 'PL', 'EXPO Kraków, Galicyjska 9, 31-586 Kraków', false, 50.05974, 20.00945, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-krakow-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-minneapolis-26-27-2027', 'event', 'HYROX Minneapolis', 'hybrid', timestamp '2027-05-07 12:00' at time zone 'America/Chicago', timestamp '2027-05-09 20:00' at time zone 'America/Chicago', false, 'America/Chicago', 'Minneapolis', 'US', 'U.S. Bank Stadium, 401 Chicago Ave, Minneapolis', false, 44.97499, -93.25987, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-minneapolis-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-sao-paulo-2027', 'event', 'HYROX São Paulo', 'hybrid', timestamp '2027-05-08 12:00' at time zone 'America/Sao_Paulo', timestamp '2027-05-09 20:00' at time zone 'America/Sao_Paulo', false, 'America/Sao_Paulo', 'São Paulo', 'BR', '', true, -23.55065, -46.63338, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-sao-paulo/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-lyon-s26-27-2027', 'event', 'HYROX Lyon', 'hybrid', timestamp '2027-05-12 12:00' at time zone 'Europe/Paris', timestamp '2027-05-16 20:00' at time zone 'Europe/Paris', false, 'Europe/Paris', 'Lyon', 'FR', 'Boulevard de l''Europe, 69680 Chassieu', false, 45.73025, 4.95131, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-lyon-s26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-incheon-2027', 'event', 'HYROX Incheon', 'hybrid', timestamp '2027-05-13 12:00' at time zone 'Asia/Seoul', timestamp '2027-05-16 20:00' at time zone 'Asia/Seoul', false, 'Asia/Seoul', 'Incheon', 'KR', '', true, 37.456, 126.7052, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-incheon/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-san-diego-26-27-2027', 'event', 'HYROX San Diego', 'hybrid', timestamp '2027-05-13 12:00' at time zone 'America/Los_Angeles', timestamp '2027-05-16 20:00' at time zone 'America/Los_Angeles', false, 'America/Los_Angeles', 'San Diego', 'US', 'San Diego Convention Center, 111 Harbor Dr', false, 32.70638, -117.16193, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-san-diego-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-singapore-2-2027', 'event', 'HYROX Singapore', 'hybrid', timestamp '2027-05-14 12:00' at time zone 'Asia/Singapore', timestamp '2027-05-16 20:00' at time zone 'Asia/Singapore', false, 'Asia/Singapore', 'Singapur', 'SG', '', true, 1.35711, 103.8195, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-singapore-2/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-bengaluru-2027', 'event', 'HYROX Bengaluru', 'hybrid', timestamp '2027-05-19 12:00' at time zone 'Asia/Kolkata', timestamp '2027-05-23 20:00' at time zone 'Asia/Kolkata', false, 'Asia/Kolkata', 'Bengaluru', 'IN', '', true, 12.97679, 77.59008, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-bengaluru/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-cardiff-2-2027', 'event', 'HYROX Cardiff', 'hybrid', timestamp '2027-05-20 12:00' at time zone 'Europe/London', timestamp '2027-05-29 20:00' at time zone 'Europe/London', false, 'Europe/London', 'Cardiff', 'GB', 'Principality Stadium, Westgate St, Cardiff CF10 1NS', false, 51.47825, -3.18263, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-cardiff-2/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-portland-26-27-2027', 'event', 'HYROX Portland', 'hybrid', timestamp '2027-05-21 12:00' at time zone 'America/Los_Angeles', timestamp '2027-05-23 20:00' at time zone 'America/Los_Angeles', false, 'America/Los_Angeles', 'Portland', 'US', 'Oregon Convention Center, 777 NE Martin Luther King Jr Blvd', false, 45.52832, -122.66311, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-portland-26-27/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('gillette-hyrox-berlin-2027', 'event', 'HYROX Berlin', 'hybrid', timestamp '2027-05-21 12:00' at time zone 'Europe/Berlin', timestamp '2027-05-30 20:00' at time zone 'Europe/Berlin', false, 'Europe/Berlin', 'Berlin', 'DE', 'Flughafen Tempelhof, Platz der Luftbrücke 5, 12101 Berlin', false, 52.48247, 13.38831, 'hyroxworld', null, 'https://hyrox.com/event/gillette-hyrox-berlin/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('bbva-hyrox-leon-2027', 'event', 'HYROX León', 'hybrid', timestamp '2027-05-22 12:00' at time zone 'America/Mexico_City', timestamp '2027-05-23 20:00' at time zone 'America/Mexico_City', false, 'America/Mexico_City', 'León', 'MX', '', true, 21.12196, -101.68298, 'hyroxworld', null, 'https://hyrox.com/event/bbva-hyrox-leon/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('cisalfa-hyrox-rimini-2027', 'event', 'HYROX Rimini', 'hybrid', timestamp '2027-05-27 12:00' at time zone 'Europe/Rome', timestamp '2027-05-30 20:00' at time zone 'Europe/Rome', false, 'Europe/Rome', 'Rimini', 'IT', 'Fiera di Rimini, Via Costantino il Grande, 47921 Rimini', false, 44.0724, 12.52642, 'hyroxworld', null, 'https://hyrox.com/event/cisalfa-hyrox-rimini/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('hyrox-riga-2027', 'event', 'HYROX Riga', 'hybrid', timestamp '2027-05-28 12:00' at time zone 'Europe/Riga', timestamp '2027-05-30 20:00' at time zone 'Europe/Riga', false, 'Europe/Riga', 'Riga', 'LV', '', true, 56.9494, 24.10518, 'hyroxworld', null, 'https://hyrox.com/event/hyrox-riga/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true),
  ('puma-hyrox-world-championships-hong-kong-2027', 'event', 'HYROX World Championships', 'hybrid', timestamp '2027-06-10 12:00' at time zone 'Asia/Hong_Kong', timestamp '2027-06-13 20:00' at time zone 'Asia/Hong_Kong', false, 'Asia/Hong_Kong', 'Hongkong', 'HK', 'AsiaWorld-Expo, 1 Airport Expo Boulevard, Chek Lap Kok, Hong Kong', false, 22.32125, 113.94297, 'hyroxworld', null, 'https://hyrox.com/event/puma-hyrox-world-championships-hong-kong/', '8 × 1 km Laufen, dazwischen 8 Kraft-Stationen. Solo, zu zweit oder als Staffel.', '8 × 1 km of running with 8 workout stations in between. Solo, doubles or relay.', '8 × 1 km de course, 8 ateliers entre deux. En solo, en duo ou en relais.', true)
on conflict (slug) do update set kind = excluded.kind, title = excluded.title, sport_type = excluded.sport_type, date_time = excluded.date_time, ends_at = excluded.ends_at, date_tbc = excluded.date_tbc, tz = excluded.tz, city = excluded.city, country = excluded.country,
  address = excluded.address, approx = excluded.approx, lat = excluded.lat, lng = excluded.lng, instagram_handle = excluded.instagram_handle, tiktok_handle = excluded.tiktok_handle, source_url = excluded.source_url,
  description_de = excluded.description_de, description_en = excluded.description_en, description_fr = excluded.description_fr, verified = true;

notify pgrst, 'reload schema';
commit;
