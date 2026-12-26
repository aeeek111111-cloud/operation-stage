-- Orcaloo · Sicherheit. Kann beliebig oft laufen. Alles oder nichts: Geht etwas schief, bleibt die Datenbank, wie sie war.
begin;

/* ── 1 · Bremse: höchstens so und so oft pro Zeit ─────────────────────────────────────────────── */
create table if not exists private.bremse (
  user_id uuid not null references auth.users (id) on delete cascade, art text not null, ab timestamptz not null default now(), n integer not null default 1, primary key (user_id, art));
alter table private.bremse enable row level security;
revoke all on table private.bremse from public, anon, authenticated;

create or replace function private.darf(p_uid uuid, p_art text, p_max integer, p_je interval) returns boolean language plpgsql security definer set search_path = '' as $$
declare k integer;
begin
  if p_uid is null then return false; end if;
  insert into private.bremse as b (user_id, art) values (p_uid, p_art)
    on conflict (user_id, art) do update set ab = case when b.ab < now() - p_je then now() else b.ab end, n = case when b.ab < now() - p_je then 1 else b.n + 1 end
    returning b.n into k;
  return k <= p_max;
end $$;
revoke all on function private.darf(uuid, text, integer, interval) from public, anon, authenticated;

/* ── 2 · Profile: Jeder liest nur noch die eigene Zeile. Andere kommen über people() und people_search(), knapp und nur, wenn es einen Grund gibt ── */
create or replace function private.foto_ok(u text, uid uuid) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(u ~ ('^https://tjyhqmadpuxvghuepexp\.supabase\.co/storage/v1/object/public/avatars/' || uid::text || '/[A-Za-z0-9._-]{1,80}$'), false)
$$;
revoke all on function private.foto_ok(text, uuid) from public, anon, authenticated;

create or replace function private.club_dabei(cid uuid, uid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.club_members m where m.club_id = cid and m.user_id = uid and m.status = 'accepted')
$$;
revoke all on function private.club_dabei(uuid, uuid) from public, anon;
grant execute on function private.club_dabei(uuid, uuid) to authenticated;   -- die Regel der Tabelle club_members braucht sie

/** Wie nah sich zwei sind: 0 fremd oder blockiert, 1 Vorname und Hauptfoto, 2 ganzes Profil */
create or replace function private.naehe(me uuid, x uuid) returns integer language sql stable security definer set search_path = '' as $$
  select case
    when me is null or x is null or me = x or private.is_blocked(me, x) then 0
    when private.can_message(me, x) or exists (select 1 from public.friendships f where f.requester_id = x and f.addressee_id = me) then 2   -- verbunden, oder die Person fragt dich gerade an
    when exists (select 1 from public.friendships f where f.requester_id = me and f.addressee_id = x)
      or exists (select 1 from public.messages m where m.sender_id = me and m.receiver_id = x)
      or exists (select 1 from public.messages m where m.sender_id = x and m.receiver_id = me)
      or exists (select 1 from public.club_members a join public.club_members b on b.club_id = a.club_id where a.user_id = me and b.user_id = x and a.status = 'accepted' and b.status = 'accepted')
      or exists (select 1 from public.clubs c join public.club_members b on b.club_id = c.id where c.creator_id = me and b.user_id = x)
      or exists (select 1 from public.sessions s where s.start_at > now() - interval '1 day' and (s.host_id = x or (x = any (s.participants) and me = any (s.participants))))
      or exists (select 1 from public.halves h where h.owner_id = x and h.status = 'open' and h.starts_at > now() and h.audience in ('city', 'women'))
      or exists (select 1 from public.week_pact_members a join public.week_pact_members b on b.pact_id = a.pact_id where a.user_id = me and b.user_id = x) then 1
    else 0 end
$$;
revoke all on function private.naehe(uuid, uuid) from public, anon, authenticated;

