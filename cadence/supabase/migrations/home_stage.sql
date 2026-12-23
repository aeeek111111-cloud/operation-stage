-- ════════════════════════════════════════════════════════════════════════════
--  AVRAN · Migration „Heute mit drei Skulpturen“: gezählte Workouts im Pact, Ø Note beim Rivalen, nur echte Profile
--
--  Voraussetzung: pacts_and_polish.sql ist gelaufen.
--  · Läuft als EINE Transaktion: Geht etwas schief, ändert sich gar nichts.
--  · Idempotent: Ein zweiter Lauf schadet nicht. Löscht keine vorhandenen Daten.
--  · Die App läuft auch ohne diese Datei. Es fehlen dann nur die Einzelheiten der anderen im Pact und beim Rivalen.
-- ════════════════════════════════════════════════════════════════════════════
begin;

do $$
begin
  if to_regclass('public.week_pacts') is null or to_regclass('public.sport_events') is null or to_regclass('public.seconds') is null then
    raise exception 'Bitte zuerst pacts_and_polish.sql ausführen. Es wurde nichts geändert.';
  end if;
end $$;

-- ── H1) Pact: Welche Workouts haben gezählt? ────────────────────────────────
/* Nur für Mitglieder dieses Pacts, nach genau derselben Regel wie die Zahl auf dem Bogen (private.pact_done):
   Stunde mit Server-Uhr, mindestens 20 Minuten, live getrackt, Coach-Note ab 6,0.
   Verraten werden Tag, Sportart, Dauer und Note. Nie die Uhrzeit, nie der Ort, nie die Strecke. */
create or replace function public.pact_units(p_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); w date;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select p.week into w from public.week_pacts p join public.week_pact_members m on m.pact_id = p.id where p.id = p_id and m.user_id = me;
  if w is null then raise exception 'pact not found' using errcode = 'P0002'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('wer', x.user_id, 'start', x.tag, 'sport', x.sport, 'min', x.minutes, 'note', x.note) order by x.tag desc, x.note desc)
      from (select h.user_id, h.sport, h.minutes, (date_trunc('day', h.started_at at time zone 'Europe/Berlin') + interval '12 hours') at time zone 'Europe/Berlin' as tag,
                   (select max(a.coach_score) from public.activities a where a.user_id = h.user_id and a.source = 'gps' and a.minutes >= 20 and a.coach_score >= 6.0
                     and a.start_at between h.started_at - interval '15 minutes' and h.started_at + interval '15 minutes') as note
              from public.week_pact_members m join public.hours h on h.user_id = m.user_id
             where m.pact_id = p_id and (m.user_id = me or not private.is_blocked(m.user_id, me)) and h.ended_at is not null and h.minutes >= 20
               and h.started_at >= private.week_at(w) and h.started_at < private.week_at(w + 7)) x
     where x.note is not null), '[]'::jsonb);
end $$;
revoke all on function public.pact_units(uuid) from public, anon;
grant execute on function public.pact_units(uuid) to authenticated;

-- ── H2) Rivale: dazu Ø Coach-Note und Trainingstage, weiterhin ohne Namen ───
create or replace function private.second_side(p public.seconds, uid uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('units', r.units, 'minutes', r.minutes, 'word', case when p.user_a = uid then p.word_a else p.word_b end,
    'prozent', least(130, round(100.0 * r.minutes / case when p.user_a = uid then p.norm_a else p.norm_b end)),
    'min7', w.minutes, 'units7', w.units, 'sealed', (case when p.user_a = uid then p.answer_a else p.answer_b end) is not null,
    'note', (select round(avg(a.coach_score), 1) from public.activities a where a.user_id = uid and a.source = 'gps' and a.minutes >= 20 and a.coach_score is not null and a.start_at >= p.started_at and a.start_at < p.ends_at),
    'tage', (select count(distinct (h.started_at at time zone 'Europe/Berlin')::date) from public.hours h where h.user_id = uid and h.minutes >= 20 and h.started_at >= p.started_at and h.started_at < p.ends_at))
    from private.span(uid, p.started_at, p.ends_at) r, private.span(uid, now() - interval '7 days', now()) w
$$;
revoke all on function private.second_side(public.seconds, uuid) from public, anon, authenticated;

-- ── H3) Instagram und TikTok nur, wenn das Profil wirklich existiert ────────
-- Steht auf false, bis jemand das Profil von Hand geöffnet und bestätigt hat. Die App zeigt den Knopf erst dann.
alter table public.clubs add column if not exists social_verified boolean not null default false;
alter table public.sport_events add column if not exists social_verified boolean not null default false;
create or replace function private.event_json(e public.sport_events, me uuid, lang text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', e.id, 'art', e.kind, 'title', e.title, 'sport', e.sport_type, 'start', e.date_time, 'ende', e.ends_at, 'ganz', e.all_day, 'tbc', e.date_tbc, 'tz', e.tz,
    'stadt', e.city, 'land', e.country, 'adresse', e.address, 'ca', e.approx, 'lat', e.lat, 'lng', e.lng, 'ig', e.instagram_handle, 'tt', e.tiktok_handle, 'social', e.social_verified, 'url', e.source_url,
    'text', case lang when 'fr' then coalesce(nullif(e.description_fr, ''), nullif(e.description_en, ''), e.description_de) when 'en' then coalesce(nullif(e.description_en, ''), e.description_de) else coalesce(nullif(e.description_de, ''), e.description_en) end,
    'sicher', e.verified, 'meins', coalesce(e.created_by = me, false),
    'n', (select count(*) from public.sport_event_going g where g.event_id = e.id), 'dabei', exists (select 1 from public.sport_event_going g where g.event_id = e.id and g.user_id = me),
    'runde', (select r.id from public.rounds r join public.round_seats s on s.round_id = r.id where r.event_id = e.id and s.user_id = me and s.off_at is null limit 1),
    'suchen', (select count(*) from public.rounds r join public.round_seats s on s.round_id = r.id where r.event_id = e.id and s.off_at is null and r.starts_at > now()))
$$;
revoke all on function private.event_json(public.sport_events, uuid, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
