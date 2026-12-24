-- Orcaloo · Revanche, Gruppen-Bilanz, Fotopflicht bei Freunde, Satz der Woche nur mit Mustern, alte Workouts behalten ihre Quelle
-- 1. pact_rematch: ein Tipp, derselbe Einsatz, dasselbe Ziel. War jemand aus der Runde schneller, kommst du in dessen Pact statt in einen zweiten.
-- 2. pact_history_summary: wie viele Wochen in Folge und wer wie oft eingeladen hat. Nur für Leute, die selbst im Pact sind.
-- Mehrfach ausführbar. Löscht nichts.
begin;
alter table public.week_pacts add column if not exists rematch_of uuid references public.week_pacts(id) on delete set null;
create index if not exists week_pacts_rematch on public.week_pacts (rematch_of) where rematch_of is not null;

create or replace function public.pact_rematch(p_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $revanche$
declare me uuid := (select auth.uid()); alt public.week_pacts; neu public.week_pacts; w date; frisch boolean := false;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  -- Der alte Pact ist die Sperre: Tippen zwei gleichzeitig, entsteht trotzdem nur einer
  select p.* into alt from public.week_pacts p where p.id = p_id and exists (select 1 from public.week_pact_members m where m.pact_id = p.id and m.user_id = me) for update;
  if not found then raise exception 'pact not found' using errcode = 'P0002'; end if;
  w := greatest(private.week_of(now()), alt.week + 7);
  select p.* into neu from public.week_pacts p
   where p.rematch_of = alt.id and p.week = w
     and not exists (select 1 from public.week_pact_members m where m.pact_id = p.id and m.user_id <> me and private.is_blocked(m.user_id, me))
   order by p.created_at limit 1 for update;
  if found then
    if not exists (select 1 from public.week_pact_members m where m.pact_id = neu.id and m.user_id = me) then
      perform private.pact_room(me, w);
      if (select count(*) from public.week_pact_members m where m.pact_id = neu.id) >= 6 then raise exception 'pact full' using errcode = 'P0001'; end if;
      insert into public.week_pact_members (pact_id, user_id, week) values (neu.id, me, w);
    end if;
  else
    perform private.pact_room(me, w);
    insert into public.week_pacts (owner_id, stake, goal, week, rematch_of) values (me, alt.stake, alt.goal, w, alt.id) returning * into neu;
    insert into public.week_pact_members (pact_id, user_id, week) values (neu.id, me, w);
    frisch := true;
  end if;
  return private.week_pact_json(neu, me) || jsonb_build_object('frisch', frisch);
end $revanche$;

create or replace function public.pact_history_summary(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $bilanz$
declare me uuid := (select auth.uid()); w date; r jsonb;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select p.week into w from public.week_pacts p join public.week_pact_members m on m.pact_id = p.id and m.user_id = me where p.id = p_id;
  if w is null then raise exception 'pact not found' using errcode = 'P0002'; end if;
  with leute as (select m.user_id from public.week_pact_members m where m.pact_id = p_id and (m.user_id = me or not private.is_blocked(m.user_id, me))),
  -- jeder Pact von mir, in dem noch jemand aus dieser Runde dabei war
  alle as (select p.id, p.week, p.goal from public.week_pacts p join public.week_pact_members ich on ich.pact_id = p.id and ich.user_id = me
            where p.week <= w and exists (select 1 from public.week_pact_members x join leute l on l.user_id = x.user_id where x.pact_id = p.id and x.user_id <> me)),
  serie as (select count(*)::int n from (select z.week, row_number() over (order by z.week desc) k from (select distinct a.week from alle a) z) q where q.week = w - 7 * (q.k - 1)::int),
  stand as (select a.id, m.user_id, private.pact_done(m.user_id, a.week) >= a.goal as ok from alle a join public.week_pact_members m on m.pact_id = a.id where private.week_at(a.week + 7) <= now()),
  -- eingeladen hat, wer es verpasst hat, während es jemand anderes geschafft hat
  lud as (select s.user_id, count(*) filter (where not s.ok and exists (select 1 from stand y where y.id = s.id and y.ok))::int n from stand s join leute l on l.user_id = s.user_id group by s.user_id)
  select jsonb_build_object('serie', (select n from serie), 'fertig', (select count(distinct s.id) from stand s),
    'leute', coalesce((select jsonb_agg(jsonb_build_object('id', l.user_id, 'ich', l.user_id = me, 'name', private.first_name(l.user_id), 'n', l.n) order by l.n desc, l.user_id = me, l.user_id) from lud l), '[]'::jsonb)) into r;
  return r;
end $bilanz$;

-- Wird ein älteres Workout noch einmal gespeichert (neue Coach-Note), bleibt seine Quelle, wie sie war. Vorher machte der Server daraus still „von Hand“.
create or replace function private.activities_plausible()
returns trigger language plpgsql security definer set search_path = ''
as $echt$
declare ref timestamptz := now(); v numeric := case when new.minutes > 0 then new.km / new.minutes * 60 else 0 end; da public.activities;
begin
  if tg_op = 'UPDATE' then da := old; else select a.* into da from public.activities a where a.user_id = new.user_id and a.ext_id = new.ext_id; end if;
  if da.id is not null then
    if (new.start_at, new.km, new.minutes, new.source) is not distinct from (da.start_at, da.km, da.minutes, da.source) then return new; end if;
    ref := da.created_at;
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
end $echt$;
revoke all on function private.activities_plausible() from public, anon, authenticated;

-- Kleine Eingriffe in vorhandene Funktionen. Passt eine Stelle nicht, bricht alles ab und nichts ändert sich.
do $umbau$
declare d text; n text;
begin
  -- Freunde: ohne Foto sieht man niemanden und wird nicht gezeigt
  d := pg_get_functiondef('public.friend_deck(integer)'::regprocedure);
  if position('photos[1]' in d) = 0 then
    n := replace(d, 'where f.user_id <> me and t.gender = any (s)', $a$where f.user_id <> me and coalesce(p.photos[1], '') <> '' and t.gender = any (s)$a$);
    if n = d then raise exception 'friend_deck passt nicht'; end if; execute n;
  end if;
  d := pg_get_functiondef('public.friend_join(text[],text)'::regprocedure);
  if position('photo first' in d) = 0 then
    n := replace(d, $a$raise exception 'train first' using errcode = 'P0001'; end if;$a$, $a$raise exception 'train first' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.profiles p where p.id = me and coalesce(p.photos[1], '') <> '') then raise exception 'photo first' using errcode = 'P0001'; end if;$a$);
    if n = d then raise exception 'friend_join passt nicht'; end if; execute n;
  end if;
  -- Satz der Woche: nur Serie, Häufigkeit, gemeinsam, Rekord. Nie eine Zeile über einen einzelnen Termin.
  d := pg_get_functiondef('public.my_sentence()'::regprocedure);
  if position('nur Muster' in d) = 0 then
    n := replace(d, 'where erster or t.key not in (select x.key', $a$where t.key not in ('first', 'hard', 'founder') and t.body not like 'Eine Einheit %' /* nur Muster */ and (erster or t.key not in (select x.key$a$);
    n := replace(n, $a$or t.key = 'count'$a$, $a$or t.key = 'count')$a$);
    if n = d or position('(erster or t.key' in n) = 0 or position($a$'count')$a$ in n) = 0 then raise exception 'my_sentence passt nicht'; end if; execute n;
  end if;
end $umbau$;

revoke all on function public.pact_rematch(uuid), public.pact_history_summary(uuid) from public, anon;
grant execute on function public.pact_rematch(uuid), public.pact_history_summary(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Fertig: Revanche und Bilanz' as ergebnis;