/** Was andere bekommen. Nie dabei: Koordinaten, Nachname für Fremde, Geburtstag, letzte Aktivität, Kilometer */
create or replace function private.mensch(uid uuid, stufe integer) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when stufe >= 2 then
      jsonb_build_object('id', p.id, 'stufe', 2, 'username', p.username, 'name', p.name, 'age', p.age, 'city', p.city, 'photos', to_jsonb(p.photos), 'sports', to_jsonb(p.sports), 'pace', p.pace, 'goal', p.goal,
        'prompts', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(p.prompts) = 'array' then p.prompts else '[]'::jsonb end) x where not private.is_dating_prompt(x ->> 'q')))
    else jsonb_build_object('id', p.id, 'stufe', 1, 'username', p.username, 'name', private.first_name(p.id), 'photos', to_jsonb(p.photos[1:1]), 'sports', to_jsonb(p.sports)) end
    from public.profiles p where p.id = uid
$$;
revoke all on function private.mensch(uuid, integer) from public, anon, authenticated;

create or replace function public.people(p_ids uuid[]) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(private.mensch(q.id, q.n)) from (select u.id, private.naehe(me, u.id) as n from (select distinct z as id from unnest(p_ids[1:300]) z) u) q where q.n > 0), '[]'::jsonb);
end $$;

/** Suche nach @Name oder Vorname: höchstens 12 Treffer mit Vorname, @Name und Hauptfoto, höchstens 150 Suchen pro Stunde. Der Nachname ist nie ein Treffer. */
create or replace function public.people_search(p_q text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); t text := btrim(regexp_replace(lower(coalesce(p_q, '')), '[@[:cntrl:]]', '', 'g')); u text; v text;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  t := left(t, 30); u := replace(t, ' ', ''); v := split_part(t, ' ', 1);
  if char_length(u) < 2 then return '[]'::jsonb; end if;
  if not private.darf(me, 'suche', 150, interval '1 hour') then raise exception 'rate limit' using errcode = 'P0001'; end if;
  return coalesce((select jsonb_agg(private.mensch(q.id, greatest(1, private.naehe(me, q.id))) order by q.r, q.username) from (
    select p.id, p.username, case when p.username = u then 0 when lower(split_part(btrim(p.name), ' ', 1)) = v then 1 else 2 end as r from public.profiles p
     where p.id <> me and p.onboarded and not private.is_blocked(p.id, me)
       and (starts_with(p.username, u) and char_length(u) >= 3 or lower(split_part(btrim(p.name), ' ', 1)) = v or char_length(v) >= 3 and starts_with(lower(split_part(btrim(p.name), ' ', 1)), v))
     order by r, p.username limit 12) q), '[]'::jsonb);
end $$;

