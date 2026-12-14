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
