-- AVRAN · Neue Freunde finden durch Wischen, ohne Date. Einmal komplett im Supabase SQL-Editor ausführen.
-- Alles in einer Transaktion: Schlägt etwas fehl, ändert sich nichts. Mehrfaches Ausführen schadet nicht. Voraussetzung: home_stage.sql
begin;
do $$
begin
  if to_regclass('public.takt_prefs') is null or to_regclass('public.week_pacts') is null or to_regprocedure('public.pact_units(uuid)') is null then
    raise exception 'Bitte zuerst home_stage.sql ausführen. Es wurde nichts geändert.';
  end if;
end $$;

-- F1) Wer mitmacht und wen er sehen möchte. Das Geschlecht steht nur einmal, in takt_prefs, und ist 90 Tage fest.
create table if not exists public.friend_pool (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  seeks      text[] not null check (cardinality(seeks) between 1 and 3 and seeks <@ array['w', 'm', 'd']),
  created_at timestamptz not null default now()
);
create table if not exists public.friend_swipes (
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  yes        boolean not null,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
create index if not exists friend_swipes_to_idx on public.friend_swipes (to_user) where yes;
create index if not exists friend_swipes_when_idx on public.friend_swipes (from_user, created_at desc);
alter table public.friend_pool enable row level security;
alter table public.friend_swipes enable row level security;
revoke all on table public.friend_pool, public.friend_swipes from public, anon, authenticated;   -- nur über die Funktionen unten: Niemand kann sehen, wer wen gewählt hat

-- F2) Regeln: ab 18, eigene Angabe gemacht, beide wollen einander sehen, niemand blockiert
create or replace function private.friend_in(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.friend_pool f join public.profiles p on p.id = f.user_id join public.takt_prefs t on t.user_id = f.user_id where f.user_id = uid and p.age >= 18 and t.gender is not null) $$;

create or replace function private.friend_fits(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select a <> b and private.friend_in(a) and private.friend_in(b) and not private.is_blocked(a, b)
     and exists (select 1 from public.friend_pool x, public.friend_pool y, public.takt_prefs g, public.takt_prefs h
                  where x.user_id = a and y.user_id = b and g.user_id = a and h.user_id = b and h.gender = any (x.seeks) and g.gender = any (y.seeks))
$$;

-- Was andere sehen. Kein Wort über Date, keine Trainingszeiten, kein Ort, nur eine grobe Entfernung.
create or replace function private.friend_card(uid uuid, me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', p.id, 'name', private.first_name(uid), 'age', p.age, 'city', p.city, 'photos', to_jsonb(p.photos), 'sports', to_jsonb(p.sports),
    'prompts', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(p.prompts) = 'array' then p.prompts else '[]'::jsonb end) x
                 where char_length(coalesce(x ->> 'a', '')) > 1 and coalesce(x ->> 'q', '') not like 'Mein perfektes Date%' and coalesce(x ->> 'q', '') not like 'Du hast mich sofort überzeugt%'),
    'minutes', private.proven_minutes(uid), 'min7', w.minutes, 'units7', w.units, 'word', private.word_of(uid), 'buergen', private.vouch_n(uid),
    'nah', case when m.lat is null or p.lat is null then null else (case when k.km <= 10 then 10 when k.km <= 25 then 25 when k.km <= 60 then 60 else 100 end) end)
    from public.profiles p, (select x.lat, x.lng from public.profiles x where x.id = me) m, private.span(uid, now() - interval '7 days', now()) w,
         lateral (select 111.2 * sqrt(power(p.lat - m.lat, 2) + power((p.lng - m.lng) * cos(radians(m.lat)), 2)) as km) k
   where p.id = uid
$$;
revoke all on function private.friend_in(uuid), private.friend_fits(uuid, uuid), private.friend_card(uuid, uuid) from public, anon, authenticated;