/** Namen, mit denen sich jemand als wir ausgeben könnte */
create or replace function private.name_reserviert(u text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(regexp_replace(lower(u), '[^a-z0-9]', '', 'g') ~ '(orcaloo|^admin|admin$|^support|support$|^moderator|^staff|^official|^offiziell|^security|^sicherheit|^helpdesk|^kundenservice|^apple$|^system$|^root$|^team$)', false)
$$;
revoke all on function private.name_reserviert(text) from public, anon, authenticated;
create or replace function public.username_free(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); u text := lower(btrim(coalesce(p_name, '')));
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if exists (select 1 from public.profiles p where p.id = me and p.username = u) then return true; end if;
  return u ~ '^[a-z0-9._]{3,20}$' and private.sauber(u) = u and not private.name_reserviert(u) and not exists (select 1 from public.profiles p where p.username = u);
end $$;
revoke all on function public.people(uuid[]), public.people_search(text), public.username_free(text) from public, anon;
grant execute on function public.people(uuid[]), public.people_search(text), public.username_free(text) to authenticated;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated using (id = (select auth.uid()));

/** Was jemand über sich speichert: nur eigene Fotos aus unserem Speicher, vernünftige Längen, Alter nur über den Geburtstag */
create or replace function private.profil_wache() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' or new.photos is distinct from old.photos then
    new.photos := coalesce((select array_agg(x order by n) from unnest(new.photos) with ordinality q(x, n) where n <= 12 and private.foto_ok(x, new.id)), '{}');
  end if;
  new.sports := coalesce((select array_agg(left(x, 24) order by n) from unnest(new.sports) with ordinality q(x, n) where n <= 24), '{}');
  new.watch := left(new.watch, 40);
  if octet_length(coalesce(new.goal::text, '')) > 600 then new.goal := null; end if;
  if octet_length(coalesce(new.prompts::text, '')) > 12000 then raise exception 'profile too big' using errcode = 'P0001'; end if;
  if private.name_reserviert(new.username) and not exists (select 1 from public.profiles p where p.id = new.id and p.username = new.username) then raise exception 'username taken' using errcode = '23505'; end if;
  if (select t.born from public.takt_prefs t where t.user_id = new.id) is null then new.age := case when tg_op = 'UPDATE' then old.age end; end if;   -- ohne Geburtstag kein Alter
  return new;
end $$;
revoke all on function private.profil_wache() from public, anon, authenticated;
drop trigger if exists ab_wache on public.profiles;
create trigger ab_wache before insert or update on public.profiles for each row execute function private.profil_wache();

/* ── 3 · Nachrichten, Anfragen, Meldungen, Karten: Server setzt die Zeit, Bremse gegen Spam ──── */
create or replace function private.nachricht_wache() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() <> new.sender_id then return new; end if;
  new.created_at := now();
  if octet_length(coalesce(new.payload::text, '')) > 6000 then raise exception 'message too big' using errcode = 'P0001'; end if;
  if not private.darf(new.sender_id, 'nachricht', 60, interval '1 minute') or not private.darf(new.sender_id, 'nachricht_tag', 2000, interval '1 day') then raise exception 'rate limit' using errcode = 'P0001'; end if;
  return new;
end $$;
create or replace function private.anfrage_wache() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' and auth.uid() = new.requester_id then
    new.created_at := now(); delete from private.bremse b where b.user_id = new.requester_id and b.ab < now() - interval '31 days';
    -- 40 am Tag insgesamt und dieselbe Person höchstens dreimal in 30 Tagen
    if not private.darf(new.requester_id, 'anfrage', 40, interval '1 day') or not private.darf(new.requester_id, 'anfrage ' || new.addressee_id::text, 3, interval '30 days') then raise exception 'rate limit' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
create or replace function private.meldung_wache() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if exists (select 1 from public.reports r where r.reporter_id = new.reporter_id and r.reported_id = new.reported_id and r.reason = new.reason and r.created_at > now() - interval '7 days') then return null; end if;   -- schon gemeldet
  if not private.darf(new.reporter_id, 'meldung', 15, interval '1 day') then raise exception 'rate limit' using errcode = 'P0001'; end if;
  return new;
end $$;
create or replace function private.wisch_wache() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.darf(new.from_user, 'wisch', 400, interval '1 day') then raise exception 'too many' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function private.nachricht_wache(), private.anfrage_wache(), private.meldung_wache(), private.wisch_wache() from public, anon, authenticated;
drop trigger if exists ab_wache on public.messages;      create trigger ab_wache before insert on public.messages      for each row execute function private.nachricht_wache();
drop trigger if exists ab_wache on public.friendships;   create trigger ab_wache before insert on public.friendships   for each row execute function private.anfrage_wache();
drop trigger if exists ab_wache on public.reports;       create trigger ab_wache before insert on public.reports       for each row execute function private.meldung_wache();
drop trigger if exists ab_wache on public.friend_swipes; create trigger ab_wache before insert on public.friend_swipes for each row execute function private.wisch_wache();
revoke insert on table public.messages from authenticated;
grant insert (id, sender_id, receiver_id, kind, body, payload) on table public.messages to authenticated;

/** Drei Meldungen nehmen jemanden aus Freunde und Date. Es zählen nur Meldungen von Leuten, die wirklich mit der Person zu tun hatten und selbst trainieren. Fake-Konten können so niemanden rauswerfen. */
create or replace function private.report_dating() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(distinct r.reporter_id) from public.reports r where r.reported_id = new.reported_id and r.created_at > now() - interval '90 days' and private.proven_days(r.reporter_id) >= 1
        and (private.are_friends(r.reporter_id, r.reported_id)
          or exists (select 1 from public.messages m where m.sender_id = r.reported_id and m.receiver_id = r.reporter_id)
          or exists (select 1 from public.date_offers o where o.from_user = r.reported_id and o.to_user = r.reporter_id)
          or exists (select 1 from public.seconds s where s.user_a = least(r.reporter_id, r.reported_id) and s.user_b = greatest(r.reporter_id, r.reported_id) or s.user_b = least(r.reporter_id, r.reported_id) and s.user_a = greatest(r.reporter_id, r.reported_id)))) >= 3 then
    insert into private.friend_bans (user_id) values (new.reported_id) on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function private.report_dating() from public, anon, authenticated;
