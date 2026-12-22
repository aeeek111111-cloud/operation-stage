-- ═══════════════════════════════════════════════════════════════════════════
--  CADENCE · Supabase-Schema
--  Profile, Freundschaften, Likes/Matches, Chat, Sessions, Blockieren, Melden,
--  Account-Löschung, Avatar-Speicher, Realtime, Aktivitäten, Sport-Hub (Clubs),
--  Live-Training, Monats-Rivalität, Duo-Flammen und Freunde-Puls.
--
--  Ausführen: Supabase Dashboard → SQL Editor → komplett einfügen → Run.
--  Das Skript ist idempotent und darf erneut ausgeführt werden.
-- ═══════════════════════════════════════════════════════════════════════════

-- Interne Hilfsfunktionen liegen in "private" (nicht über die Data API erreichbar).
create schema if not exists private;
grant usage on schema private to authenticated;

-- ── 1. Tabellen ─────────────────────────────────────────────────────────────

create table if not exists public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  username          text unique check (username ~ '^[a-z0-9._]{3,20}$'),  -- UNIQUE = Index auf profiles.username
  name              text not null default '' check (char_length(name) <= 60),
  age               int check (age between 18 and 99),
  city              text not null default '' check (char_length(city) <= 120),
  lat               double precision check (lat between -90 and 90),      -- auf ~1 km gerundet (App)
  lng               double precision check (lng between -180 and 180),
  photos            text[] not null default '{}',
  sports            text[] not null default '{}',
  pace              int not null default 330 check (pace between 60 and 1200),  -- Sekunden pro km
  goal              jsonb,
  prompts           jsonb not null default '[]'::jsonb,
  mode              text not null default 'sport' check (mode in ('sport', 'dating')),
  watch             text,
  is_human_verified boolean not null default false,
  onboarded         boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists profiles_candidates_idx on public.profiles (updated_at desc) where onboarded;

create table if not exists public.friendships (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
-- Höchstens eine Freundschaft pro Paar, egal in welche Richtung angefragt wurde
create unique index if not exists friendships_pair_uidx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_requester_idx on public.friendships (requester_id);
create index if not exists friendships_addressee_idx on public.friendships (addressee_id);

create table if not exists public.likes (
  liker_id   uuid not null references public.profiles (id) on delete cascade,
  liked_id   uuid not null references public.profiles (id) on delete cascade,
  note       text check (char_length(note) <= 500),     -- optionale Nachricht zum Like
  context    text check (char_length(context) <= 140),  -- worauf sie sich bezieht (Prompt/Foto)
  created_at timestamptz not null default now(),
  primary key (liker_id, liked_id),
  check (liker_id <> liked_id)
);
create index if not exists likes_liked_idx on public.likes (liked_id);

create table if not exists public.matches (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.profiles (id) on delete cascade,
  user_b     uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);
create index if not exists matches_user_b_idx on public.matches (user_b);

create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  kind        text not null default 'text' check (kind in ('text', 'proposal', 'accept')),
  body        text not null default '' check (char_length(body) <= 4000),
  payload     jsonb,
  created_at  timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists messages_sender_idx on public.messages (sender_id, created_at desc);
create index if not exists messages_receiver_idx on public.messages (receiver_id, created_at desc);

create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  host_id      uuid not null references public.profiles (id) on delete cascade,
  title        text not null default '' check (char_length(title) <= 80),
  sport        text not null default 'run',
  start_at     timestamptz not null,
  dur_min      int not null default 60 check (dur_min between 1 and 1440),
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  place        text not null default '',
  pace         text not null default '',
  level        text not null default 'Alle Level',
  dist         text not null default '',
  max_people   int not null default 12 check (max_people between 2 and 500),
  coffee       boolean not null default false,
  description  text not null default '' check (char_length(description) <= 500),
  participants uuid[] not null default '{}',
  created_at   timestamptz not null default now()
);
create index if not exists sessions_start_idx on public.sessions (start_at);
create index if not exists sessions_host_idx on public.sessions (host_id);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists blocks_blocked_idx on public.blocks (blocked_id);

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (reason in ('fake', 'spam', 'abuse')),
  details     text not null default '' check (char_length(details) <= 500),
  status      text not null default 'open' check (status in ('open', 'reviewed', 'actioned')),
  created_at  timestamptz not null default now(),
  check (reporter_id <> reported_id)
);
create index if not exists reports_open_idx on public.reports (created_at) where status = 'open';
create index if not exists reports_reported_idx on public.reports (reported_id);

-- ── 2. Hilfsfunktionen (für RLS) ────────────────────────────────────────────

-- true, wenn a b blockiert hat oder umgekehrt
create or replace function private.is_blocked(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.blocks x
    where (x.blocker_id = a and x.blocked_id = b)
       or (x.blocker_id = b and x.blocked_id = a)
  );
$$;

-- Schreiben dürfen nur Matches und bestätigte Freund:innen, die sich nicht blockiert haben
create or replace function private.can_message(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select a <> b
     and not private.is_blocked(a, b)
     and (
       exists (select 1 from public.matches m
               where m.user_a = least(a, b) and m.user_b = greatest(a, b))
       or exists (select 1 from public.friendships f
                  where least(f.requester_id, f.addressee_id) = least(a, b)
                    and greatest(f.requester_id, f.addressee_id) = greatest(a, b)
                    and f.status = 'accepted')
     );
$$;

revoke all on function private.is_blocked(uuid, uuid), private.can_message(uuid, uuid) from public, anon;
grant execute on function private.is_blocked(uuid, uuid), private.can_message(uuid, uuid) to authenticated;

-- ── 3. Trigger ──────────────────────────────────────────────────────────────

-- profiles.updated_at pflegen (dient auch als „zuletzt aktiv“)
create or replace function private.touch_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch
  before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Gegenseitiger Like → Match; die Like-Nachrichten beider Seiten werden die ersten Chatnachrichten
create or replace function private.on_like()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  back public.likes%rowtype;
  n int;
begin
  -- serialisiert gleichzeitige Likes desselben Paares, damit kein Match verloren geht
  perform pg_advisory_xact_lock(hashtextextended(
    least(new.liker_id, new.liked_id)::text || greatest(new.liker_id, new.liked_id)::text, 0));

  select * into back from public.likes
  where liker_id = new.liked_id and liked_id = new.liker_id;
  if not found or private.is_blocked(new.liker_id, new.liked_id) then
    return new;
  end if;

  insert into public.matches (user_a, user_b)
  values (least(new.liker_id, new.liked_id), greatest(new.liker_id, new.liked_id))
  on conflict (user_a, user_b) do nothing;
  get diagnostics n = row_count;

  if n > 0 then
    if coalesce(btrim(back.note), '') <> '' then
      insert into public.messages (sender_id, receiver_id, body, payload, created_at)
      values (back.liker_id, back.liked_id, back.note,
              case when back.context is null then null else jsonb_build_object('context', back.context) end,
              back.created_at);
    end if;
    if coalesce(btrim(new.note), '') <> '' then
      insert into public.messages (sender_id, receiver_id, body, payload)
      values (new.liker_id, new.liked_id, new.note,
              case when new.context is null then null else jsonb_build_object('context', new.context) end);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists likes_match on public.likes;
create trigger likes_match
  after insert on public.likes
  for each row execute function private.on_like();

-- Sessions: Teilnehmer:innen nur über join_session/leave_session; Host ist fix
create or replace function private.sessions_guard()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.participants := array[new.host_id];
    else
      new.host_id := old.host_id;
      new.participants := old.participants;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists sessions_guard on public.sessions;
create trigger sessions_guard
  before insert or update on public.sessions
  for each row execute function private.sessions_guard();

-- ── 4. RPC-Funktionen (supabase.rpc) ────────────────────────────────────────

-- Alle, die ich blockiert habe oder die mich blockiert haben
create or replace function public.my_block_list()
returns table (id uuid)
language sql stable security definer set search_path = ''
as $$
  select b.blocked_id from public.blocks b where b.blocker_id = (select auth.uid())
  union
  select b.blocker_id from public.blocks b where b.blocked_id = (select auth.uid());
$$;

create or replace function public.join_session(sid uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s public.sessions%rowtype;
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;
  select * into s from public.sessions where id = sid for update;
  if not found then
    raise exception 'session_not_found';
  end if;
  if me = any (s.participants) then
    return;
  end if;
  if private.is_blocked(me, s.host_id) then
    raise exception 'session_blocked';
  end if;
  if cardinality(s.participants) >= s.max_people then
    raise exception 'session_full';
  end if;
  update public.sessions set participants = array_append(participants, me) where id = sid;
end;
$$;

create or replace function public.leave_session(sid uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;
  update public.sessions
  set participants = array_remove(participants, me)
  where id = sid and host_id <> me and me = any (participants);
end;
$$;

-- App-Store-Pflicht: Account mit allen Daten löschen.
-- Avatare entfernt die App vorher über die Storage-API (SQL darf storage.objects nicht direkt löschen).
create or replace function public.delete_own_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;
  update public.sessions set participants = array_remove(participants, me) where me = any (participants);
  delete from public.profiles where id = me;  -- CASCADE: Likes, Matches, Nachrichten, Sessions, Freundschaften, Blocks, Meldungen
  delete from auth.users where id = me;       -- Login-Konto
end;
$$;

revoke all on function public.my_block_list(), public.join_session(uuid), public.leave_session(uuid),
  public.delete_own_account() from public, anon;
grant execute on function public.my_block_list(), public.join_session(uuid), public.leave_session(uuid),
  public.delete_own_account() to authenticated;

-- ── 5. Rechte (nur angemeldete Nutzer:innen, nur was die App braucht) ───────

revoke all on table public.profiles, public.friendships, public.likes, public.matches,
  public.messages, public.sessions, public.blocks, public.reports from anon, authenticated;

grant select, insert, update         on table public.profiles    to authenticated;
grant select, insert, delete         on table public.friendships to authenticated;
grant update (status)                on table public.friendships to authenticated;  -- nur annehmen
grant select, insert                 on table public.likes       to authenticated;
grant select                         on table public.matches     to authenticated;  -- entstehen per Trigger
grant select, insert                 on table public.messages    to authenticated;
grant select, insert, update, delete on table public.sessions    to authenticated;
grant select, insert, delete         on table public.blocks      to authenticated;
grant insert (reporter_id, reported_id, reason, details) on table public.reports to authenticated;

-- ── 6. Row Level Security ───────────────────────────────────────────────────

alter table public.profiles    enable row level security;
alter table public.friendships enable row level security;
alter table public.likes       enable row level security;
alter table public.matches     enable row level security;
alter table public.messages    enable row level security;
alter table public.sessions    enable row level security;
alter table public.blocks      enable row level security;
alter table public.reports     enable row level security;

-- profiles: alle Angemeldeten sehen Profile, außer bei Blockierung (beide Richtungen)
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or not private.is_blocked(id, (select auth.uid())));
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- friendships
drop policy if exists "friendships_select" on public.friendships;
create policy "friendships_select" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
drop policy if exists "friendships_request" on public.friendships;
create policy "friendships_request" on public.friendships for insert to authenticated
  with check (requester_id = (select auth.uid()) and status = 'pending'
              and not private.is_blocked(requester_id, addressee_id));
drop policy if exists "friendships_accept" on public.friendships;
create policy "friendships_accept" on public.friendships for update to authenticated
  using (addressee_id = (select auth.uid()))
  with check (addressee_id = (select auth.uid()) and status = 'accepted');
drop policy if exists "friendships_delete" on public.friendships;
create policy "friendships_delete" on public.friendships for delete to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

-- likes
drop policy if exists "likes_select" on public.likes;
create policy "likes_select" on public.likes for select to authenticated
  using ((select auth.uid()) in (liker_id, liked_id));
drop policy if exists "likes_insert" on public.likes;
create policy "likes_insert" on public.likes for insert to authenticated
  with check (liker_id = (select auth.uid()) and not private.is_blocked(liker_id, liked_id));

-- matches (nur lesen; anlegen nur per Trigger)
drop policy if exists "matches_select" on public.matches;
create policy "matches_select" on public.matches for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));

-- messages
drop policy if exists "messages_select" on public.messages;
create policy "messages_select" on public.messages for select to authenticated
  using ((select auth.uid()) in (sender_id, receiver_id));
drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and private.can_message(sender_id, receiver_id));

-- sessions (Community-Karte)
drop policy if exists "sessions_select" on public.sessions;
create policy "sessions_select" on public.sessions for select to authenticated
  using (true);
