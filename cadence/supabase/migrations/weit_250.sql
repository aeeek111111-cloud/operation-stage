-- Radius bis 250 km, Entfernung nur noch grob gerechnet (auf rund 10 km), damit man niemanden durch Verschieben des eigenen Orts finden kann. Mehrfach ausfuehrbar.
begin;
alter table public.dating_profiles drop constraint if exists dating_profiles_filter_check;
do $e$ begin
  if (select column_default from information_schema.columns where table_schema = 'public' and table_name = 'dating_profiles' and column_name = 'km') = '60' then update public.dating_profiles set km = 250 where km in (60, 200); end if;
end $e$;
alter table public.dating_profiles alter column km set default 250;
alter table public.dating_profiles add constraint dating_profiles_filter_check check (km between 5 and 250 and alter_ab between 18 and 99 and alter_bis between alter_ab and 99);

do $u$
declare f text; d text; n text;
begin
  foreach f in array array['public.dating_people(integer)', 'public.friend_deck(integer)', 'private.date_reach(uuid)', 'private.date_card(uuid,uuid)', 'private.friend_card(uuid,uuid)', 'private.likes_today(uuid)'] loop
    d := pg_get_functiondef(f::regprocedure); if position('round(p.lat' in d) > 0 then continue; end if;
    n := replace(replace(d, '(p.lat - ', '(round(p.lat::numeric, 1)::double precision - '), '((p.lng - ', '((round(p.lng::numeric, 1)::double precision - ');
    if n = d then raise exception '% passt nicht', f; end if;
    n := replace(n, 'when k.km <= 60 then 60 else 100 end)', 'when k.km <= 60 then 60 when k.km <= 100 then 100 when k.km <= 250 then 250 else 999 end)');
    if f like 'private.likes_today%' then n := replace(n, ' <= 60)', ' <= 250)'); end if;
    execute n;
  end loop;
end $u$;
notify pgrst, 'reload schema';
commit;
select 'Fertig: Radius bis 250 km' as ergebnis;