drop trigger if exists reports_dating on public.reports;
create trigger reports_dating after insert on public.reports for each row execute function private.report_dating();
create or replace function private.dating_fits(a uuid, b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.in_dating(a) and private.in_dating(b) and not private.is_blocked(a, b) and not exists (select 1 from private.friend_bans z where z.user_id in (a, b))
     and exists (select 1 from public.dating_profiles x, public.dating_profiles y where x.user_id = a and y.user_id = b and y.gender = any (x.seeks) and x.gender = any (y.seeks))
$$;
revoke all on function private.dating_fits(uuid, uuid) from public, anon, authenticated;

/* ── 4 · Treffen: Wer dabei ist, sehen nur die, die dabei sind. Alte Treffen sieht niemand Fremdes ── */
drop policy if exists "sessions_select" on public.sessions;
create policy "sessions_select" on public.sessions for select to authenticated using (host_id = (select auth.uid()) or (select auth.uid()) = any (participants));

create or replace function public.treffen_liste() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(to_jsonb(q) || jsonb_build_object('n', cardinality(q.participants), 'participants', case when me = any (q.participants) or q.host_id = me then to_jsonb(q.participants) else '[]'::jsonb end,
        'host', jsonb_build_object('name', private.first_name(q.host_id), 'photos', (select to_jsonb(p.photos[1:1]) from public.profiles p where p.id = q.host_id))) order by q.start_at)
    from (select s.* from public.sessions s where s.start_at > now() - interval '4 hours' and not private.is_blocked(s.host_id, me)
             and not exists (select 1 from unnest(s.participants) x where private.is_blocked(x, me)) order by s.start_at limit 300) q), '[]'::jsonb);
end $$;
revoke all on function public.treffen_liste() from public, anon;
grant execute on function public.treffen_liste() to authenticated;

create or replace function private.treffen_wache() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() <> new.host_id then return new; end if;
  new.created_at := case when tg_op = 'UPDATE' then old.created_at else now() end;
  new.place := left(new.place, 120); new.pace := left(new.pace, 40); new.level := left(new.level, 40); new.dist := left(new.dist, 40); new.sport := left(new.sport, 24);
  if tg_op = 'INSERT' then
    if new.start_at is null or new.start_at < now() - interval '1 hour' or new.start_at > now() + interval '90 days' then raise exception 'bad time' using errcode = 'P0001'; end if;
    if not private.darf(new.host_id, 'treffen', 15, interval '1 day') then raise exception 'rate limit' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
revoke all on function private.treffen_wache() from public, anon, authenticated;
drop trigger if exists ab_wache on public.sessions;
create trigger ab_wache before insert or update on public.sessions for each row execute function private.treffen_wache();
revoke insert, update on table public.sessions from authenticated;
grant insert (id, host_id, title, sport, start_at, dur_min, lat, lng, place, pace, level, dist, max_people, coffee, description, participants),
      update (id, host_id, title, sport, start_at, dur_min, lat, lng, place, pace, level, dist, max_people, coffee, description, participants) on table public.sessions to authenticated;

/* ── 5 · Clubs: Mitglieder sehen nur Mitglieder. Niemand macht sich selbst zum geprüften Club ─── */
drop policy if exists "club_members_select" on public.club_members;
create policy "club_members_select" on public.club_members for select to authenticated using (
  user_id = (select auth.uid()) or private.club_creator(club_id) = (select auth.uid())
  or (status = 'accepted' and private.club_dabei(club_id, (select auth.uid())) and not private.is_blocked(user_id, (select auth.uid()))));