drop policy if exists "sessions_insert_own" on public.sessions;
create policy "sessions_insert_own" on public.sessions for insert to authenticated
  with check (host_id = (select auth.uid()));
drop policy if exists "sessions_update_own" on public.sessions;
create policy "sessions_update_own" on public.sessions for update to authenticated
  using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()));
drop policy if exists "sessions_delete_own" on public.sessions;
create policy "sessions_delete_own" on public.sessions for delete to authenticated
  using (host_id = (select auth.uid()));

-- blocks
drop policy if exists "blocks_select_own" on public.blocks;
create policy "blocks_select_own" on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
drop policy if exists "blocks_insert_own" on public.blocks;
create policy "blocks_insert_own" on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
drop policy if exists "blocks_delete_own" on public.blocks;
create policy "blocks_delete_own" on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- reports (nur melden; Moderation sieht sie im Dashboard)
drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));

-- ── 7. Storage: Bucket "avatars" ────────────────────────────────────────────
-- Öffentlich lesbar über die Public-URL; schreiben nur in den eigenen Ordner <user-id>/…

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_list_own" on storage.objects;
create policy "avatars_list_own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ── 8. Realtime ─────────────────────────────────────────────────────────────

do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['messages', 'friendships', 'matches'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ── 9. Aktivitäten (Apple Health, .GPX, manuell) + Wochen-km ────────────────
-- Einzelne Aktivitäten sieht nur ihr:e Besitzer:in; andere sehen nur profiles.week_km.

alter table public.profiles add column if not exists week_km numeric(6,1) not null default 0
  check (week_km >= 0 and week_km <= 2000);

create table if not exists public.activities (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  ext_id     text not null check (char_length(ext_id) between 1 and 120),
  sport      text not null default 'run' check (char_length(sport) between 1 and 24),
  start_at   timestamptz not null,
  km         numeric(7,2) not null default 0 check (km between 0 and 1000),
  minutes    int not null default 0 check (minutes between 0 and 2880),
  kcal       int check (kcal between 0 and 20000),
  source     text not null default 'manual' check (source in ('manual', 'gpx', 'health')),
  created_at timestamptz not null default now(),
  unique (user_id, ext_id)
);
create index if not exists activities_user_start_idx on public.activities (user_id, start_at desc);

revoke all on table public.activities from anon, authenticated;
grant select, insert, update, delete on table public.activities to authenticated;
alter table public.activities enable row level security;
drop policy if exists "activities_own" on public.activities;
create policy "activities_own" on public.activities for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── 10. Sport-Hub: Clubs, Races & Gyms + Mitglieder und Beitrittsanfragen ───
-- category:  run_club | race | gym | community
-- join_mode: open = direkt dabei · request = Anfrage an den Club · external = offizielle Anmeldung beim Veranstalter
-- source:    curated = von CADENCE gepflegt · user = von Nutzer:innen erstellt · auto = aus OpenStreetMap übernommen

create table if not exists public.clubs (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  name          text not null check (char_length(name) between 2 and 80),
  category      text not null default 'run_club' check (category in ('run_club', 'race', 'gym', 'community')),
  sport         text not null check (sport in ('run', 'hybrid', 'strength', 'bike', 'swim', 'trail', 'tennis')),
  description   text not null default '' check (char_length(description) <= 600),
  schedule      text not null default '' check (char_length(schedule) <= 120),
  event_date    timestamptz,
  pace_info     text not null default '' check (char_length(pace_info) <= 120),
  price_info    text not null default 'Kostenlos' check (char_length(price_info) between 1 and 60),
  join_mode     text not null default 'open' check (join_mode in ('open', 'request', 'external')),
  meeting_point text not null default '' check (char_length(meeting_point) <= 120),
  city          text not null default '' check (char_length(city) <= 80),
  lat           double precision check (lat between -90 and 90),
  lng           double precision check (lng between -180 and 180),
  instagram     text not null default '' check (instagram ~ '^[A-Za-z0-9._]{0,30}$'),          -- Handle ohne @
  website       text not null default '' check (website = '' or (website ~ '^https://[^[:space:]"''<>]+$' and char_length(website) <= 300)),
  is_private    boolean not null default false,
  invite_code   text unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10) check (invite_code ~ '^[a-z0-9]{6,40}$'),
  source        text not null default 'user' check (source in ('curated', 'user', 'auto')),
  creator_id    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists clubs_creator_idx on public.clubs (creator_id);
create index if not exists clubs_event_date_idx on public.clubs (event_date);

create table if not exists public.club_members (
  club_id   uuid not null references public.clubs (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member')),
  status    text not null default 'accepted' check (status in ('accepted', 'pending')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index if not exists club_members_user_idx on public.club_members (user_id);

-- Hilfsfunktionen für RLS (security definer: kein Rekursionsfehler zwischen clubs und club_members)
create or replace function private.club_creator(cid uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$ select creator_id from public.clubs where id = cid $$;

create or replace function private.club_needs_request(cid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select join_mode = 'request' or is_private from public.clubs where id = cid), true) $$;

create or replace function private.is_club_member(cid uuid, uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.club_members where club_id = cid and user_id = uid) $$;

create or replace function private.club_visible(cid uuid, uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.clubs c where c.id = cid and (not c.is_private or c.creator_id = uid))
      or exists (select 1 from public.club_members m where m.club_id = cid and m.user_id = uid)
$$;

-- Wer einen Club erstellt, ist automatisch Owner
create or replace function private.on_club_created()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.creator_id is not null then
    insert into public.club_members (club_id, user_id, role, status)
    values (new.id, new.creator_id, 'owner', 'accepted')
    on conflict (club_id, user_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists clubs_owner on public.clubs;
create trigger clubs_owner after insert on public.clubs
  for each row execute function private.on_club_created();

-- Einladungslink ?club=CODE: löst auch private Clubs auf (nur für Angemeldete)
create or replace function public.get_club_by_invite(code text)
returns setof public.clubs
language sql stable security definer set search_path = ''
as $$
  select c.* from public.clubs c
  where (select auth.uid()) is not null and c.invite_code = lower(btrim(code))
  limit 1
$$;
revoke all on function public.get_club_by_invite(text) from public, anon;
grant execute on function public.get_club_by_invite(text) to authenticated;

revoke all on table public.clubs, public.club_members from anon, authenticated;
grant select, insert, update, delete on table public.clubs to authenticated;
grant select, insert, delete on table public.club_members to authenticated;
grant update (status) on table public.club_members to authenticated;  -- nur Anfrage annehmen

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;

-- clubs: öffentliche, eigene und Clubs mit eigener Mitgliedschaft/Anfrage
drop policy if exists "clubs_select" on public.clubs;
create policy "clubs_select" on public.clubs for select to authenticated
  using (not is_private or creator_id = (select auth.uid()) or private.is_club_member(id, (select auth.uid())));
-- Erstellen nur als eigene:r Creator:in; OSM-Orte (source auto) nur als neutrale, offene Einträge ohne Creator
drop policy if exists "clubs_insert_own" on public.clubs;
create policy "clubs_insert_own" on public.clubs for insert to authenticated
  with check (
    (source = 'user' and creator_id = (select auth.uid()) and slug is null)
    or (source = 'auto' and creator_id is null and slug ~ '^osm-[nwr][0-9]{1,12}$' and join_mode = 'open'
        and not is_private and category in ('gym', 'community') and website = '' and instagram = '')
  );
drop policy if exists "clubs_update_own" on public.clubs;
create policy "clubs_update_own" on public.clubs for update to authenticated
  using (creator_id = (select auth.uid()))
  with check (creator_id = (select auth.uid()) and source = 'user' and slug is null);
drop policy if exists "clubs_delete_own" on public.clubs;
create policy "clubs_delete_own" on public.clubs for delete to authenticated
  using (creator_id = (select auth.uid()));

-- club_members: bestätigte Mitglieder sichtbarer Clubs, eigene Einträge, Anfragen an eigene Clubs
drop policy if exists "club_members_select" on public.club_members;
create policy "club_members_select" on public.club_members for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.club_creator(club_id) = (select auth.uid())
    or (status = 'accepted' and private.club_visible(club_id, (select auth.uid()))
        and not private.is_blocked(user_id, (select auth.uid())))
  );
-- nur sich selbst eintragen; bei Anfrage-Clubs und privaten Clubs nur als „pending“ (außer Creator)
drop policy if exists "club_members_insert_self" on public.club_members;
create policy "club_members_insert_self" on public.club_members for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (role = 'member' or private.club_creator(club_id) = (select auth.uid()))
    and (status = 'pending' or private.club_creator(club_id) = (select auth.uid()) or not private.club_needs_request(club_id))
  );
-- Anfrage annehmen: nur Creator, nur auf „accepted“
drop policy if exists "club_members_accept" on public.club_members;
create policy "club_members_accept" on public.club_members for update to authenticated
  using (private.club_creator(club_id) = (select auth.uid()))
  with check (private.club_creator(club_id) = (select auth.uid()) and status = 'accepted');
-- austreten (selbst) oder ablehnen/entfernen (Creator)
drop policy if exists "club_members_delete" on public.club_members;
create policy "club_members_delete" on public.club_members for delete to authenticated
  using (user_id = (select auth.uid()) or private.club_creator(club_id) = (select auth.uid()));

-- Seed: echte Run Clubs, Races 2026/27 und HYROX-/FitX-Gyms (Richtpreise, Anmeldung beim Veranstalter)
insert into public.clubs (slug, name, category, sport, schedule, event_date, pace_info, price_info, join_mode,
  meeting_point, city, lat, lng, instagram, website, source)
values
  ('oace-club-koeln', 'OACE Club Köln', 'run_club', 'run', 'Do · 18:30', null, '6 km · ~6:30 /km', 'Kostenlos', 'open', 'Iron&Soul', 'Köln', 50.9205, 6.929, 'oace.club', '', 'curated'),
  ('oace-club-duesseldorf', 'OACE Club Düsseldorf', 'run_club', 'run', 'Do · 18:30', null, '6 km · ~6:30 /km', 'Kostenlos', 'open', 'Café DAILYDOSE', 'Düsseldorf', 51.221, 6.779, 'oace.club', '', 'curated'),
  ('oace-club-berlin', 'OACE Club Berlin', 'run_club', 'run', 'Do · 18:30', null, '6 km · ~6:30 /km', 'Kostenlos', 'open', 'Mindspace', 'Berlin', 52.5268, 13.4013, 'oace.club', '', 'curated'),
  ('oace-club-hamburg', 'OACE Club Hamburg', 'run_club', 'run', 'Do · 18:30', null, '6 km · ~6:30 /km', 'Kostenlos', 'open', 'Maora Matcha', 'Hamburg', 53.556, 9.968, 'oace.club', '', 'curated'),
  ('oace-club-muenchen', 'OACE Club München', 'run_club', 'run', 'Do · 18:30', null, '6 km · ~6:30 /km', 'Kostenlos', 'open', 'Daily Matcha', 'München', 48.1372, 11.5755, 'oace.club', '', 'curated'),
  ('oace-club-frankfurt', 'OACE Club Frankfurt', 'run_club', 'run', 'Do · 18:30', null, '6 km · ~6:30 /km', 'Kostenlos', 'open', 'Braky Café', 'Frankfurt am Main', 50.115, 8.688, 'oace.club', '', 'curated'),
  ('oace-club-muenster', 'OACE Club Münster', 'run_club', 'run', 'Do · 18:30', null, '6 km · ~6:30 /km', 'Kostenlos', 'open', 'LunaVia Manufaktur', 'Münster', 51.9625, 7.625, 'oace.club', '', 'curated'),
  ('runclub42', 'RUNCLUB42', 'run_club', 'run', 'Do · 18:00', null, 'Alle Level', 'Kostenlos', 'open', 'Ottenbrucher Bahnhof', 'Wuppertal', 51.2611, 7.1253, 'runclub42', '', 'curated'),
  ('wuppertal-running-club', 'Wuppertal Running Club', 'run_club', 'run', 'Mi · 18:30', null, 'Alle Level', 'Kostenlos', 'open', 'Mirker Bahnhof', 'Wuppertal', 51.2673, 7.1517, 'wtalrunning', '', 'curated'),
  ('pace-chasers-wuppertal', 'Pace Chasers Wuppertal', 'run_club', 'run', 'So · 10:00', null, '5–6 km + Kaffee', 'Kostenlos', 'open', 'Xafé Elberfeld', 'Wuppertal', 51.2565, 7.145, 'pacechaserswuppertal', '', 'curated'),
  ('first-miles-running-club', 'First Miles Running Club', 'run_club', 'run', 'Mo · 18:00', null, 'Alle Level', 'Kostenlos', 'open', 'Bahnhof Varresbeck', 'Wuppertal', 51.256, 7.102, 'firstmilescrew', '', 'curated'),
  ('bunert-lauftreff', 'Bunert Lauftreff', 'run_club', 'run', 'Sa · 09:00', null, '5:00–6:00 /km', 'Kostenlos', 'open', 'Friedrich-Ebert-Straße', 'Wuppertal', 51.2555, 7.1365, 'bunertwuppertal', '', 'curated'),
  ('tal-tiger-runclub', 'Tal Tiger Runclub', 'run_club', 'run', 'So · 11:00', null, 'Alle Level', 'Kostenlos', 'open', 'Mirker Bahnhof', 'Wuppertal', 51.2673, 7.1517, 'taltiger.wpt', '', 'curated'),
  ('social-run-cologne', 'Social Run Cologne', 'run_club', 'run', 'So · 09:30', null, 'Alle Level', 'Kostenlos', 'open', 'Sporthochschule', 'Köln', 50.9367, 6.8755, 'socialruncgn', '', 'curated'),
  ('sunday-running-club', 'Sunday Running Club', 'run_club', 'run', 'So · 10:00', null, 'Social Run', 'Kostenlos', 'open', 'Another Cotton Lab', 'Düsseldorf', 51.22, 6.7745, '', '', 'curated'),
  ('paus-run-club', 'PAUS Run Club', 'run_club', 'run', 'Sa · 10:00', null, 'Locker', 'Kostenlos', 'open', 'Zeit für Brot', 'Düsseldorf', 51.2265, 6.78, '', '', 'curated'),
  ('bridge-runners-duesseldorf', 'Bridge Runners Düsseldorf', 'run_club', 'run', 'So · 10:00', null, 'Long Run', 'Kostenlos', 'open', 'Theodor-Heuss-Brücke', 'Düsseldorf', 51.24, 6.7675, '', '', 'curated'),
  ('hy-pe-collective', 'hy:pe collective', 'run_club', 'run', 'Wöchentlich', null, 'Social Run', 'Kostenlos', 'open', 'Kaiserstraße 28', 'Düsseldorf', 51.231, 6.782, '', '', 'curated'),
  ('then-n-there-by-afew', 'THEN ''N'' THERE by AFEW', 'run_club', 'run', 'Wöchentlich', null, 'Community Run', 'Kostenlos', 'open', 'Jacobistraße 2', 'Düsseldorf', 51.229, 6.786, '', '', 'curated'),
  ('kraft-runners-berlin', 'KRAFT Runners Berlin', 'run_club', 'run', 'Di · 19:00', null, 'Alle Level', 'Kostenlos', 'open', 'Berlin-Mitte', 'Berlin', 52.525, 13.395, 'kraftrunners', '', 'curated'),
  ('midnight-runners-berlin', 'Midnight Runners Berlin', 'run_club', 'run', 'Mi · 19:00', null, '10 km · 5 Stops', 'Kostenlos', 'open', 'Berlin-Mitte', 'Berlin', 52.5205, 13.409, '', '', 'curated'),
  ('adidas-runners-hamburg', 'Adidas Runners Hamburg', 'run_club', 'run', 'Di & Do · 19:00', null, 'Pace-Gruppen', 'Kostenlos', 'open', 'Alster', 'Hamburg', 53.565, 10.003, 'runnershamburg', '', 'curated'),
  ('social-run-club-hamburg', 'Social Run Club Hamburg', 'run_club', 'run', 'Sa · 15:00', null, '5 km · Good Vibes', 'Kostenlos', 'open', 'Ballindamm', 'Hamburg', 53.5525, 9.9955, 'socialrun.club', '', 'curated'),
  ('salty-sports-club-muenchen', 'Salty Sports Club München', 'run_club', 'run', 'So · 10:00', null, 'Social Run', 'Kostenlos', 'open', '', 'München', 48.144, 11.585, 'saltysportsclub', '', 'curated'),
  ('salty-sports-club-hamburg', 'Salty Sports Club Hamburg', 'run_club', 'run', 'So · 10:00', null, 'Social Run', 'Kostenlos', 'open', '', 'Hamburg', 53.559, 9.985, 'saltysportsclub', '', 'curated'),
  ('bad-habits-run-club', 'Bad Habits Run Club', 'run_club', 'run', 'Do · 19:00', null, 'Alle Level', 'Kostenlos', 'open', 'Asphaltgold Store', 'Frankfurt am Main', 50.114, 8.679, 'badhabitsrunclub', '', 'curated'),
  ('social-sports-club-dresden', 'Social Sports Club Dresden', 'run_club', 'run', 'So · 10:00', null, 'Social Run', 'Kostenlos', 'open', '', 'Dresden', 51.0504, 13.7373, 'socialsportsclub.de', '', 'curated'),
  ('hyrox-frankfurt-2026', 'HYROX Frankfurt', 'race', 'hybrid', '10.–13.12.2026', '2026-12-10T09:00:00Z'::timestamptz, '8 km + 8 Workouts', 'ab ca. 75–119 €', 'external', 'Messe Frankfurt', 'Frankfurt am Main', 50.1117, 8.647, '', 'https://hyrox.com', 'curated'),
  ('hyrox-koeln-fibo-2027', 'HYROX Köln (FIBO)', 'race', 'hybrid', '08.–11.04.2027', '2027-04-08T09:00:00Z'::timestamptz, '8 km + 8 Workouts', 'ab ca. 84–129 €', 'external', 'Koelnmesse Halle 10.1', 'Köln', 50.9466, 6.984, '', 'https://hyrox.com', 'curated'),
  ('athx-berlin-2027', 'ATHX Berlin', 'race', 'hybrid', '14.–15.08.2027', '2027-08-14T09:00:00Z'::timestamptz, 'Hybrid-Wettkampf', 'ca. 90–130 €', 'external', 'Arena Berlin', 'Berlin', 52.4966, 13.4535, '', 'https://athxgames.com', 'curated'),
  ('ironman-70-3-kraichgau-2027', 'IRONMAN 70.3 Kraichgau', 'race', 'swim', '23.05.2027', '2027-05-23T07:00:00Z'::timestamptz, '1,9 · 90 · 21,1 km', 'ab ca. 360 €', 'external', 'Hardtsee Ubstadt-Weiher', 'Kraichgau', 49.17, 8.613, '', 'https://www.ironman.com/races/im703-kraichgau', 'curated'),
  ('ironman-hamburg-2027', 'IRONMAN Hamburg', 'race', 'swim', '06.06.2027', '2027-06-06T06:30:00Z'::timestamptz, '3,8 · 180 · 42,2 km', 'ab ca. 680 €', 'external', 'Jungfernstieg', 'Hamburg', 53.553, 9.9925, '', 'https://www.ironman.com', 'curated'),
  ('ironman-european-championship-frankfurt-2027', 'IRONMAN European Championship Frankfurt', 'race', 'swim', '27.06.2027', '2027-06-27T06:30:00Z'::timestamptz, '3,8 · 180 · 42,2 km', 'ab ca. 700 €', 'external', 'Langener Waldsee / Römerberg', 'Frankfurt am Main', 50.1106, 8.682, '', 'https://www.ironman.com', 'curated'),
  ('datev-challenge-roth-2027', 'DATEV Challenge Roth', 'race', 'swim', '04.07.2027', '2027-07-04T06:30:00Z'::timestamptz, '3,8 · 180 · 42,2 km', 'ab ca. 690 €', 'external', 'Main-Donau-Kanal', 'Roth', 49.2456, 11.091, '', 'https://www.challenge-roth.com', 'curated'),
  ('ironman-70-3-leipzig-2027', 'IRONMAN 70.3 Leipzig', 'race', 'swim', '08.08.2027', '2027-08-08T07:00:00Z'::timestamptz, '1,9 · 90 · 21,1 km', 'ab ca. 360 €', 'external', '', 'Leipzig', 51.3397, 12.3731, '', 'https://www.ironman.com', 'curated'),
  ('ironman-70-3-duisburg-2027', 'IRONMAN 70.3 Duisburg', 'race', 'swim', '29.08.2027', '2027-08-29T07:00:00Z'::timestamptz, '1,9 · 90 · 21,1 km', 'ab ca. 360 €', 'external', 'Sportpark Wedau', 'Duisburg', 51.404, 6.779, '', 'https://www.ironman.com', 'curated'),
  ('koeln-triathlon-2027', 'Köln Triathlon', 'race', 'swim', '05.09.2027', '2027-09-05T08:00:00Z'::timestamptz, 'Mitteldistanz / Olympisch', 'ca. 95–260 €', 'external', 'Fühlinger See', 'Köln', 51.022, 6.933, '', 'https://www.carglass-koeln-triathlon.de', 'curated'),
  ('ironman-70-3-erkner-2027', 'IRONMAN 70.3 Erkner', 'race', 'swim', '12.09.2027', '2027-09-12T07:00:00Z'::timestamptz, '1,9 · 90 · 21,1 km', 'ab ca. 360 €', 'external', 'Dämeritzsee', 'Erkner', 52.425, 13.735, '', 'https://www.ironman.com', 'curated'),
  ('berliner-halbmarathon-2027', 'Berliner Halbmarathon', 'race', 'run', '04.04.2027', '2027-04-04T09:00:00Z'::timestamptz, '21,1 km', 'ab ca. 75 €', 'external', 'Straße des 17. Juni', 'Berlin', 52.5145, 13.36, '', 'https://www.generali-berliner-halbmarathon.de', 'curated'),
  ('hannover-marathon-2027', 'Hannover Marathon', 'race', 'run', '11.04.2027', '2027-04-11T09:00:00Z'::timestamptz, '10 km · HM · Marathon', 'ca. 35–105 €', 'external', 'Neues Rathaus', 'Hannover', 52.3667, 9.7383, '', 'https://www.marathon-hannover.de', 'curated'),
  ('uniper-duesseldorf-marathon-2027', 'Uniper Düsseldorf Marathon', 'race', 'run', '18.04.2027', '2027-04-18T08:00:00Z'::timestamptz, 'HM · Marathon · Staffel', 'ca. 65–125 €', 'external', 'Rheinpromenade', 'Düsseldorf', 51.2265, 6.771, '', 'https://www.duesseldorf-marathon.de', 'curated'),
  ('haspa-marathon-hamburg-2027', 'Haspa Marathon Hamburg', 'race', 'run', '25.04.2027', '2027-04-25T08:30:00Z'::timestamptz, 'HM · Marathon', 'ca. 75–135 €', 'external', 'Karolinenstraße', 'Hamburg', 53.562, 9.975, '', 'https://www.haspa-marathon-hamburg.de', 'curated'),
  ('15-schwebebahn-lauf-wuppertal-2027', '15. Schwebebahn-Lauf Wuppertal', 'race', 'run', '13.06.2027', '2027-06-13T09:15:00Z'::timestamptz, '5 km · 10 km · 21,1 km', 'ca. 20–45 €', 'external', 'Opernhaus / B7', 'Wuppertal', 51.27, 7.195, '', 'https://schwebebahn-lauf.de', 'curated'),
  ('bmw-berlin-marathon-2027', 'BMW BERLIN-MARATHON', 'race', 'run', '26.09.2027', '2027-09-26T09:15:00Z'::timestamptz, '42,195 km', 'ca. 200 € (Losverfahren)', 'external', 'Straße des 17. Juni', 'Berlin', 52.5145, 13.36, '', 'https://www.bmw-berlin-marathon.com', 'curated'),
  ('generali-koeln-marathon-2027', 'Generali Köln Marathon', 'race', 'run', '03.10.2027', '2027-10-03T09:00:00Z'::timestamptz, 'HM · Marathon', 'ca. 75–140 €', 'external', 'Ottoplatz / Dom', 'Köln', 50.9405, 6.9745, '', 'https://generali-koeln-marathon.de', 'curated'),
  ('bremen-marathon-2027', 'Bremen Marathon', 'race', 'run', '03.10.2027', '2027-10-03T09:30:00Z'::timestamptz, '10 km · HM · Marathon', 'ca. 30–95 €', 'external', 'Marktplatz', 'Bremen', 53.0758, 8.8072, '', 'https://www.swb-marathon.de', 'curated'),
  ('mainova-frankfurt-marathon-2027', 'Mainova Frankfurt Marathon', 'race', 'run', '31.10.2027', '2027-10-31T10:00:00Z'::timestamptz, '42,195 km', 'ca. 100–145 €', 'external', 'Festhalle', 'Frankfurt am Main', 50.1122, 8.6497, '', 'https://www.frankfurt-marathon.com', 'curated'),
  ('25-roentgenlauf-remscheid-2027', '25. Röntgenlauf Remscheid', 'race', 'trail', '31.10.2027', '2027-10-31T08:30:00Z'::timestamptz, '5 km · 10 km · HM · M · 63,3 km Ultra', 'ca. 14–50 €', 'external', 'Sportzentrum Hackenberg, Lennep', 'Remscheid', 51.189, 7.258, '', 'https://www.roentgenlauf.de', 'curated'),
  ('fitx-classx-remscheid', 'FitX ClassX Remscheid', 'gym', 'strength', 'Täglich', null, '37 Live-Kurse/Woche · body x · hix · functional x · fatburn x · yogilatix · tour de x', 'Im FitX-Abo enthalten', 'external', 'FitX Studio Remscheid', 'Remscheid', 51.179, 7.193, '', 'https://www.fitx.de/fitnesskurse', 'curated'),
  ('fitx-classx-wuppertal-langerfeld', 'FitX ClassX Wuppertal-Langerfeld', 'gym', 'strength', 'Täglich', null, '37 Live-Kurse/Woche · body x · hix · functional x · fatburn x · yogilatix · tour de x', 'Im FitX-Abo enthalten', 'external', 'FitX Wuppertal-Langerfeld', 'Wuppertal', 51.279, 7.241, '', 'https://www.fitx.de/fitnesskurse', 'curated'),
  ('fitx-classx-koeln-duesseldorf', 'FitX ClassX Köln & Düsseldorf', 'gym', 'strength', 'Täglich', null, 'Live-Kurse mit Coaches · body x · hix · functional x · fatburn x · yogilatix', 'Im FitX-Abo enthalten', 'external', 'FitX Studios NRW', 'Köln', 50.9375, 6.9603, '', 'https://www.fitx.de/fitnesskurse', 'curated'),
  ('crossfit-wuppertal-hyrox-gym', 'CrossFit Wuppertal · HYROX Gym', 'gym', 'hybrid', 'Wöchentlich', null, 'Offizielles HYROX Training', 'Mitgliedschaft / Drop-in', 'external', 'Solinger Str. 38b', 'Wuppertal', 51.244, 7.13, '', 'https://crossfitwuppertal.de/hyrox-wuppertal/', 'curated'),
  ('skill-cologne-hyrox-gym', 'SKILL Cologne · HYROX Gym', 'gym', 'hybrid', 'Wöchentlich', null, 'Offizielles HYROX Gym', 'Mitgliedschaft / Drop-in', 'external', 'Herzogstr. 16', 'Köln', 50.9395, 6.95, '', 'https://www.skill-cologne.de', 'curated'),
  ('iron-soul-koeln', 'Iron&Soul Köln', 'gym', 'hybrid', 'Täglich', null, 'Functional, Kraft & HYROX', 'Mitgliedschaft / Tageskarte', 'external', 'Weyerstraßerweg 10A', 'Köln', 50.9205, 6.929, '', '', 'curated'),
  ('rheingym-koeln-hyrox-area', 'RheinGym Köln · HYROX Area', 'gym', 'hybrid', 'Täglich', null, '330 m² Turf & HYROX Equipment', 'Mitgliedschaft / Tageskarte', 'external', 'Kölner Str. 60', 'Köln', 50.93, 6.98, '', '', 'curated'),
  ('die-krafthalle-koeln-hyrox-partner', 'Die Krafthalle Köln · HYROX Partner', 'gym', 'hybrid', 'Wöchentlich', null, '30 m Sprintbahn & Athletik', 'Mitgliedschaft / Drop-in', 'external', 'Köln-Porz', 'Köln', 50.883, 7.056, '', '', 'curated'),
  ('beat81-koeln', 'BEAT81 Köln', 'gym', 'hybrid', 'Täglich', null, 'HIIT & Endurance Workouts', 'Abo / Urban Sports Club', 'external', 'Hans-Sachs-Str. 18', 'Köln', 50.948, 6.92, '', 'https://www.beat81.com', 'curated')
on conflict (slug) do nothing;

-- ── 11. Live-Training, Workout-Analyse, Monats-Rivalität, Duo-Flammen, Freunde-Puls ──
-- Freund:innen sehen nur Monats-Summen auf profiles, nie einzelne Aktivitäten oder GPS-Spuren.

-- Monats-Kennzahlen für die 1v1-Rivalität (month_key z. B. '2026-12')
alter table public.profiles add column if not exists month_key text not null default ''
  check (month_key = '' or month_key ~ '^[0-9]{4}-[0-9]{2}$');
alter table public.profiles add column if not exists month_km numeric(7,1) not null default 0
  check (month_km between 0 and 20000);
alter table public.profiles add column if not exists month_steps integer not null default 0
  check (month_steps between 0 and 50000000);
alter table public.profiles add column if not exists month_best_pace integer          -- Sek./km, kleiner = schneller
  check (month_best_pace between 90 and 1800);
alter table public.profiles add column if not exists month_max_kmh numeric(5,1) not null default 0
  check (month_max_kmh between 0 and 120);

-- Aktivitäten: Schritte, Top-Speed, Ø-Herzfrequenz, Anstrengung 1–10, Coach-Notiz; Quelle 'gps' = Live-Tracking in der App
alter table public.activities add column if not exists steps integer not null default 0
  check (steps between 0 and 500000);
alter table public.activities add column if not exists max_kmh numeric(5,1) not null default 0
  check (max_kmh between 0 and 150);
alter table public.activities add column if not exists avg_hr integer
  check (avg_hr between 30 and 240);
alter table public.activities add column if not exists rpe_effort numeric(3,1)
  check (rpe_effort between 1 and 10);
alter table public.activities add column if not exists analysis_note text not null default ''
  check (char_length(analysis_note) <= 600);
alter table public.activities drop constraint if exists activities_source_check;
alter table public.activities add constraint activities_source_check
  check (source in ('manual', 'gpx', 'health', 'gps'));

-- true, wenn a und b bestätigte Freund:innen sind
create or replace function private.are_friends(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where least(f.requester_id, f.addressee_id) = least(a, b)
      and greatest(f.requester_id, f.addressee_id) = greatest(a, b)
      and f.status = 'accepted'
  );
$$;
revoke all on function private.are_friends(uuid, uuid) from public, anon;
grant execute on function private.are_friends(uuid, uuid) to authenticated;

-- Duo-Flammen: gemeinsame Wochen-Streaks (immer user_a < user_b)
create table if not exists public.friend_streaks (
  user_a           uuid not null references auth.users (id) on delete cascade,
  user_b           uuid not null references auth.users (id) on delete cascade,
  streak_weeks     int not null default 0 check (streak_weeks between 0 and 1000),
  last_active_week text check (last_active_week ~ '^[0-9]{4}-W[0-9]{2}$'),   -- ISO-Woche, z. B. '2026-W50'
  updated_at       timestamptz default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);
create index if not exists friend_streaks_user_b_idx on public.friend_streaks (user_b);

-- Spontan-Status „Heute aktiv“ (kind plan) und Freunde-Puls (kind workout)
create table if not exists public.status_pings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  sport      text not null check (char_length(sport) between 1 and 24),
  label      text not null check (char_length(label) between 1 and 140),
  kind       text not null default 'plan' check (kind in ('plan', 'workout')),
  effort     numeric(3,1) check (effort between 1 and 10),
  kudos_ids  uuid[] not null default '{}',
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (expires_at > created_at and expires_at <= created_at + interval '72 hours')
);
create index if not exists status_pings_user_exp_idx on public.status_pings (user_id, expires_at desc);

revoke all on table public.friend_streaks, public.status_pings from anon, authenticated;
grant select, insert, update on table public.friend_streaks to authenticated;
grant select, delete on table public.status_pings to authenticated;
grant insert (user_id, sport, label, kind, effort, expires_at) on table public.status_pings to authenticated;

alter table public.friend_streaks enable row level security;
alter table public.status_pings   enable row level security;

drop policy if exists "friend_streaks_select" on public.friend_streaks;
create policy "friend_streaks_select" on public.friend_streaks for select to authenticated
  using ((select auth.uid()) = user_a or (select auth.uid()) = user_b);
drop policy if exists "friend_streaks_insert" on public.friend_streaks;
create policy "friend_streaks_insert" on public.friend_streaks for insert to authenticated
  with check (((select auth.uid()) = user_a or (select auth.uid()) = user_b) and private.are_friends(user_a, user_b));
drop policy if exists "friend_streaks_update" on public.friend_streaks;
create policy "friend_streaks_update" on public.friend_streaks for update to authenticated
  using ((select auth.uid()) = user_a or (select auth.uid()) = user_b)
  with check (((select auth.uid()) = user_a or (select auth.uid()) = user_b) and private.are_friends(user_a, user_b));

drop policy if exists "status_pings_select" on public.status_pings;
create policy "status_pings_select" on public.status_pings for select to authenticated
  using (expires_at > now() and (
    user_id = (select auth.uid())
    or (private.are_friends(user_id, (select auth.uid())) and not private.is_blocked(user_id, (select auth.uid())))
  ));
drop policy if exists "status_pings_insert_own" on public.status_pings;
create policy "status_pings_insert_own" on public.status_pings for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "status_pings_delete_own" on public.status_pings;
create policy "status_pings_delete_own" on public.status_pings for delete to authenticated
  using (user_id = (select auth.uid()));

-- Respekt (Kudos) geben oder zurücknehmen: nur für eigene oder Pings von Freund:innen
create or replace function public.toggle_ping_kudos(pid uuid)
returns uuid[]
language plpgsql security definer set search_path = ''
as $$
declare
  me      uuid := auth.uid();
  v_owner uuid;
  v_ids   uuid[];
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  select p.user_id into v_owner from public.status_pings p where p.id = pid and p.expires_at > now();
  if v_owner is null or (v_owner <> me and (not private.are_friends(v_owner, me) or private.is_blocked(v_owner, me))) then
    raise exception 'ping not found';
  end if;
  update public.status_pings p
     set kudos_ids = case when me = any (p.kudos_ids) then array_remove(p.kudos_ids, me)
                          else array_append(p.kudos_ids, me) end
   where p.id = pid
  returning p.kudos_ids into v_ids;
  return v_ids;
end;
$$;

-- Duo-Flammen aktualisieren: zündet/wächst, wenn beide diese ISO-Woche (Europe/Berlin) aktiv waren
-- oder gemeinsam an einer Session teilgenommen haben. Liefert alle noch brennenden Flammen.
create or replace function public.refresh_friend_streaks()
returns table (friend_id uuid, weeks int, active_week text, lit_this_week boolean, this_week text)
language plpgsql security definer set search_path = ''
as $$
declare
  me     uuid := auth.uid();
  loc    timestamp := now() at time zone 'Europe/Berlin';
  wk     text := to_char(loc, 'IYYY-"W"IW');
  prev   text := to_char(loc - interval '7 days', 'IYYY-"W"IW');
  w0     timestamptz := date_trunc('week', loc) at time zone 'Europe/Berlin';
  mine   boolean;
  f      record;
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  mine := exists (select 1 from public.activities a
                  where a.user_id = me and a.start_at >= w0 and a.start_at <= now());
  for f in
    select case when fr.requester_id = me then fr.addressee_id else fr.requester_id end as other
      from public.friendships fr
     where fr.status = 'accepted' and me in (fr.requester_id, fr.addressee_id)
  loop
    continue when private.is_blocked(me, f.other);
    if (mine and exists (select 1 from public.activities a
                         where a.user_id = f.other and a.start_at >= w0 and a.start_at <= now()))
       or exists (select 1 from public.sessions s
                  where s.start_at >= w0 and s.start_at <= now()
                    and me = any (s.participants) and f.other = any (s.participants)) then
      insert into public.friend_streaks as fs (user_a, user_b, streak_weeks, last_active_week, updated_at)
      values (least(me, f.other), greatest(me, f.other), 1, wk, now())
      on conflict (user_a, user_b) do update
        set streak_weeks = case when fs.last_active_week = wk then greatest(fs.streak_weeks, 1)
                                when fs.last_active_week = prev then fs.streak_weeks + 1
                                else 1 end,
            last_active_week = wk,
            updated_at = now();
    end if;
  end loop;
  return query
    select case when s.user_a = me then s.user_b else s.user_a end, s.streak_weeks, s.last_active_week,
           s.last_active_week = wk, wk
      from public.friend_streaks s
     where me in (s.user_a, s.user_b) and s.streak_weeks > 0 and s.last_active_week in (wk, prev)
       and private.are_friends(s.user_a, s.user_b);
end;
$$;

revoke all on function public.toggle_ping_kudos(uuid), public.refresh_friend_streaks() from public, anon;
grant execute on function public.toggle_ping_kudos(uuid), public.refresh_friend_streaks() to authenticated;

notify pgrst, 'reload schema';

-- ── 12. Multi-Sport, Gym-PRs, Proof-Fotos, Territorium (Hex-Reviere) & Pacts ──
-- Idempotent. Sicherheitsnetz gegenüber der Vorlage: search_path = '' in allen security-definer-Funktionen,
-- Hex-Zelle wird serverseitig aus lat/lng nachgerechnet, Pacts nur zwischen bestätigten Freund:innen,
-- nach dem Anlegen ist bei Pacts nur noch der Status änderbar, Revier-Inhaber nur für sich & Freund:innen sichtbar.

-- 15 Sportarten (Clubs & Sessions)
alter table public.clubs drop constraint if exists clubs_sport_check;
alter table public.clubs add constraint clubs_sport_check check (sport in (
  'run', 'trail', 'hike', 'bike', 'swim', 'row', 'hybrid', 'strength', 'climb', 'yoga', 'martial', 'football', 'basketball', 'volleyball', 'tennis'));

-- 1) Proof-Foto + Gym-PR-Metadaten
alter table if exists public.status_pings add column if not exists photo_url text default '';
alter table if exists public.activities add column if not exists pr_label text default '';
alter table if exists public.activities add column if not exists pr_weight numeric;
alter table if exists public.activities add column if not exists pr_reps integer;
alter table public.status_pings drop constraint if exists status_pings_photo_url_check;
alter table public.status_pings add constraint status_pings_photo_url_check check (
  photo_url is null or photo_url = ''
  or (photo_url ~ '^https://tjyhqmadpuxvghuepexp\.supabase\.co/storage/v1/object/public/proofs/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$' and char_length(photo_url) <= 300));
alter table public.activities drop constraint if exists activities_pr_check;
alter table public.activities add constraint activities_pr_check check (
  char_length(coalesce(pr_label, '')) <= 40 and (pr_weight is null or pr_weight between 0 and 1000) and (pr_reps is null or pr_reps between 1 and 100));
grant insert (user_id, sport, label, kind, effort, expires_at, photo_url) on table public.status_pings to authenticated;

-- 2) Territorium (Hex-Reviere, 350 m, Web-Mercator-Axialkoordinaten wie in der App)
create table if not exists public.territories (
  hex_id     text primary key check (hex_id ~ '^-?[0-9]{1,7}:-?[0-9]{1,7}$'),
  q          integer not null,
  r          integer not null,
  lat        double precision not null check (lat between -85 and 85),
  lng        double precision not null check (lng between -180 and 180),
  owner_id   uuid references auth.users (id) on delete set null,
  owner_name text not null default '' check (char_length(owner_name) <= 60),
  sport      text not null default 'run' check (char_length(sport) between 1 and 24),
  score      numeric not null default 1 check (score >= 0),
  takeovers  integer not null default 0 check (takeovers >= 0),
  updated_at timestamptz default now()
);
create index if not exists territories_latlng_idx on public.territories (lat, lng);
create index if not exists territories_owner_idx on public.territories (owner_id);
alter table public.territories enable row level security;
revoke all on table public.territories from anon, authenticated;
grant select (hex_id, q, r, lat, lng, sport, score, takeovers, updated_at) on table public.territories to authenticated;
drop policy if exists "territories_select" on public.territories;
create policy "territories_select" on public.territories for select to authenticated using (true);

