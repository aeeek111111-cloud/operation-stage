-- Orcaloo · Likes pro Tag
-- Wie viele Likes du am Tag hast, richtet sich nach den neuen Leuten in deiner Nähe: unter 30 sind es 3, bis 100 sind es 5, darüber 10.
-- Der Server zählt, die App zeigt nur an. „Weiter“ ist unbegrenzt. Ein Treffer kostet nichts.
-- Mehrfach ausführbar. Löscht nichts.
begin;

create or replace function private.tag_start()
returns timestamptz language sql stable set search_path = ''
as $tag$ select date_trunc('day', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin' $tag$;

-- Gezählt wird der Stand von heute früh: Wer heute wischt, verkleinert sein Limit nicht. Bei 101 ist Schluss, mehr muss niemand wissen.
create or replace function private.likes_today(me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $likes$
  with ich as (select p.lat, p.lng, t.gender, f.seeks from public.profiles p join public.takt_prefs t on t.user_id = p.id join public.friend_pool f on f.user_id = p.id where p.id = me),
  neu as (select count(*) as n from (
    select 1 from ich, public.friend_pool f join public.profiles p on p.id = f.user_id join public.takt_prefs t on t.user_id = f.user_id
     where f.user_id <> me and t.gender = any (ich.seeks) and ich.gender = any (f.seeks)
       and (p.lat is null or ich.lat is null or 111.2 * sqrt(power(p.lat - ich.lat, 2) + power((p.lng - ich.lng) * cos(radians(ich.lat)), 2)) <= 60)
       and not exists (select 1 from public.friend_swipes w where w.from_user = me and w.to_user = f.user_id and w.created_at < private.tag_start() and (w.yes or w.created_at > now() - interval '60 days'))
       and not exists (select 1 from public.friendships z where least(z.requester_id, z.addressee_id) = least(me, f.user_id) and greatest(z.requester_id, z.addressee_id) = greatest(me, f.user_id))
       and private.friend_fits(me, f.user_id)
     limit 101) x),
  k as (select case when n < 30 then 3 when n <= 100 then 5 else 10 end as m from neu),
  g as (select count(*) as n from public.friend_swipes w where w.from_user = me and w.yes and w.created_at >= private.tag_start())
  select jsonb_build_object('max', k.m, 'rest', greatest(0, k.m - g.n)) from k, g
$likes$;
revoke all on function private.tag_start(), private.likes_today(uuid) from public, anon, authenticated;

-- Die beiden Wisch-Funktionen bekommen nur die Stellen dazu, die zählen. Passt etwas nicht, bricht alles ab und nichts ändert sich.
do $umbau$
declare d text; n text;
begin
  d := pg_get_functiondef('public.friend_deck(integer)'::regprocedure);
  if position('likes_today' in d) = 0 then
    n := replace(d, $a$'leute', case when not drin$a$, $a$'likes', case when drin then private.likes_today(me) end, 'leute', case when not drin$a$);
    if n = d then raise exception 'friend_deck passt nicht'; end if;
    execute n;
  end if;
  d := pg_get_functiondef('public.friend_swipe(uuid,boolean)'::regprocedure);
  if position('likes_today' in d) = 0 then
    n := replace(d, $a$if p_yes and (select count(*) from public.friend_swipes w where w.from_user = me and w.yes and w.created_at > now() - interval '24 hours') >= 40 then$a$,
      $a$perform pg_advisory_xact_lock(hashtextextended('cadence.likes' || me::text, 0));
  if p_yes and not exists (select 1 from public.friend_swipes w where w.from_user = me and w.to_user = p_to and w.yes and w.created_at >= private.tag_start())
     and (private.likes_today(me) ->> 'rest')::integer <= 0 then$a$);
    if n = d or position($a$jsonb_build_object('beide', beide)$a$ in n) = 0 then raise exception 'friend_swipe passt nicht'; end if;
    execute replace(n, $a$jsonb_build_object('beide', beide)$a$, $a$jsonb_build_object('beide', beide, 'likes', private.likes_today(me))$a$);
  end if;
end $umbau$;

notify pgrst, 'reload schema';
commit;
select 'Fertig: Likes pro Tag' as ergebnis;