create or replace function public.club_people(p_club uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); chef boolean; drin boolean;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.club_visible(p_club, me) then return jsonb_build_object('n', 0, 'leute', '[]'::jsonb); end if;
  chef := coalesce(private.club_creator(p_club) = me, false); drin := private.club_dabei(p_club, me);
  return jsonb_build_object('n', (select count(*) from public.club_members m where m.club_id = p_club and m.status = 'accepted'),
    'leute', coalesce((select jsonb_agg(jsonb_build_object('user_id', q.user_id, 'status', q.status, 'role', q.role, 'joined_at', q.joined_at) order by q.joined_at) from (
      select m.* from public.club_members m where m.club_id = p_club and (chef or m.user_id = me or (drin and m.status = 'accepted' and not private.is_blocked(m.user_id, me))) order by m.joined_at limit 300) q), '[]'::jsonb));
end $$;
revoke all on function public.club_people(uuid) from public, anon;
grant execute on function public.club_people(uuid) to authenticated;
create or replace function private.club_wache() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  new.social_verified := false; new.created_at := now();
  if not private.darf(auth.uid(), 'club_' || new.source, case when new.source = 'user' then 5 else 60 end, interval '1 day') then raise exception 'rate limit' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function private.club_wache() from public, anon, authenticated;
drop trigger if exists ab_wache on public.clubs;
create trigger ab_wache before insert on public.clubs for each row execute function private.club_wache();
revoke insert, update on table public.clubs from authenticated;
grant insert (slug, name, category, sport, description, schedule, event_date, pace_info, price_info, join_mode, meeting_point, city, lat, lng, instagram, website, is_private, source, creator_id, pass_perk) on table public.clubs to authenticated;
revoke insert on table public.club_members from authenticated;
grant insert (club_id, user_id, role, status) on table public.club_members to authenticated;

/* ── 6 · Fotos: Dateiname und Menge begrenzt. Der alte Ordner für Trainingsfotos nimmt nichts mehr an ── */
create or replace function private.fotos_frei(uid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects o where o.bucket_id = 'avatars' and o.name like uid::text || '/%') < 40
$$;
revoke all on function private.fotos_frei(uuid) from public, anon;
grant execute on function private.fotos_frei(uuid) to authenticated;
drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and name ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,60}\.(jpg|jpeg|webp)$' and private.fotos_frei((select auth.uid())));
drop policy if exists "avatars_update_own" on storage.objects;   -- die App überschreibt nie, sie lädt neu hoch
drop policy if exists "proofs_upload" on storage.objects;
update storage.buckets set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/webp'] where id = 'avatars';

/* ── 7 · Kleinere Lecks ───────────────────────────────────────────────────────────────────────── */
-- Einladung zum Rivalen: nur der Vorname, nicht der ganze Name
create or replace function public.duel_invite_preview(p_code text) returns table (title text, target_type text, target_value numeric, stake text, days integer, inviter_name text, expired boolean, used boolean, own boolean) language sql stable security definer set search_path = '' as $$
  select d.title, d.target_type, d.target_value, d.stake, d.days, coalesce(nullif(private.first_name(d.inviter_id), ''), 'Jemand'), d.expires_at < now(), d.redeemed_by is not null, d.inviter_id = auth.uid()
    from public.duel_invites d where auth.uid() is not null and d.code = lower(btrim(p_code)) and not private.is_blocked(d.inviter_id, auth.uid())
$$;
create or replace function public.my_blocks() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', private.first_name(p.id), 'username', p.username, 'foto', p.photos[1]) order by b.created_at desc), '[]'::jsonb)
    from public.blocks b join public.profiles p on p.id = b.blocked_id where b.blocker_id = auth.uid()
