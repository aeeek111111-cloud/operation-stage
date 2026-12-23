-- Orcaloo · Schloss auch für Freunde, Angaben nur einmal, Regel gegen Daten bei Freunde
-- 1. Ein echtes Workout öffnet Freunde und Date. Beim Wischen sieht man nur Leute, die auch trainiert haben. Suche, QR und Einladungen bleiben offen.
-- 2. Geschlecht und „Ich möchte sehen“ gibt man genau einmal an. Wer schon gewählt hat, wählt beim nächsten Speichern ein letztes Mal.
-- 3. Meldegrund „Will hier nur daten“. Melden das drei Leute, die wirklich Kontakt hatten, ist die Person bei Freunde raus. Alles andere bleibt.
-- 4. Date: freiwillig „Was suchst du?“.
-- Mehrfach ausführbar. Löscht nichts.
begin;
alter table public.takt_prefs add column if not exists friend_seeks text[], add column if not exists date_seeks text[];
alter table public.dating_profiles add column if not exists sucht text;
alter table public.dating_profiles drop constraint if exists dating_profiles_sucht_check;
alter table public.dating_profiles add constraint dating_profiles_sucht_check check (sucht is null or sucht in ('fest', 'locker', 'offen'));
grant select (sucht), insert (sucht), update (sucht) on table public.dating_profiles to authenticated;
alter table public.reports drop constraint if exists reports_reason_check;
alter table public.reports add constraint reports_reason_check check (reason in ('fake', 'spam', 'abuse', 'dating'));
create table if not exists private.friend_bans (user_id uuid primary key references public.profiles(id) on delete cascade, at timestamptz not null default now());
alter table private.friend_bans enable row level security;
revoke all on table private.friend_bans from public, anon, authenticated;

-- Ein Tag zählt, wenn das Workout echt war. Was vor dieser Regel lag, bleibt gültig.
create or replace function private.proven_days(uid uuid)
returns integer language sql stable security definer set search_path = ''
as $tage$ select count(distinct (h.started_at at time zone 'Europe/Berlin')::date)::int from public.hours h where h.user_id = uid and h.minutes >= 5 and (h.started_at < '2026-12-24 00:00+01' or private.echt(h)) $tage$;

create or replace function private.report_dating()
returns trigger language plpgsql security definer set search_path = ''
as $meld$
begin
  if (select count(distinct r.reporter_id) from public.reports r where r.reported_id = new.reported_id and r.reason = 'dating'
        and (exists (select 1 from public.messages m where (m.sender_id = r.reporter_id and m.receiver_id = r.reported_id) or (m.sender_id = r.reported_id and m.receiver_id = r.reporter_id))
          or exists (select 1 from public.friendships f where least(f.requester_id, f.addressee_id) = least(r.reporter_id, r.reported_id) and greatest(f.requester_id, f.addressee_id) = greatest(r.reporter_id, r.reported_id)))) >= 3 then
    insert into private.friend_bans (user_id) values (new.reported_id) on conflict do nothing;
  end if;
  return null;
end $meld$;
drop trigger if exists reports_dating on public.reports;
create trigger reports_dating after insert on public.reports for each row when (new.reason = 'dating') execute function private.report_dating();

create or replace function private.date_seeks_once()
returns trigger language plpgsql security definer set search_path = ''
as $einmal$
declare alt text[] := (select t.date_seeks from public.takt_prefs t where t.user_id = new.user_id);
begin
  if alt is not null then new.seeks := alt; return new; end if;
  if cardinality(new.seeks) > 0 then
    insert into public.takt_prefs (user_id, date_seeks) values (new.user_id, new.seeks) on conflict (user_id) do update set date_seeks = excluded.date_seeks;
  end if;
  return new;
end $einmal$;
drop trigger if exists dating_seeks_once on public.dating_profiles;
create trigger dating_seeks_once before insert or update of seeks on public.dating_profiles for each row execute function private.date_seeks_once();