create or replace function public.claim_territory(
  p_hex_id text, p_q integer, p_r integer,
  p_lat double precision, p_lng double precision,
  p_points numeric, p_sport text default 'run'
) returns public.territories
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid(); v_name text; v_pts numeric := greatest(1, least(coalesce(p_points, 1), 50));
  v_x double precision; v_y double precision; v_qf double precision; v_rf double precision; v_sf double precision;
  v_q integer; v_r integer; v_s integer; v_hex text; v_sport text := left(coalesce(nullif(p_sport, ''), 'run'), 24);
  v_cur public.territories; v_res public.territories;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_lat is null or p_lng is null or p_lat not between -85 and 85 or p_lng not between -180 and 180 then raise exception 'invalid position'; end if;
  -- Hex-Zelle serverseitig aus der Position (identisch zu latLngToHex in der App)
  v_x := radians(p_lng) * 6378137; v_y := ln(tan(pi() / 4 + radians(p_lat) / 2)) * 6378137;
  v_qf := (sqrt(3) / 3 * v_x - v_y / 3) / 350; v_rf := (2.0 / 3 * v_y) / 350; v_sf := -v_qf - v_rf;
  v_q := round(v_qf); v_r := round(v_rf); v_s := round(v_sf);
  if abs(v_q - v_qf) > abs(v_r - v_rf) and abs(v_q - v_qf) > abs(v_s - v_sf) then v_q := -v_r - v_s;
  elsif abs(v_r - v_rf) > abs(v_s - v_sf) then v_r := -v_q - v_s; end if;
  v_hex := v_q || ':' || v_r;
  if v_hex <> p_hex_id or v_q <> p_q or v_r <> p_r then raise exception 'hex mismatch'; end if;
  select coalesce(nullif(name, ''), username, 'Athlet') into v_name from public.profiles where id = v_uid;
  select * into v_cur from public.territories where hex_id = v_hex for update;
  if not found then
    insert into public.territories (hex_id, q, r, lat, lng, owner_id, owner_name, sport, score, takeovers, updated_at)
    values (v_hex, v_q, v_r, p_lat, p_lng, v_uid, left(coalesce(v_name, 'Athlet'), 60), v_sport, v_pts, 0, now())
    on conflict (hex_id) do nothing returning * into v_res;
    if v_res.hex_id is null then select * into v_res from public.territories where hex_id = v_hex; end if;
  elsif v_cur.owner_id = v_uid then
    update public.territories set score = least(v_cur.score + v_pts, 100000), sport = v_sport, owner_name = left(coalesce(v_name, v_cur.owner_name), 60), updated_at = now()
    where hex_id = v_hex returning * into v_res;
  elsif v_pts > v_cur.score or v_cur.updated_at < now() - interval '14 days' or v_cur.owner_id is null then
    update public.territories set owner_id = v_uid, owner_name = left(coalesce(v_name, 'Athlet'), 60), sport = v_sport, score = v_pts, takeovers = v_cur.takeovers + 1, updated_at = now()
    where hex_id = v_hex returning * into v_res;
  else
    v_res := v_cur;
  end if;
  return v_res;