$$;
-- Wärmekarte: nur echte Ortsnamen, keine Werbung oder Links
create or replace function public.city_heat() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is null then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('city', q.city, 'lat', q.lat, 'lng', q.lng, 'stufe', case when q.n >= 30 then 3 when q.n >= 10 then 2 else 1 end) order by q.n desc) from (
    select mode() within group (order by trim(p.city)) as city, count(*) as n,
           round((percentile_cont(0.5) within group (order by p.lat))::numeric, 1)::double precision as lat, round((percentile_cont(0.5) within group (order by p.lng))::numeric, 1)::double precision as lng
      from public.profiles p
     where p.onboarded and p.updated_at > now() - interval '90 days' and p.lat is not null and p.lng is not null and trim(coalesce(p.city, '')) ~ '^[[:alpha:]][[:alpha:] .,''’()/-]{1,39}$' and lower(trim(p.city)) <> 'mein standort' and private.sauber(p.city) = p.city
     group by lower(trim(p.city)) having count(*) >= 3 order by count(*) desc limit 60) q), '[]'::jsonb) end
$$;
-- „Zu zweit trainieren“ in der Stadt: Entfernung zum anderen nur grob rechnen, damit niemand einen Wohnort einkreisen kann
do $$
declare d text := pg_get_functiondef('public.my_halves()'::regprocedure);
begin
  if position('round(a.lat' in d) = 0 then
    execute replace(replace(d, 'power(a.lat - b.lat, 2)', 'power(round(a.lat::numeric, 1)::double precision - b.lat, 2)'), '(a.lng - b.lng)', '(round(a.lng::numeric, 1)::double precision - b.lng)');
  end if;
end $$;
-- KI: Kostenbremse für alle zusammen, falls jemand massenhaft Konten anlegt
create or replace function public.coach_take() returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); heute date := (now() at time zone 'Europe/Berlin')::date; stand integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if (select coalesce(sum(c.n), 0) from private.coach_calls c where c.day = heute) >= 1500 then return false; end if;
  delete from private.coach_calls c where c.user_id = me and c.day < heute;
  insert into private.coach_calls as c (user_id, day, n) values (me, heute, 1) on conflict (user_id, day) do update set n = c.n + 1 where c.n < 15 returning c.n into stand;
  return stand is not null;
end $$;
create or replace function public.import_take() returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); heute date := (now() at time zone 'Europe/Berlin')::date; stand integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if (select coalesce(sum(c.n), 0) from private.import_calls c where c.day = heute) >= 300 then return false; end if;
  delete from private.import_calls c where c.user_id = me and c.day < heute;
  insert into private.import_calls as c (user_id, day, n) values (me, heute, 1) on conflict (user_id, day) do update set n = c.n + 1 where c.n < 10 returning c.n into stand;
  return stand is not null;
end $$;
revoke all on function public.duel_invite_preview(text), public.my_blocks(), public.city_heat(), public.coach_take(), public.import_take() from public, anon;
grant execute on function public.duel_invite_preview(text), public.my_blocks(), public.city_heat(), public.coach_take(), public.import_take() to authenticated;

/* ── 8 · Feedback, Abstürze, Absprünge. Lesen kannst nur du im Supabase-Dashboard ─────────────── */
create table if not exists public.feedback (
  id bigint generated always as identity primary key, at timestamptz not null default now(), user_id uuid references auth.users (id) on delete set null,
  text text not null check (char_length(text) between 3 and 2000), wo text not null default '' check (char_length(wo) <= 60), version text not null default '' check (char_length(version) <= 40), geraet text not null default '' check (char_length(geraet) <= 80));
create table if not exists public.abstuerze (
  kennung text primary key, zuerst timestamptz not null default now(), zuletzt timestamptz not null default now(), n bigint not null default 1,
  meldung text not null default '', stapel text not null default '', wo text not null default '', version text not null default '', geraet text not null default '');
create table if not exists public.trichter (tag date not null, schritt text not null, n bigint not null default 0, primary key (tag, schritt));
alter table public.feedback enable row level security; alter table public.abstuerze enable row level security; alter table public.trichter enable row level security;
revoke all on table public.feedback, public.abstuerze, public.trichter from public, anon, authenticated;

