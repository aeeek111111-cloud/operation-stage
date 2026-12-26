-- Waermekarte: nur Staedte, nie Personen. Eine Stadt erscheint erst ab 3 aktiven Leuten, und nur in drei groben Stufen. Mehrfach ausfuehrbar.
begin;
create or replace function public.city_heat()
returns jsonb language sql stable security definer set search_path = ''
as $h$
  select case when (select auth.uid()) is null then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('city', q.city, 'lat', q.lat, 'lng', q.lng, 'stufe', case when q.n >= 30 then 3 when q.n >= 10 then 2 else 1 end) order by q.n desc) from (
    select mode() within group (order by trim(p.city)) as city, count(*) as n,
           round((percentile_cont(0.5) within group (order by p.lat))::numeric, 1)::double precision as lat, round((percentile_cont(0.5) within group (order by p.lng))::numeric, 1)::double precision as lng
      from public.profiles p
     where p.onboarded and p.updated_at > now() - interval '90 days' and p.lat is not null and p.lng is not null and char_length(trim(coalesce(p.city, ''))) between 2 and 40 and lower(trim(p.city)) <> 'mein standort'
     group by lower(trim(p.city)) having count(*) >= 3 order by count(*) desc limit 60) q), '[]'::jsonb) end
$h$;
revoke all on function public.city_heat() from public, anon; grant execute on function public.city_heat() to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Fertig: Waermekarte' as ergebnis;
