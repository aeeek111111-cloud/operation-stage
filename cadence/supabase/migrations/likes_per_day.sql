-- Orcaloo · Likes pro Tag
-- Wie viele Likes du am Tag hast, richtet sich nach den neuen Leuten in deiner Nähe: unter 30 sind es 3, bis 100 sind es 5, darüber 10.
-- Der Server zählt, die App zeigt nur an. „Weiter“ ist unbegrenzt. Ein Treffer kostet nichts.
-- Mehrfach ausführbar. Löscht nichts.
begin;

create or replace function private.tag_start()
returns timestamptz language sql stable set search_path = ''
as $$ select date_trunc('day', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin' $$;

-- Gezählt wird der Stand von heute früh: Wer heute wischt, verkleinert sein Limit nicht. Bei 101 ist Schluss, mehr muss niemand wissen.
create or replace function private.likes_today(me uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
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
$$;
revoke all on function private.tag_start(), private.likes_today(uuid) from public, anon, authenticated;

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
    'likes', case when drin then private.likes_today(me) end,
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

create or replace function public.friend_swipe(p_to uuid, p_yes boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); beide boolean;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_to is null or p_yes is null or not private.friend_fits(me, p_to) then raise exception 'not possible' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('cadence.likes' || me::text, 0));   -- zwei Handys gleichzeitig zählen trotzdem richtig
  perform pg_advisory_xact_lock(hashtextextended('cadence.friend' || least(me, p_to)::text || greatest(me, p_to)::text, 0));
  if p_yes and not exists (select 1 from public.friend_swipes w where w.from_user = me and w.to_user = p_to and w.yes and w.created_at >= private.tag_start())
     and (private.likes_today(me) ->> 'rest')::integer <= 0 then raise exception 'too many' using errcode = 'P0001'; end if;
  insert into public.friend_swipes (from_user, to_user, yes) values (me, p_to, p_yes) on conflict (from_user, to_user) do update set yes = excluded.yes, created_at = now();
  beide := p_yes and exists (select 1 from public.friend_swipes w where w.from_user = p_to and w.to_user = me and w.yes);
  if beide then
    update public.friendships set status = 'accepted' where least(requester_id, addressee_id) = least(me, p_to) and greatest(requester_id, addressee_id) = greatest(me, p_to);
    if not found then insert into public.friendships (requester_id, addressee_id, status) values (p_to, me, 'accepted'); end if;
    delete from public.friend_swipes where (from_user = me and to_user = p_to) or (from_user = p_to and to_user = me);
  end if;
  return jsonb_build_object('beide', beide, 'likes', private.likes_today(me));
end $$;

revoke all on function public.friend_deck(integer), public.friend_swipe(uuid, boolean) from public, anon;
grant execute on function public.friend_deck(integer), public.friend_swipe(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
select 'Fertig: Likes pro Tag' as ergebnis;