end;
$$;

-- Karte: Reviere im Umkreis; Inhaber:in nur sichtbar, wenn du selbst oder befreundet – sonst anonym
create or replace function public.territories_near(p_lat double precision, p_lng double precision, p_km double precision default 8)
returns table (hex_id text, q integer, r integer, lat double precision, lng double precision, sport text, score numeric, takeovers integer,
               updated_at timestamptz, is_mine boolean, is_friend boolean, owner_name text)
language sql stable security definer set search_path = ''
as $$
  select t.hex_id, t.q, t.r, t.lat, t.lng, t.sport, t.score, t.takeovers, t.updated_at,
         t.owner_id = auth.uid(),
         coalesce(t.owner_id <> auth.uid() and private.are_friends(auth.uid(), t.owner_id), false),
         case when t.owner_id = auth.uid() or private.are_friends(auth.uid(), t.owner_id) then t.owner_name else '' end
  from public.territories t
  where auth.uid() is not null
    and t.lat between p_lat - least(greatest(coalesce(p_km, 8), 1), 30) / 111.0 and p_lat + least(greatest(coalesce(p_km, 8), 1), 30) / 111.0
    and t.lng between p_lng - least(greatest(coalesce(p_km, 8), 1), 30) / (111.0 * greatest(cos(radians(p_lat)), 0.2))
                  and p_lng + least(greatest(coalesce(p_km, 8), 1), 30) / (111.0 * greatest(cos(radians(p_lat)), 0.2))
  order by t.updated_at desc
  limit 600;