/** Entfernt alles, was auf eine Person zeigen könnte: Mail, Schlüssel, Kennungen, genaue Koordinaten, Adress-Anhänge */
create or replace function private.anonym(t text, laenge integer) returns text language sql immutable set search_path = '' as $$
  select left(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(coalesce(t, ''), '[[:cntrl:]]+', ' ', 'g'), '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+', '(mail)', 'g'),
    '(eyJ|sb_|sk-)[A-Za-z0-9_.-]{8,}', '(schluessel)', 'g'), '[0-9a-fA-F]{8}-[0-9a-fA-F-]{27}', '(id)', 'g'), '(-?\d{1,3}\.\d{3,}|[?#][^ )]*)', '(x)', 'g'), laenge)
$$;
revoke all on function private.anonym(text, integer) from public, anon, authenticated;

create or replace function public.feedback_send(p_text text, p_info jsonb default '{}'::jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); x text := btrim(regexp_replace(coalesce(p_text, ''), '[\x01-\x09\x0b-\x1f]', ' ', 'g'));
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if char_length(x) < 3 then raise exception 'too short' using errcode = 'P0001'; end if;
  if not private.darf(me, 'feedback', 10, interval '1 day') then raise exception 'rate limit' using errcode = 'P0001'; end if;
  insert into public.feedback (user_id, text, wo, version, geraet) values (me, left(x, 2000), left(coalesce(p_info ->> 'wo', ''), 60), left(coalesce(p_info ->> 'version', ''), 40), left(coalesce(p_info ->> 'geraet', ''), 80));