create or replace function public.friend_join(p_seeks text[], p_gender text default null)
returns void language plpgsql security definer set search_path = ''
as $rein$
declare me uuid := auth.uid(); g text := (select t.gender from public.takt_prefs t where t.user_id = auth.uid());
  s text[] := coalesce((select t.friend_seeks from public.takt_prefs t where t.user_id = auth.uid()), (select array_agg(distinct x) from unnest(coalesce(p_seeks, '{}')) x where x in ('w', 'm', 'd')));
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = me and p.age >= 18) then raise exception 'adults only' using errcode = 'P0001'; end if;
  if private.proven_days(me) < 1 then raise exception 'train first' using errcode = 'P0001'; end if;
  if exists (select 1 from private.friend_bans b where b.user_id = me) then raise exception 'not possible' using errcode = 'P0001'; end if;
  if s is null or (g is null and (p_gender is null or p_gender not in ('w', 'm', 'd'))) then raise exception 'bad input' using errcode = 'P0001'; end if;
  if g is null then perform public.set_takt_prefs(jsonb_build_object('gender', p_gender)); end if;
  update public.takt_prefs set friend_seeks = s where user_id = me;
  insert into public.friend_pool (user_id, seeks) values (me, s) on conflict (user_id) do update set seeks = excluded.seeks;
end $rein$;

create or replace function private.friend_in(uid uuid)
returns boolean language sql stable security definer set search_path = ''
as $drin$ select exists (select 1 from public.friend_pool f join public.profiles p on p.id = f.user_id join public.takt_prefs t on t.user_id = f.user_id where f.user_id = uid and p.age >= 18 and t.gender is not null)
  and not exists (select 1 from private.friend_bans b where b.user_id = uid) $drin$;

create or replace function private.friend_fits(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = ''
as $passt$
  select a <> b and private.friend_in(a) and private.friend_in(b) and not private.is_blocked(a, b) and private.proven_days(a) >= 1 and private.proven_days(b) >= 1
     and exists (select 1 from public.friend_pool x, public.friend_pool y, public.takt_prefs g, public.takt_prefs h
                  where x.user_id = a and y.user_id = b and g.user_id = a and h.user_id = b and h.gender = any (x.seeks) and g.gender = any (y.seeks))
$passt$;

do $umbau$
declare d text; n text;
begin
  d := pg_get_functiondef('public.friend_deck(integer)'::regprocedure);
  if position('gesperrt' in d) = 0 then
    n := replace(d, $a$'likes', case when drin$a$, $a$'offen', private.proven_days(me) >= 1, 'gesperrt', exists (select 1 from private.friend_bans b where b.user_id = me), 'fest', (select t.friend_seeks is not null from public.takt_prefs t where t.user_id = me), 'likes', case when drin$a$);
    n := replace(n, $a$coalesce(to_jsonb(s), '[]'::jsonb)$a$, $a$coalesce((select to_jsonb(t.friend_seeks) from public.takt_prefs t where t.user_id = me), to_jsonb(s), '[]'::jsonb)$a$);
    if position('gesperrt' in n) = 0 then raise exception 'friend_deck passt nicht'; end if; execute n;
  end if;
  d := pg_get_functiondef('public.set_takt_prefs(jsonb)'::regprocedure);
  n := replace(replace(d, $a$if r.gender_at is not null and r.gender_at > now() - interval '90 days' then$a$, 'if r.gender is not null then'), $a$'gender_fest', r.gender_at is not null and r.gender_at > now() - interval '90 days'$a$, $a$'gender_fest', r.gender is not null$a$);
  if n <> d then execute n; end if;
  d := pg_get_functiondef('private.date_card(uuid,uuid)'::regprocedure);
  if position('sucht' in d) = 0 then n := replace(d, $a$'buergen', private.vouch_n(uid),$a$, $a$'buergen', private.vouch_n(uid), 'sucht', d.sucht,$a$); if n = d then raise exception 'date_card passt nicht'; end if; execute n; end if;
  d := pg_get_functiondef('public.my_dates()'::regprocedure);
  if position('sucht' in d) = 0 then n := replace(d, $a$'hidden', d.hidden,$a$, $a$'hidden', d.hidden, 'sucht', d.sucht, 'fest', (select t.date_seeks is not null from public.takt_prefs t where t.user_id = me),$a$); if n = d then raise exception 'my_dates passt nicht'; end if; execute n; end if;
end $umbau$;

revoke all on function private.proven_days(uuid), private.report_dating(), private.date_seeks_once(), private.friend_in(uuid), private.friend_fits(uuid, uuid) from public, anon;
grant execute on function private.proven_days(uuid) to authenticated;
revoke all on function public.friend_join(text[], text) from public, anon; grant execute on function public.friend_join(text[], text) to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Fertig: Schloss für Freunde' as ergebnis;
