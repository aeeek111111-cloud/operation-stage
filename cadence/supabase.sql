-- ═══════════════════════════════════════════════════════════════════════════
--  CADENCE · Supabase-Schema
--  Profile, Freundschaften, Likes/Matches, Chat, Sessions, Blockieren, Melden,
--  Account-Löschung, Avatar-Speicher und Realtime.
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

notify pgrst, 'reload schema';