end $$;
create or replace function public.absturz(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare m text := private.anonym(p ->> 'meldung', 300); s text := private.anonym(p ->> 'stapel', 1500); k text;
begin
  if jsonb_typeof(p) is distinct from 'object' or char_length(m) < 3 then return; end if;
  k := md5(m || left(s, 200) || coalesce(p ->> 'version', ''));
  update public.abstuerze set n = n + 1, zuletzt = now() where kennung = k;
  if found then return; end if;
  delete from public.abstuerze where zuletzt < now() - interval '90 days';
  if (select count(*) filter (where zuerst > now() - interval '1 day') >= 100 or count(*) >= 2000 from public.abstuerze) then return; end if;   -- läuft nie voll
  insert into public.abstuerze (kennung, meldung, stapel, wo, version, geraet) values (k, m, s, private.anonym(p ->> 'wo', 60), private.anonym(p ->> 'version', 40), private.anonym(p ->> 'geraet', 80)) on conflict do nothing;
end $$;
/** Zählt nur, wie oft ein Schritt vorkam. Keine Kennung, keine Person, keine IP. */
create or replace function public.schritt(p_schritt text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_schritt is null or p_schritt <> all (array['start', 'karte1', 'karte2', 'karte3', 'karte4', 'probe', 'ziel', 'anmelden_auf', 'konto_da', 'konto_fehler', 'profil1', 'profil2', 'profil3', 'drin', 'workout_start', 'workout_1', 'workout_2', 'pact_1', 'freund_1', 'einladung', 'erinnerung_ja', 'erinnerung_nein', 'konto_weg']) then return; end if;
  insert into public.trichter as t (tag, schritt, n) values ((now() at time zone 'Europe/Berlin')::date, p_schritt, 1) on conflict (tag, schritt) do update set n = least(t.n + 1, 10000000);
end $$;
revoke all on function public.feedback_send(text, jsonb), public.absturz(jsonb), public.schritt(text) from public, anon, authenticated;
grant execute on function public.feedback_send(text, jsonb) to authenticated;
grant execute on function public.absturz(jsonb), public.schritt(text) to anon, authenticated;

/** Wo steigen Leute aus? Nur für dich im SQL-Editor: select * from private.auswertung(); */
create or replace function private.auswertung(p_tage integer default 30) returns table (schritt text, wie_viele bigint, von_100 numeric) language sql stable security definer set search_path = '' as $$
  with ab as (select ((now() at time zone 'Europe/Berlin')::date - greatest(1, p_tage) + 1) as d),
  k(nr, id, name) as (values (1, 'start', 'App zum ersten Mal offen'), (2, 'karte2', 'Karte 2 gesehen'), (3, 'karte3', 'Karte 3 gesehen'), (4, 'karte4', 'Karte 4 gesehen'), (5, 'probe', 'Tage angetippt'), (6, 'ziel', 'Ziel gewählt'), (7, 'anmelden_auf', 'Registrieren gesehen'),
    (8, 'konto_da', 'Konto erstellt'), (9, 'profil1', 'Name und Stadt'), (10, 'profil2', 'Sport gewählt'), (11, 'drin', 'In der App'), (12, 'workout_start', 'Erstes Workout gestartet'), (13, 'workout_1', 'Erstes Workout gezählt'), (14, 'workout_2', 'Zweites Workout gezählt'),
    (15, 'pact_1', 'Erster Pact zu zweit'), (16, 'freund_1', 'Erster Freund'), (17, 'einladung', 'Jemanden eingeladen'), (18, 'konto_fehler', 'Registrieren ging schief'), (19, 'erinnerung_ja', 'Erinnerung: ja'), (20, 'erinnerung_nein', 'Erinnerung: nein'), (21, 'konto_weg', 'Konto gelöscht')),
  z as (select t.schritt as id, sum(t.n)::bigint as n from public.trichter t, ab where t.tag >= ab.d group by 1), oben as (select greatest(coalesce((select n from z where id = 'start'), 0), 1) as n),
  leute as (select a.user_id as u, min(a.start_at) as erst, max(a.start_at) as letzt, count(distinct (a.start_at at time zone 'Europe/Berlin')::date) as tage from public.activities a group by 1), alle as (select greatest(count(*), 1) as n from public.profiles where onboarded)
  select x.name, x.n, x.p from (
    select k.nr, k.name, coalesce(z.n, 0) as n, round(100.0 * coalesce(z.n, 0) / (select n from oben), 1) as p from k left join z on z.id = k.id
    union all select 30, 'Alle Konten', (select count(*) from public.profiles where onboarded), null
    union all select 31, 'davon mit Workout', (select count(*) from leute), round(100.0 * (select count(*) from leute) / (select n from alle), 1)
    union all select 32, 'davon an einem 2. Tag', (select count(*) from leute where tage >= 2), round(100.0 * (select count(*) from leute where tage >= 2) / (select n from alle), 1)
    union all select 33, 'davon nach einer Woche noch da', (select count(*) from leute where letzt >= erst + interval '7 days'), round(100.0 * (select count(*) from leute where letzt >= erst + interval '7 days') / (select n from alle), 1)
    union all select 40, 'Abstürze (verschiedene)', (select count(*) from public.abstuerze a, ab where a.zuletzt >= ab.d), null
    union all select 41, 'Nachrichten im Feedback', (select count(*) from public.feedback f, ab where f.at >= ab.d), null) x order by x.nr
$$;
revoke all on function private.auswertung(integer) from public, anon, authenticated;

/* ── 9 · Was die App nicht mehr benutzt, ist zu ───────────────────────────────────────────────── */
do $$
declare t text; f record;
begin
  foreach t in array array['likes', 'pacts', 'pact_tips', 'pact_comments', 'friend_streaks', 'status_pings', 'territories', 'territory_claim_log', 'territory_losses', 'duel_invites', 'takt_prefs', 'sentences'] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on table public.%I from public, anon, authenticated', t);   -- nimmt auch die Rechte an einzelnen Spalten mit
    end if;
  end loop;
  for f in select p.oid::regprocedure as sig from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('people_near', 'public_pacts', 'pact_progress', 'redeem_duel_invite', 'refresh_friend_streaks', 'refresh_my_stats', 'territories_near', 'claim_territory', 'territory_watch', 'toggle_ping_kudos', 'upgrade_like_note', 'my_house', 'dating_preview', 'confirm_human_selfie') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
  -- Kein Recht, das die App nicht braucht: Leeren, Verweise und Auslöser
  for f in select c.oid::regclass as sig from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') loop
    execute format('revoke truncate, references, trigger on table %s from public, anon, authenticated', f.sig);
    execute format('revoke all on table %s from anon', f.sig);
    execute format('alter table %s enable row level security', f.sig);
  end loop;
end $$;
-- Neue Tabellen und Funktionen sind ab jetzt zu, bis sie ausdrücklich geöffnet werden
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

notify pgrst, 'reload schema';
commit;
select 'Sicherheit ist drin' as ergebnis;
