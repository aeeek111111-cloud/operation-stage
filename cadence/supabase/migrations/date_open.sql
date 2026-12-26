-- Date oeffnet erst, wenn genug passende Leute in der Naehe sind. Mehrfach ausfuehrbar.
begin;
alter table public.dating_profiles add column if not exists offen_seit timestamptz;   -- setzt nur der Server

-- So viele passende Leute braucht es, bevor jemand Karten sieht
create or replace function private.date_ziel() returns integer language sql immutable set search_path = '' as $z$ select 8 $z$;

create or replace function private.date_reach(me uuid)
returns integer language sql stable security definer set search_path = ''
as $reach$
  select count(*)::integer from (
    select 1 from public.dating_profiles i join public.profiles ip on ip.id = i.user_id, public.dating_profiles d join public.profiles p on p.id = d.user_id
     where i.user_id = me and d.user_id <> me and not d.hidden and d.gender = any (i.seeks) and i.gender = any (d.seeks)
       and 111.2 * sqrt(power(p.lat - ip.lat, 2) + power((p.lng - ip.lng) * cos(radians(ip.lat)), 2)) <= least(i.km, d.km)
       and p.age between i.alter_ab and i.alter_bis and ip.age between d.alter_ab and d.alter_bis
       and private.dating_fits(me, d.user_id) and private.proven_days(d.user_id) >= 1
     limit private.date_ziel()) q
$reach$;

create or replace function private.date_open(me uuid)
returns boolean language plpgsql security definer set search_path = ''
as $auf$
begin
  if exists (select 1 from public.dating_profiles d where d.user_id = me and d.offen_seit is not null) then return true; end if;
  if private.in_dating(me) and private.date_reach(me) >= private.date_ziel() then
    update public.dating_profiles set offen_seit = now() where user_id = me; return true;
  end if;
  return false;
end $auf$;
revoke all on function private.date_ziel(), private.date_reach(uuid), private.date_open(uuid) from public, anon, authenticated;

do $umbau$
declare d text; n text;
begin
  d := pg_get_functiondef('public.dating_people(integer)'::regprocedure);
  if position('offen_seit' in d) = 0 then
    n := replace(d, 'or private.proven_days(me) < 1 then return', 'or private.proven_days(me) < 1 or not exists (select 1 from public.dating_profiles x where x.user_id = me and x.offen_seit is not null) then return');
    n := replace(n, '(k.km is null or k.km <= least(weit, d.km))', 'k.km <= least(weit, d.km)');
    if position('offen_seit' in n) = 0 or position('k.km is null or' in n) > 0 then raise exception 'dating_people passt nicht'; end if; execute n;
  end if;

  d := pg_get_functiondef('public.my_dates()'::regprocedure);
  if position('date_open' in d) = 0 then
    n := replace(d, $a$'drin', private.in_dating(me),$a$, $a$'drin', private.in_dating(me), 'offen', private.date_open(me), 'ort', exists (select 1 from public.profiles p where p.id = me and p.lat is not null),
    'welle', private.date_reach(me) * 4 / private.date_ziel(),   -- nur in Zweier-Schritten, damit man nie auf eine einzelne Person schliessen kann$a$ || chr(10));
    if n = d then raise exception 'my_dates passt nicht'; end if; execute n;
  end if;
end $umbau$;

notify pgrst, 'reload schema';
commit;
select 'Fertig: Date oeffnet mit genug Leuten' as ergebnis;