$$;
revoke all on function public.claim_territory(text, integer, integer, double precision, double precision, numeric, text) from public, anon;
grant execute on function public.claim_territory(text, integer, integer, double precision, double precision, numeric, text) to authenticated;
revoke all on function public.territories_near(double precision, double precision, double precision) from public, anon;
grant execute on function public.territories_near(double precision, double precision, double precision) to authenticated;

-- 3) Pacts (verbindliche 1v1-Wetten unter Freund:innen)
create table if not exists public.pacts (
  id           uuid primary key default gen_random_uuid(),
  creator_id   uuid not null references auth.users (id) on delete cascade,
  opponent_id  uuid not null references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 80),
  target_type  text not null default 'sessions' check (target_type in ('sessions', 'km', 'steps')),
  target_value numeric not null default 3 check (target_value > 0 and target_value <= 1000000),
  stake        text not null default 'Verlierer zahlt Kaffee' check (char_length(stake) between 1 and 80),
  status       text not null default 'pending' check (status in ('pending', 'active', 'completed', 'declined')),
  starts_at    timestamptz default now(),
  ends_at      timestamptz not null default (now() + interval '7 days'),
  created_at   timestamptz default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '31 days')
);
create index if not exists pacts_creator_idx on public.pacts (creator_id, created_at desc);
create index if not exists pacts_opponent_idx on public.pacts (opponent_id, created_at desc);
alter table public.pacts enable row level security;
revoke all on table public.pacts from anon, authenticated;
grant select, insert, delete on table public.pacts to authenticated;
grant update (status) on table public.pacts to authenticated;   -- nach dem Anlegen ist nur der Status änderbar

drop policy if exists "pacts_select" on public.pacts;
create policy "pacts_select" on public.pacts for select to authenticated
  using ((select auth.uid()) = creator_id or (select auth.uid()) = opponent_id);
drop policy if exists "pacts_insert" on public.pacts;
create policy "pacts_insert" on public.pacts for insert to authenticated
  with check ((select auth.uid()) = creator_id and creator_id <> opponent_id and status = 'pending'
              and private.are_friends(creator_id, opponent_id));
drop policy if exists "pacts_update" on public.pacts;
create policy "pacts_update" on public.pacts for update to authenticated
  using ((select auth.uid()) = creator_id or (select auth.uid()) = opponent_id);
drop policy if exists "pacts_delete" on public.pacts;
create policy "pacts_delete" on public.pacts for delete to authenticated
  using ((select auth.uid()) = creator_id or (select auth.uid()) = opponent_id);

-- Status-Übergänge: annehmen nur durch die Gegenseite; Start der Wertung beim Annehmen
create or replace function private.pacts_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = old.status then return new; end if;
  if old.status = 'pending' and new.status = 'active' then
    if auth.uid() is distinct from old.opponent_id then raise exception 'only the opponent can accept'; end if;
    new.starts_at := now(); new.ends_at := now() + (old.ends_at - old.starts_at);
  elsif old.status = 'pending' and new.status = 'declined' then null;
  elsif old.status = 'active' and new.status = 'completed' then
    if now() < old.ends_at then raise exception 'pact still running'; end if;
  else
    raise exception 'invalid pact transition';
  end if;
  return new;
end;
$$;
drop trigger if exists pacts_guard on public.pacts;
create trigger pacts_guard before update on public.pacts for each row execute function private.pacts_guard();

-- Fortschritt beider Seiten im Pact-Zeitraum: nur Summen, nur für die zwei Beteiligten
create or replace function public.pact_progress(pid uuid)
returns table (user_id uuid, sessions integer, km numeric, steps bigint)
language sql stable security definer set search_path = ''
as $$
  select u.id, count(a.*)::int, coalesce(round(sum(a.km)::numeric, 2), 0), coalesce(sum(a.steps), 0)::bigint
  from public.pacts p
  cross join lateral (values (p.creator_id), (p.opponent_id)) as u(id)
  left join public.activities a on a.user_id = u.id and a.start_at >= p.starts_at and a.start_at < p.ends_at
  where p.id = pid and p.status in ('active', 'completed')
    and (select auth.uid()) in (p.creator_id, p.opponent_id)
  group by u.id;
$$;
revoke all on function public.pact_progress(uuid) from public, anon;
grant execute on function public.pact_progress(uuid) to authenticated;

