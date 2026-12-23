-- AVRAN · Freundschaft oder Match auflösen, ohne zu blockieren. Einmal komplett im Supabase SQL-Editor ausführen. Voraussetzung: friends_swipe.sql
begin;
do $$
begin
  if to_regclass('public.friend_swipes') is null or to_regclass('public.bonds') is null then raise exception 'Bitte zuerst friends_swipe.sql ausführen. Es wurde nichts geändert.'; end if;
end $$;
-- Trennt beide in einem Schritt: Danach kann keiner mehr schreiben. Nachrichten bleiben gespeichert, sind aber ohne Verbindung nicht mehr zu sehen.
-- Die andere Person bekommt keine Meldung. Vorgeschlagen wird sie dir 60 Tage nicht mehr.
create or replace function public.unlink_person(p_to uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); a uuid; b uuid;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_to is null or p_to = me or not exists (select 1 from public.profiles where id = p_to) then raise exception 'not possible' using errcode = 'P0001'; end if;
  a := least(me, p_to); b := greatest(me, p_to);
  perform pg_advisory_xact_lock(hashtextextended('cadence.friend' || a::text || b::text, 0));
  delete from public.friendships where least(requester_id, addressee_id) = a and greatest(requester_id, addressee_id) = b;
  delete from public.matches where user_a = a and user_b = b;
  delete from public.likes where (liker_id = a and liked_id = b) or (liker_id = b and liked_id = a);
  delete from public.bonds where user_a = a and user_b = b;
  delete from public.round_picks where (from_user = a and to_user = b) or (from_user = b and to_user = a);
  update public.date_offers set status = 'gone', gone_at = now() where status in ('open', 'yes') and ((from_user = a and to_user = b) or (from_user = b and to_user = a));
  update public.halves set status = 'off', off_at = now(), taken_at = null where status = 'taken' and starts_at > now() - interval '14 days' and ((owner_id = a and taker_id = b) or (owner_id = b and taker_id = a));
  delete from public.friend_swipes where (from_user = a and to_user = b) or (from_user = b and to_user = a);
  insert into public.friend_swipes (from_user, to_user, yes) values (me, p_to, false);
end $$;
revoke all on function public.unlink_person(uuid) from public, anon;
grant execute on function public.unlink_person(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