-- F3) Mein Stand und die nächsten Menschen. Wer schon befreundet oder angefragt ist, kommt nicht vor.
create or replace function public.friend_deck(p_km integer default 60)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); drin boolean; lt double precision; lg double precision; sp text[]; g text; s text[];
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  drin := private.friend_in(me);
  select p.lat, p.lng, p.sports into lt, lg, sp from public.profiles p where p.id = me; select t.gender into g from public.takt_prefs t where t.user_id = me; select f.seeks into s from public.friend_pool f where f.user_id = me;
  return jsonb_build_object('drin', drin, 'gender', g, 'seeks', coalesce(to_jsonb(s), '[]'::jsonb), 'alter', coalesce((select p.age >= 18 from public.profiles p where p.id = me), false),
    'leute', case when not drin then '[]'::jsonb else coalesce((select jsonb_agg(private.friend_card(q.user_id, me) order by q.r, q.user_id) from (
      select c.user_id, case when c.km is null then 2 else least(c.km, 200) / 40.0 end - 0.6 * least(c.gleich, 3) as r
        from (select f.user_id, k.km, (select count(*) from unnest(p.sports) x where x = any (sp)) as gleich
                from public.friend_pool f join public.profiles p on p.id = f.user_id join public.takt_prefs t on t.user_id = f.user_id,
                     lateral (select 111.2 * sqrt(power(p.lat - lt, 2) + power((p.lng - lg) * cos(radians(lt)), 2)) as km) k
               where f.user_id <> me and t.gender = any (s) and g = any (f.seeks) and (k.km is null or k.km <= least(greatest(coalesce(p_km, 60), 5), 500))
                 and not exists (select 1 from public.friend_swipes w where w.from_user = me and w.to_user = f.user_id and (w.yes or w.created_at > now() - interval '60 days'))
                 and not exists (select 1 from public.friendships z where least(z.requester_id, z.addressee_id) = least(me, f.user_id) and greatest(z.requester_id, z.addressee_id) = greatest(me, f.user_id))
               order by k.km limit 300) c
       where private.friend_fits(me, c.user_id) order by r, c.user_id limit 30) q), '[]'::jsonb) end);
end $$;

create or replace function public.friend_join(p_seeks text[], p_gender text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); g text; s text[];
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = me and p.age >= 18) then raise exception 'adults only' using errcode = 'P0001'; end if;
  select array_agg(distinct x) into s from unnest(coalesce(p_seeks, '{}')) x where x in ('w', 'm', 'd'); if s is null then raise exception 'bad input' using errcode = 'P0001'; end if;
  select t.gender into g from public.takt_prefs t where t.user_id = me;
  if g is null then if p_gender is null or p_gender not in ('w', 'm', 'd') then raise exception 'bad input' using errcode = 'P0001'; end if; perform public.set_takt_prefs(jsonb_build_object('gender', p_gender)); end if;
  insert into public.friend_pool (user_id, seeks) values (me, s) on conflict (user_id) do update set seeks = excluded.seeks;
end $$;

-- Raus heißt raus: Auch deine offenen Ja verschwinden. Freundschaften bleiben.
create or replace function public.friend_leave()
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from public.friend_swipes where from_user = me and yes; delete from public.friend_pool where user_id = me;
end $$;

-- F4) Wischen. Ein einseitiges Ja erfährt niemand. Wollen beide, seid ihr sofort befreundet.
create or replace function public.friend_swipe(p_to uuid, p_yes boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); beide boolean;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_to is null or p_yes is null or not private.friend_fits(me, p_to) then raise exception 'not possible' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('cadence.friend' || least(me, p_to)::text || greatest(me, p_to)::text, 0));
  if p_yes and (select count(*) from public.friend_swipes w where w.from_user = me and w.yes and w.created_at > now() - interval '24 hours') >= 40 then raise exception 'too many' using errcode = 'P0001'; end if;
  insert into public.friend_swipes (from_user, to_user, yes) values (me, p_to, p_yes) on conflict (from_user, to_user) do update set yes = excluded.yes, created_at = now();
  beide := p_yes and exists (select 1 from public.friend_swipes w where w.from_user = p_to and w.to_user = me and w.yes);
  if beide then
    update public.friendships set status = 'accepted' where least(requester_id, addressee_id) = least(me, p_to) and greatest(requester_id, addressee_id) = greatest(me, p_to);
    if not found then insert into public.friendships (requester_id, addressee_id, status) values (p_to, me, 'accepted'); end if;
    delete from public.friend_swipes where (from_user = me and to_user = p_to) or (from_user = p_to and to_user = me);
  end if;
  return jsonb_build_object('beide', beide);
end $$;

-- Letzten Wisch zurücknehmen, solange daraus noch nichts geworden ist
create or replace function public.friend_undo(p_to uuid)
returns void
language sql security definer set search_path = ''
as $$ delete from public.friend_swipes where from_user = (select auth.uid()) and to_user = p_to and created_at > now() - interval '10 minutes' $$;

revoke all on function public.friend_deck(integer), public.friend_join(text[], text), public.friend_leave(), public.friend_swipe(uuid, boolean), public.friend_undo(uuid) from public, anon;
grant execute on function public.friend_deck(integer), public.friend_join(text[], text), public.friend_leave(), public.friend_swipe(uuid, boolean), public.friend_undo(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