-- 4) Öffentlicher Bucket für komprimierte Proof-Fotos (nur JPEG, max. 1,5 MB, Upload nur in den eigenen Ordner)
insert into storage.buckets (id, name, public) values ('proofs', 'proofs', true) on conflict (id) do nothing;
update storage.buckets set file_size_limit = 1572864, allowed_mime_types = array['image/jpeg'] where id = 'proofs';
drop policy if exists "proofs_read" on storage.objects;
create policy "proofs_read" on storage.objects for select using (bucket_id = 'proofs');
drop policy if exists "proofs_upload" on storage.objects;
create policy "proofs_upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "proofs_delete" on storage.objects;
create policy "proofs_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);

notify pgrst, 'reload schema';

-- 5) Local Rewards: optionaler Vorteil, den ein Club/Gym/Race für CADENCE-Pass-Inhaber:innen hinterlegt
alter table public.clubs add column if not exists pass_perk text not null default '';
alter table public.clubs drop constraint if exists clubs_pass_perk_check;
alter table public.clubs add constraint clubs_pass_perk_check check (char_length(pass_perk) <= 80);
notify pgrst, 'reload schema';

-- ── 13. Prestige-Index, Physiologie-Engine & Foto-Pflicht ─────────────────────
-- Abweichung von der Vorlage (Datenschutz): profiles ist für alle Angemeldeten lesbar (Matching).
-- Größe, Gewicht, Geschlecht, Ruhepuls & Fokus liegen deshalb in profile_body – lesbar NUR für die eigene Person.

alter table if exists public.profiles add column if not exists highest_tier text not null default 'bronze';
alter table public.profiles drop constraint if exists profiles_highest_tier_check;
alter table public.profiles add constraint profiles_highest_tier_check
  check (highest_tier in ('bronze', 'silber', 'gold', 'platin', 'titan', 'obsidian', 'apex'));

create table if not exists public.profile_body (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  height_cm  integer check (height_cm between 100 and 250),
  weight_kg  numeric(5,1) check (weight_kg between 30 and 300),
  sex        text not null default 'male' check (sex in ('male', 'female', 'diverse')),
  resting_hr integer check (resting_hr between 35 and 110),
  goal_focus text not null default 'hybrid' check (goal_focus in ('endurance', 'strength', 'hybrid', 'definition')),
  updated_at timestamptz not null default now()
);
alter table public.profile_body enable row level security;
revoke all on table public.profile_body from anon, authenticated;
grant select, insert, update, delete on table public.profile_body to authenticated;
drop policy if exists "profile_body_own" on public.profile_body;
create policy "profile_body_own" on public.profile_body for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Berechnete Physiologie-Werte pro Aktivität
alter table if exists public.activities add column if not exists calories_kcal integer default 0;
alter table if exists public.activities add column if not exists recovery_hours integer default 12;
alter table public.activities drop constraint if exists activities_physio_check;
alter table public.activities add constraint activities_physio_check
  check (coalesce(calories_kcal, 0) between 0 and 20000 and coalesce(recovery_hours, 12) between 0 and 96);

-- Profilfotos: Bucket "avatars" (öffentliche URLs, Upload/Ändern/Löschen nur im eigenen Ordner) – Policies siehe Abschnitt 7.
-- Kein zusätzliches öffentliches SELECT auf storage.objects: Public-URLs funktionieren ohne, und so lässt sich der Bucket nicht auflisten.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/webp'];

notify pgrst, 'reload schema';

-- ── 14. APEX Sprint 1: Anti-Cheat-Rate-Limit, Revier-Privacy, Wohnort-Grobkoordinaten ──
-- Nicht-destruktiv: legt nur Tabellen/Indizes/Trigger an und ersetzt Funktionen mit gleicher Signatur.
-- Idempotent: mehrfach ausführbar.

-- 1) Claim-Protokoll: nur für das Rate-Limit (keine Positionen, 48 h Aufbewahrung)
create table if not exists public.territory_claim_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  hex_id text not null,
  created_at timestamptz not null default now()
);
create index if not exists territory_claim_log_user_time_idx on public.territory_claim_log (user_id, created_at desc);
alter table public.territory_claim_log enable row level security;
revoke all on table public.territory_claim_log from anon, authenticated;
grant select on table public.territory_claim_log to authenticated;
drop policy if exists "territory_claim_log_select_own" on public.territory_claim_log;
create policy "territory_claim_log_select_own" on public.territory_claim_log for select to authenticated using (user_id = (select auth.uid()));

-- 2) Revier-Verluste: Grundlage für die Revier-Wache („2 Reviere verloren“), 30 Tage Aufbewahrung
create table if not exists public.territory_losses (
  id bigint generated always as identity primary key,
  hex_id text not null,
  loser_id uuid not null references public.profiles (id) on delete cascade,
  taker_id uuid references public.profiles (id) on delete set null,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);
create index if not exists territory_losses_loser_idx on public.territory_losses (loser_id, created_at desc);
create index if not exists territory_losses_taker_idx on public.territory_losses (taker_id);
alter table public.territory_losses enable row level security;
revoke all on table public.territory_losses from anon, authenticated;
grant select (id, hex_id, lat, lng, created_at, loser_id) on table public.territory_losses to authenticated;
drop policy if exists "territory_losses_select_own" on public.territory_losses;
create policy "territory_losses_select_own" on public.territory_losses for select to authenticated using (loser_id = (select auth.uid()));

-- 3) claim_territory gehärtet:
--    · Rate-Limit 120 Felder/Stunde, 400/Tag (eine Einheit liefert höchstens 40)
--    · speichert den serverseitig berechneten Hex-Mittelpunkt statt der Client-Position
--    · protokolliert Eroberungen für die Revier-Wache
--    · gibt Besitzer-ID & Namen fremder Felder nur an Freund:innen zurück (vorher: an alle)
create or replace function public.claim_territory(
  p_hex_id text, p_q integer, p_r integer, p_lat double precision, p_lng double precision, p_points numeric, p_sport text default 'run'
) returns public.territories
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid(); v_name text; v_pts numeric := greatest(1, least(coalesce(p_points, 1), 50));
  v_x double precision; v_y double precision; v_qf double precision; v_rf double precision; v_sf double precision;
  v_q integer; v_r integer; v_s integer; v_hex text; v_sport text := left(coalesce(nullif(p_sport, ''), 'run'), 24);
  v_clat double precision; v_clng double precision;
  v_cur public.territories; v_res public.territories;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_lat is null or p_lng is null or p_lat not between -85 and 85 or p_lng not between -180 and 180 then raise exception 'invalid position'; end if;
  if (select count(*) from public.territory_claim_log l where l.user_id = v_uid and l.created_at > now() - interval '1 hour') >= 120
     or (select count(*) from public.territory_claim_log l where l.user_id = v_uid and l.created_at > now() - interval '24 hours') >= 400 then
    raise exception 'claim rate limit';
  end if;
  -- Hex-Zelle serverseitig aus der Position (identisch zu latLngToHex in der App)
  v_x := radians(p_lng) * 6378137; v_y := ln(tan(pi() / 4 + radians(p_lat) / 2)) * 6378137;
  v_qf := (sqrt(3) / 3 * v_x - v_y / 3) / 350; v_rf := (2.0 / 3 * v_y) / 350; v_sf := -v_qf - v_rf;
  v_q := round(v_qf); v_r := round(v_rf); v_s := round(v_sf);
  if abs(v_q - v_qf) > abs(v_r - v_rf) and abs(v_q - v_qf) > abs(v_s - v_sf) then v_q := -v_r - v_s;
  elsif abs(v_r - v_rf) > abs(v_s - v_sf) then v_r := -v_q - v_s; end if;
  v_hex := v_q || ':' || v_r;
  if v_hex <> p_hex_id or v_q <> p_q or v_r <> p_r then raise exception 'hex mismatch'; end if;
  -- Mittelpunkt der Zelle (identisch zu hexCenter in der App): nie die rohe Position speichern
  v_clng := degrees(350 * (sqrt(3) * v_q + sqrt(3) / 2 * v_r) / 6378137);
  v_clat := degrees(2 * atan(exp(350 * 1.5 * v_r / 6378137)) - pi() / 2);
  insert into public.territory_claim_log (user_id, hex_id) values (v_uid, v_hex);
  delete from public.territory_claim_log where user_id = v_uid and created_at < now() - interval '48 hours';
  select coalesce(nullif(name, ''), username, 'Athlet') into v_name from public.profiles where id = v_uid;
  select * into v_cur from public.territories where hex_id = v_hex for update;
  if not found then
    insert into public.territories (hex_id, q, r, lat, lng, owner_id, owner_name, sport, score, takeovers, updated_at)
    values (v_hex, v_q, v_r, v_clat, v_clng, v_uid, left(coalesce(v_name, 'Athlet'), 60), v_sport, v_pts, 0, now())
    on conflict (hex_id) do nothing returning * into v_res;
    if v_res.hex_id is null then select * into v_res from public.territories where hex_id = v_hex; end if;
  elsif v_cur.owner_id = v_uid then
    update public.territories set score = least(v_cur.score + v_pts, 100000), sport = v_sport, owner_name = left(coalesce(v_name, v_cur.owner_name), 60),
      lat = v_clat, lng = v_clng, updated_at = now()
    where hex_id = v_hex returning * into v_res;
  elsif v_pts > v_cur.score or v_cur.updated_at < now() - interval '14 days' or v_cur.owner_id is null then
    update public.territories set owner_id = v_uid, owner_name = left(coalesce(v_name, 'Athlet'), 60), sport = v_sport, score = v_pts,
      takeovers = v_cur.takeovers + 1, lat = v_clat, lng = v_clng, updated_at = now()
    where hex_id = v_hex returning * into v_res;
    if v_cur.owner_id is not null then
      insert into public.territory_losses (hex_id, loser_id, taker_id, lat, lng) values (v_hex, v_cur.owner_id, v_uid, v_clat, v_clng);
      delete from public.territory_losses where loser_id = v_cur.owner_id and created_at < now() - interval '30 days';
    end if;
  else
    v_res := v_cur;
  end if;
  if v_res.owner_id is distinct from v_uid and not coalesce(private.are_friends(v_uid, v_res.owner_id), false) then
    v_res.owner_id := null; v_res.owner_name := '';
  end if;
  return v_res;
end;
$$;
revoke all on function public.claim_territory(text, integer, integer, double precision, double precision, numeric, text) from public, anon;
grant execute on function public.claim_territory(text, integer, integer, double precision, double precision, numeric, text) to authenticated;

-- 4) Profil-Standort serverseitig auf ~1 km runden (die App rundet bereits; schützt auch vor manipulierten Clients)
create or replace function private.profiles_coarse_location() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.lat is not null then new.lat := round(new.lat::numeric, 2)::double precision; end if;
  if new.lng is not null then new.lng := round(new.lng::numeric, 2)::double precision; end if;
  return new;
end;
$$;
drop trigger if exists profiles_coarse_location on public.profiles;
create trigger profiles_coarse_location before insert or update of lat, lng on public.profiles
  for each row execute function private.profiles_coarse_location();

-- 5) Performance-Advisor: Fremdschlüssel ohne Index
create index if not exists reports_reporter_idx on public.reports (reporter_id);

notify pgrst, 'reload schema';

-- ── 15. APEX Sprint 4: Revier-Wache & Duell-Link ──────────────────────────────
-- Nicht-destruktiv und idempotent. Setzt 20261213_01_anticheat_privacy.sql voraus (territory_losses).

-- 1) Revier-Wache: eigene Reviere, bald angreifbare Felder (14-Tage-Verfall) und Verluste der letzten 7 Tage
create or replace function public.territory_watch()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'held', (select count(*) from public.territories t where t.owner_id = auth.uid()),
    'fading', (select count(*) from public.territories t where t.owner_id = auth.uid() and t.updated_at < now() - interval '11 days'),
    'next_fade', (select min(t.updated_at) + interval '14 days' from public.territories t where t.owner_id = auth.uid()),
    'weakest', (select coalesce(jsonb_agg(jsonb_build_object('hex_id', x.hex_id, 'lat', x.lat, 'lng', x.lng, 'score', x.score, 'fades_at', x.updated_at + interval '14 days') order by x.updated_at), '[]'::jsonb)
                from (select t.hex_id, t.lat, t.lng, t.score, t.updated_at from public.territories t where t.owner_id = auth.uid() order by t.updated_at asc limit 3) x),
    'lost_7d', (select count(*) from public.territory_losses l where l.loser_id = auth.uid() and l.created_at > now() - interval '7 days'),
    'last_loss', (select jsonb_build_object('at', l.created_at, 'lat', l.lat, 'lng', l.lng,
                    'by', case when l.taker_id is not null and private.are_friends(auth.uid(), l.taker_id)
                               then (select coalesce(nullif(p.name, ''), p.username, '') from public.profiles p where p.id = l.taker_id) else '' end)
                  from public.territory_losses l where l.loser_id = auth.uid() and l.created_at > now() - interval '7 days'
                  order by l.created_at desc limit 1)
  )
  where auth.uid() is not null;
$$;
revoke all on function public.territory_watch() from public, anon;
grant execute on function public.territory_watch() to authenticated;
create index if not exists territories_owner_time_idx on public.territories (owner_id, updated_at);

-- 2) Duell-Link: Pact-Einladung per Link an Menschen, die (noch) nicht befreundet sind
create table if not exists public.duel_invites (
  code text primary key check (code ~ '^[a-f0-9]{12}$'),
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  target_type text not null default 'sessions' check (target_type in ('sessions', 'km', 'steps')),
  target_value numeric not null check (target_value > 0 and target_value <= 1000000),
  stake text not null check (char_length(stake) between 1 and 80),
  days integer not null default 7 check (days between 1 and 31),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  redeemed_by uuid references public.profiles (id) on delete set null,
  redeemed_at timestamptz,
  pact_id uuid references public.pacts (id) on delete set null
);
create index if not exists duel_invites_inviter_idx on public.duel_invites (inviter_id, created_at desc);
create index if not exists duel_invites_redeemed_by_idx on public.duel_invites (redeemed_by);
create index if not exists duel_invites_pact_idx on public.duel_invites (pact_id);
alter table public.duel_invites enable row level security;
revoke all on table public.duel_invites from anon, authenticated;
grant select, delete on table public.duel_invites to authenticated;
drop policy if exists "duel_invites_select_own" on public.duel_invites;
create policy "duel_invites_select_own" on public.duel_invites for select to authenticated
  using (inviter_id = (select auth.uid()) or redeemed_by = (select auth.uid()));
drop policy if exists "duel_invites_delete_own" on public.duel_invites;
create policy "duel_invites_delete_own" on public.duel_invites for delete to authenticated using (inviter_id = (select auth.uid()));

-- Einladung anlegen (max. 20 pro 24 h), liefert den 12-stelligen Code
create or replace function public.create_duel_invite(p_title text, p_target_type text, p_target_value numeric, p_stake text, p_days integer default 7)
returns text
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_code text;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if (select count(*) from public.duel_invites d where d.inviter_id = v_uid and d.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'invite rate limit';
  end if;
  v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into public.duel_invites (code, inviter_id, title, target_type, target_value, stake, days)
  values (v_code, v_uid, left(btrim(coalesce(p_title, '')), 80), p_target_type, p_target_value, left(btrim(coalesce(p_stake, '')), 80),
          greatest(1, least(coalesce(p_days, 7), 31)));
  return v_code;
end;
$$;
revoke all on function public.create_duel_invite(text, text, numeric, text, integer) from public, anon;
grant execute on function public.create_duel_invite(text, text, numeric, text, integer) to authenticated;

-- Vorschau für die eingeladene Person (Code = Geheimnis mit 48 Bit; gesperrte Paare sehen nichts)
create or replace function public.duel_invite_preview(p_code text)
returns table (title text, target_type text, target_value numeric, stake text, days integer, inviter_name text, expired boolean, used boolean, own boolean)
language sql stable security definer set search_path = ''
as $$
  select d.title, d.target_type, d.target_value, d.stake, d.days,
         coalesce(nullif(p.name, ''), p.username, 'Athlet'),
         d.expires_at < now(), d.redeemed_by is not null, d.inviter_id = auth.uid()
  from public.duel_invites d
  join public.profiles p on p.id = d.inviter_id
  where auth.uid() is not null
    and d.code = lower(btrim(p_code))
    and not private.is_blocked(d.inviter_id, auth.uid());
$$;
revoke all on function public.duel_invite_preview(text) from public, anon;
grant execute on function public.duel_invite_preview(text) to authenticated;

-- Annehmen: macht beide zu Freund:innen und startet den Pact sofort (die Annahme ist die Zustimmung beider Seiten)
create or replace function public.redeem_duel_invite(p_code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_inv public.duel_invites; v_pact uuid;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_inv from public.duel_invites where code = lower(btrim(p_code)) for update;
  if not found or private.is_blocked(v_inv.inviter_id, v_uid) then raise exception 'invite not found'; end if;
  if v_inv.redeemed_by is not null then
    if v_inv.redeemed_by = v_uid then return v_inv.pact_id; end if;
    raise exception 'invite already used';
  end if;
  if v_inv.expires_at < now() then raise exception 'invite expired'; end if;
  if v_inv.inviter_id = v_uid then raise exception 'own invite'; end if;
  update public.friendships set status = 'accepted'
   where least(requester_id, addressee_id) = least(v_inv.inviter_id, v_uid)
     and greatest(requester_id, addressee_id) = greatest(v_inv.inviter_id, v_uid);
  if not found then
    insert into public.friendships (requester_id, addressee_id, status) values (v_inv.inviter_id, v_uid, 'accepted');
  end if;
  insert into public.pacts (creator_id, opponent_id, title, target_type, target_value, stake, status, starts_at, ends_at)
  values (v_inv.inviter_id, v_uid, v_inv.title, v_inv.target_type, v_inv.target_value, v_inv.stake, 'active', now(), now() + make_interval(days => v_inv.days))
  returning id into v_pact;
  update public.duel_invites set redeemed_by = v_uid, redeemed_at = now(), pact_id = v_pact where code = v_inv.code;
  return v_pact;
end;
$$;
revoke all on function public.redeem_duel_invite(text) from public, anon;
grant execute on function public.redeem_duel_invite(text) to authenticated;

notify pgrst, 'reload schema';

-- ═══════════════════════════════════════════════════════════════════════════
-- Pact-Tipp: öffentliche Tipps & Kommentare zu laufenden Pacts
-- Öffentlich wird ein Pact NUR, wenn der Ersteller es beim Anlegen wählt
-- (is_public) und die Gegenseite ihn annimmt (Einwilligung beim Gegenzeichnen).
-- Sichtbar sind Vorname, Profilfoto, Ziel, Einsatz und Fortschritts-Summen.
-- Idempotent: mehrfach ausführbar.
-- ═══════════════════════════════════════════════════════════════════════════

-- 1) Pacts: Sichtbarkeit (nur beim Anlegen setzbar – update ist weiterhin nur für status gegrantet)
alter table public.pacts add column if not exists is_public boolean not null default false;
create index if not exists pacts_public_idx on public.pacts (ends_at) where is_public and status = 'active';

-- 2) Hilfsfunktionen (security definer, da die Pacts-RLS nur Beteiligte sehen lässt)
create or replace function private.pact_public(pid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.pacts p where p.id = pid and p.is_public and p.status in ('active', 'completed'));
$$;
create or replace function private.pact_open_for(pid uuid, sid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pacts p
    where p.id = pid and p.is_public and p.status = 'active' and p.ends_at > now() and sid in (p.creator_id, p.opponent_id)
  );
$$;
revoke all on function private.pact_public(uuid) from public, anon;
revoke all on function private.pact_open_for(uuid, uuid) from public, anon;
grant execute on function private.pact_public(uuid) to authenticated;
grant execute on function private.pact_open_for(uuid, uuid) to authenticated;

-- 3) Öffentlicher Feed: eine Zeile pro Pact-Seite (Vorname, Foto, Fortschritt) – Blockierungen beidseitig ausgeblendet
create or replace function public.public_pacts()
returns table (
  pact_id uuid, title text, target_type text, target_value numeric, stake text, starts_at timestamptz, ends_at timestamptz,
  subject_id uuid, subject_name text, subject_photo text, sessions integer, km numeric, steps bigint
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.title, p.target_type, p.target_value, p.stake, p.starts_at, p.ends_at,
         u.id, coalesce(nullif(split_part(btrim(pr.name), ' ', 1), ''), 'Athlet:in')::text, pr.photos[1],
         count(a.*)::int, coalesce(round(sum(a.km)::numeric, 2), 0), coalesce(sum(a.steps), 0)::bigint
  from public.pacts p
  cross join lateral (values (p.creator_id), (p.opponent_id)) as u(id)
  join public.profiles pr on pr.id = u.id
  left join public.activities a on a.user_id = u.id and a.start_at >= p.starts_at and a.start_at < least(p.ends_at, now())
  where (select auth.uid()) is not null
    and p.is_public and p.status = 'active' and p.ends_at > now()
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = (select auth.uid()))
    )
  group by p.id, u.id, pr.name, pr.photos
  order by p.ends_at asc
  limit 40;
$$;
revoke all on function public.public_pacts() from public, anon;
grant execute on function public.public_pacts() to authenticated;

-- 4) Tipps: ein Tipp pro Person und Pact-Seite, änderbar solange der Pact läuft; nie auf sich selbst
create table if not exists public.pact_tips (
  pact_id    uuid not null references public.pacts (id) on delete cascade,
  subject_id uuid not null references auth.users (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vote       text not null check (vote in ('pass', 'fail')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (pact_id, subject_id, user_id),
  check (user_id <> subject_id)
);
create index if not exists pact_tips_user_idx on public.pact_tips (user_id);
alter table public.pact_tips enable row level security;

create or replace function private.pact_tips_stamp()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.user_id := auth.uid();
  new.updated_at := now();
  if tg_op = 'INSERT' then new.created_at := now(); else new.created_at := old.created_at; end if;
  return new;
end;
$$;
drop trigger if exists pact_tips_stamp on public.pact_tips;
create trigger pact_tips_stamp before insert or update on public.pact_tips for each row execute function private.pact_tips_stamp();

drop policy if exists "pact_tips_select" on public.pact_tips;
create policy "pact_tips_select" on public.pact_tips for select to authenticated
  using (private.pact_public(pact_id));
drop policy if exists "pact_tips_insert" on public.pact_tips;
create policy "pact_tips_insert" on public.pact_tips for insert to authenticated
  with check ((select auth.uid()) = user_id and user_id <> subject_id and private.pact_open_for(pact_id, subject_id));
drop policy if exists "pact_tips_update" on public.pact_tips;
create policy "pact_tips_update" on public.pact_tips for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and user_id <> subject_id and private.pact_open_for(pact_id, subject_id));
grant select, insert, update on table public.pact_tips to authenticated;

-- 5) Kommentare: öffentlicher Thread pro Pact-Seite; Name kommt serverseitig aus dem Profil (kein Fälschen)
create table if not exists public.pact_comments (
  id          uuid primary key default gen_random_uuid(),
  pact_id     uuid not null references public.pacts (id) on delete cascade,
  subject_id  uuid not null references auth.users (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text not null default '' check (char_length(author_name) <= 60),
  body        text not null check (char_length(btrim(body)) between 1 and 280),
  created_at  timestamptz not null default now()
);
create index if not exists pact_comments_thread_idx on public.pact_comments (pact_id, subject_id, created_at desc);
create index if not exists pact_comments_user_idx on public.pact_comments (user_id, created_at desc);
alter table public.pact_comments enable row level security;

create or replace function private.pact_comments_stamp()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  new.user_id := auth.uid();
  new.created_at := now();
  new.body := btrim(new.body);
  select coalesce(nullif(split_part(btrim(pr.name), ' ', 1), ''), 'Athlet:in') into new.author_name from public.profiles pr where pr.id = new.user_id;
  new.author_name := coalesce(new.author_name, 'Athlet:in');
  select count(*) into n from public.pact_comments c where c.user_id = new.user_id and c.created_at > now() - interval '10 minutes';
  if n >= 20 then raise exception 'rate limit'; end if;
  return new;
end;
$$;
drop trigger if exists pact_comments_stamp on public.pact_comments;
create trigger pact_comments_stamp before insert on public.pact_comments for each row execute function private.pact_comments_stamp();

drop policy if exists "pact_comments_select" on public.pact_comments;
create policy "pact_comments_select" on public.pact_comments for select to authenticated
  using (private.pact_public(pact_id));
drop policy if exists "pact_comments_insert" on public.pact_comments;
create policy "pact_comments_insert" on public.pact_comments for insert to authenticated
  with check ((select auth.uid()) = user_id and private.pact_open_for(pact_id, subject_id));
-- Löschen: eigene Kommentare – und die betroffene Person darf ihren eigenen Thread moderieren
drop policy if exists "pact_comments_delete" on public.pact_comments;
create policy "pact_comments_delete" on public.pact_comments for delete to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) = subject_id);
grant select, insert, delete on table public.pact_comments to authenticated;

-- ════════════════════════════════════════════════════════════════════════════
--  20261214_02 · Security-Hardening: Profil-Kennzahlen nur noch serverseitig
--  · profiles: Client darf nur noch Profilfelder schreiben – week_km, month_*,
--    highest_tier und last_workout_at rechnet ausschließlich der Server
--  · Trigger auf activities: Wochen-km, Monats-Stats, Athleten-Index-Rang und
--    letztes Training aus echten (nicht manuellen) Aktivitäten
--  · Pacts (pact_progress, public_pacts): manuelle Einträge zählen nicht
--  Idempotent – kann gefahrlos erneut ausgeführt werden.
-- ════════════════════════════════════════════════════════════════════════════

-- 1) Neue Spalte: Ende des letzten echten Trainings (Sweat-Rank / Live-Energie)
alter table public.profiles add column if not exists last_workout_at timestamptz;

-- 2) Spalten-Grants: nur sichere Profilfelder sind vom Client schreibbar
revoke insert, update on table public.profiles from authenticated;
grant insert (id, username, name, age, city, lat, lng, photos, sports, pace, goal, prompts, mode, watch, is_human_verified, onboarded)
  on table public.profiles to authenticated;
grant update (id, username, name, age, city, lat, lng, photos, sports, pace, goal, prompts, mode, watch, is_human_verified, onboarded)
  on table public.profiles to authenticated;  -- id nur fürs Upsert; RLS „profiles_update_own“ verhindert jede Änderung

-- 3) Neuberechnung aller Kennzahlen einer Person (nur nicht-manuelle Aktivitäten)
create or replace function private.recalc_profile_stats(uid uuid, reset_tier boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  tiers constant text[] := array['bronze', 'silber', 'gold', 'platin', 'titan', 'obsidian', 'apex'];
  now_ts timestamptz := now();
  m0 timestamptz := date_trunc('month', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
  v_week numeric; v_last timestamptz; v_mkm numeric; v_msteps bigint; v_mpace numeric; v_mkmh numeric;
  km30 numeric; hrs30 numeric; vol int; weeks12 int; days30 int; cons int;
  max_km numeric; dist_pts numeric; best_pace numeric; pace_pts numeric; bw numeric; best_rel numeric; str_pts numeric; perf int;
  hard30 int; sports30 int; inten int; raw int; min_p int; computed text; cur text;
begin
  if uid is null then return; end if;

  -- Woche, letztes Training, Monat
  select coalesce(sum(greatest(a.km, 0)), 0) into v_week from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at >= now_ts - interval '7 days' and a.start_at <= now_ts + interval '1 minute';
  select max(a.start_at + make_interval(mins => greatest(coalesce(a.minutes, 0), 0))) into v_last from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at <= now_ts + interval '1 minute';
  select coalesce(sum(greatest(a.km, 0)), 0), coalesce(sum(greatest(coalesce(a.steps, 0), 0)), 0),
         min(case when a.sport in ('run', 'trail') and a.km >= 1 and a.minutes > 0 and (a.minutes * 60.0 / a.km) between 150 and 1200 then a.minutes * 60.0 / a.km end),
         max(case when a.sport in ('run', 'trail', 'walk', 'hike') then least(40, greatest(coalesce(a.max_kmh, 0),
             case when a.sport in ('run', 'trail') and a.km > 0.3 and a.minutes > 0 then a.km / a.minutes * 60 else 0 end)) end)
    into v_mkm, v_msteps, v_mpace, v_mkmh
    from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at >= m0 and a.start_at <= now_ts + interval '1 minute';

  -- Athleten-Index (Server-Fassung der 4 Säulen, nur verifizierte Aktivitäten)
  select coalesce(sum(greatest(a.km, 0)), 0), coalesce(sum(greatest(coalesce(a.minutes, 0), 0)) / 60.0, 0),
         count(*) filter (where coalesce(a.rpe_effort, 0) >= 7.5 or a.km >= 15 or a.minutes >= 75),
         count(distinct a.sport), count(distinct (a.start_at at time zone 'UTC')::date)
    into km30, hrs30, hard30, sports30, days30
    from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at > now_ts - interval '30 days' and a.start_at <= now_ts + interval '1 minute';
  select count(distinct date_trunc('week', a.start_at at time zone 'UTC')), coalesce(max(greatest(a.km, 0)), 0),
         min(case when a.sport in ('run', 'trail') and a.km >= 5 and a.minutes > 0 and (a.minutes * 60.0 / a.km) between 180 and 540 then a.minutes * 60.0 / a.km end)
    into weeks12, max_km, best_pace
    from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at > now_ts - interval '90 days' and a.start_at <= now_ts + interval '1 minute';
  select case when b.weight_kg > 30 then b.weight_kg else 75 end into bw from public.profile_body b where b.user_id = uid;
  bw := coalesce(bw, 75);
  select coalesce(max((case when least(greatest(coalesce(a.pr_reps, 1), 1), 30) = 1 then a.pr_weight
                            else a.pr_weight * (1 + least(greatest(coalesce(a.pr_reps, 1), 1), 30) / 30.0) end) / bw), 0)
    into best_rel
    from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.pr_weight > 0 and a.start_at > now_ts - interval '90 days';

  vol := round(least(100, 100 * power(least(1, (km30 + hrs30 * 7.5) / 520.0), 0.72)));
  cons := round(least(100, 60 * least(1, weeks12 / 12.0) + 40 * least(1, days30 / 25.0)));
  dist_pts := case when max_km >= 50 then 100 when max_km >= 42 then 88 when max_km >= 21 then 62 when max_km >= 10 then 36
                   when max_km > 0 then least(32, max_km * 3.2) else 0 end;
  pace_pts := case when best_pace is null then 0 else greatest(0, least(100, (450 - best_pace) / (450 - 215) * 100)) end;
  str_pts := case when best_rel > 0 then least(100, greatest(0, (best_rel - 0.5) / 1.5 * 100)) else 0 end;
  perf := round(greatest(dist_pts, pace_pts, str_pts));
  inten := round(least(100, 76 * least(1, hard30 / 14.0) + 24 * least(1, sports30 / 3.0)));
  raw := round((vol + cons + perf + inten) / 4.0);
  min_p := least(vol, cons, perf, inten);
  if raw >= 88 and weeks12 < 8 then raw := 87;
  elsif raw >= 96 and (min_p < 92 or weeks12 < 10) then raw := 95; end if;
  computed := case when raw >= 96 then 'apex' when raw >= 88 then 'obsidian' when raw >= 75 then 'titan' when raw >= 60 then 'platin'
                   when raw >= 40 then 'gold' when raw >= 20 then 'silber' else 'bronze' end;

  select p.highest_tier into cur from public.profiles p where p.id = uid;
  if not reset_tier and cur is not null and array_position(tiers, cur) > array_position(tiers, computed) then computed := cur; end if;

  update public.profiles p set
    week_km = least(round(v_week, 1), 2000), last_workout_at = v_last, highest_tier = computed,
    month_key = to_char(now_ts at time zone 'Europe/Berlin', 'YYYY-MM'), month_km = least(round(v_mkm, 1), 20000),
    month_steps = least(v_msteps, 50000000), month_best_pace = case when v_mpace is null then null else round(v_mpace) end,
    month_max_kmh = least(round(coalesce(v_mkmh, 0), 1), 120)
  where p.id = uid;
end;
$$;
revoke all on function private.recalc_profile_stats(uuid, boolean) from public, anon, authenticated;

-- 4) Trigger: jede Änderung an activities rechnet das Profil neu
create or replace function private.activities_recalc()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform private.recalc_profile_stats(old.user_id); end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.user_id is distinct from old.user_id) then perform private.recalc_profile_stats(new.user_id); end if;
  return null;
end;
$$;
drop trigger if exists activities_recalc on public.activities;
create trigger activities_recalc after insert or update or delete on public.activities
  for each row execute function private.activities_recalc();

-- 5) Wochenfenster altert ohne neue Aktivität: der Client darf die EIGENEN Werte neu rechnen lassen
create or replace function public.refresh_my_stats()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then return; end if;
  perform private.recalc_profile_stats((select auth.uid()));
end;
$$;
revoke all on function public.refresh_my_stats() from public, anon;
grant execute on function public.refresh_my_stats() to authenticated;

-- 6) Pacts: nur echte Aktivitäten zählen
create or replace function public.pact_progress(pid uuid)
returns table (user_id uuid, sessions integer, km numeric, steps bigint)
language sql stable security definer set search_path = ''
as $$
  select u.id, count(a.*)::int, coalesce(round(sum(a.km)::numeric, 2), 0), coalesce(sum(a.steps), 0)::bigint
  from public.pacts p
  cross join lateral (values (p.creator_id), (p.opponent_id)) as u(id)
  left join public.activities a on a.user_id = u.id and a.source <> 'manual' and a.start_at >= p.starts_at and a.start_at < p.ends_at
  where p.id = pid and p.status in ('active', 'completed')
    and (select auth.uid()) in (p.creator_id, p.opponent_id)
  group by u.id;
$$;
revoke all on function public.pact_progress(uuid) from public, anon;
grant execute on function public.pact_progress(uuid) to authenticated;

create or replace function public.public_pacts()
returns table (
  pact_id uuid, title text, target_type text, target_value numeric, stake text, starts_at timestamptz, ends_at timestamptz,
  subject_id uuid, subject_name text, subject_photo text, sessions integer, km numeric, steps bigint
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.title, p.target_type, p.target_value, p.stake, p.starts_at, p.ends_at,
         u.id, coalesce(nullif(split_part(btrim(pr.name), ' ', 1), ''), 'Athlet:in')::text, pr.photos[1],
         count(a.*)::int, coalesce(round(sum(a.km)::numeric, 2), 0), coalesce(sum(a.steps), 0)::bigint
  from public.pacts p
  cross join lateral (values (p.creator_id), (p.opponent_id)) as u(id)
  join public.profiles pr on pr.id = u.id
  left join public.activities a on a.user_id = u.id and a.source <> 'manual' and a.start_at >= p.starts_at and a.start_at < least(p.ends_at, now())
  where (select auth.uid()) is not null
    and p.is_public and p.status = 'active' and p.ends_at > now()
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = (select auth.uid()))
    )
  group by p.id, u.id, pr.name, pr.photos
  order by p.ends_at asc
  limit 40;
$$;
revoke all on function public.public_pacts() from public, anon;
grant execute on function public.public_pacts() to authenticated;

-- 7) Puls auf bestehendes Like: eigene Like-Notiz einmalig nachtragen (nur wenn noch keine Notiz da ist)
create or replace function public.upgrade_like_note(peer uuid, note text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare n int;
begin
  if (select auth.uid()) is null or peer is null or note is null or length(btrim(note)) = 0 then return false; end if;
  update public.likes l set note = left(btrim(note), 500)
   where l.liker_id = (select auth.uid()) and l.liked_id = peer and (l.note is null or l.note not like '⚡ Puls%');
  get diagnostics n = row_count;
  return n > 0;
end;
$$;
revoke all on function public.upgrade_like_note(uuid, text) from public, anon;
grant execute on function public.upgrade_like_note(uuid, text) to authenticated;

-- 8) Einmaliger Backfill: alle Profile aus echten Aktivitäten neu rechnen (Rang wird zurückgesetzt)
do $$
declare r record;
begin
  for r in select id from public.profiles loop
    perform private.recalc_profile_stats(r.id, true);
  end loop;
end;
$$;


-- 20261214_03 · Pre-Beta-Lockdown
-- „Echter Mensch“-Status ist nicht mehr per Profil-Upsert schreibbar.
-- Der Client setzt ihn nur noch über die RPC confirm_human_selfie(): einmalig, nur fürs eigene Konto,
-- nie zurück auf false, mit Zeitstempel. Hinweis: Die Selfie-Prüfung selbst läuft weiterhin auf dem Gerät
-- (Selfie verlässt das Gerät nicht) – der Server erzwingt Einweg-Setzen + Audit-Zeitstempel, keine Liveness.

alter table public.profiles add column if not exists human_verified_at timestamptz;

-- 1) Direkte Schreibrechte auf die Spalte entziehen (Spalten-Grants aus 20261214_02)
revoke insert (is_human_verified), update (is_human_verified) on table public.profiles from authenticated;
revoke insert, update on table public.profiles from anon;

-- 2) Einweg-RPC für die Selfie-Verifizierung
create or replace function public.confirm_human_selfie()
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  update public.profiles
     set is_human_verified = true, human_verified_at = coalesce(human_verified_at, now())
   where id = me and coalesce(cardinality(photos), 0) > 0;
  return found;
end $$;
revoke all on function public.confirm_human_selfie() from public, anon;
grant execute on function public.confirm_human_selfie() to authenticated;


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
