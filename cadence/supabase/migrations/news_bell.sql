-- Die Glocke: alles, was dich angeht, an einem Ort. Likes nur als Zahl, nie mit Namen.
begin;
create table if not exists private.news (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  art text not null,
  von uuid references public.profiles(id) on delete cascade,
  ref text not null default '',
  titel text not null default '',
  at timestamptz not null default now(),
  seen boolean not null default false
);
alter table private.news enable row level security;
revoke all on table private.news from public, anon, authenticated;
create unique index if not exists news_once on private.news (user_id, art, von, ref);
create index if not exists news_user on private.news (user_id, at desc);

create or replace function private.melde(p_user uuid, p_art text, p_von uuid, p_ref text default '', p_titel text default '')
returns void language plpgsql security definer set search_path = ''
as $melde$
begin
  if p_user is null or p_von is null or p_user = p_von or private.is_blocked(p_user, p_von) then return; end if;
  insert into private.news (user_id, art, von, ref, titel) values (p_user, p_art, p_von, coalesce(p_ref, ''), left(coalesce(p_titel, ''), 80))
    on conflict (user_id, art, von, ref) do update set at = now(), seen = false, titel = excluded.titel;
  delete from private.news n where n.user_id = p_user and n.art <> 'like' and n.at < now() - interval '45 days';
exception when others then null;
end $melde$;

create or replace function private.news_friend()
returns trigger language plpgsql security definer set search_path = ''
as $freund$
begin
  if tg_op = 'DELETE' then
    delete from private.news n where n.art in ('anfrage', 'freund') and ((n.user_id = old.requester_id and n.von = old.addressee_id) or (n.user_id = old.addressee_id and n.von = old.requester_id));
    return null;
  end if;
  if new.status = 'pending' and tg_op = 'INSERT' then perform private.melde(new.addressee_id, 'anfrage', new.requester_id); return null; end if;
  if new.status = 'accepted' and (tg_op = 'INSERT' or old.status is distinct from 'accepted') then
    delete from private.news n where n.art = 'anfrage' and ((n.user_id = new.requester_id and n.von = new.addressee_id) or (n.user_id = new.addressee_id and n.von = new.requester_id));
    if auth.uid() is distinct from new.requester_id then perform private.melde(new.requester_id, 'freund', new.addressee_id); end if;
    if auth.uid() is distinct from new.addressee_id then perform private.melde(new.addressee_id, 'freund', new.requester_id); end if;
  end if;
  return null;
end $freund$;
drop trigger if exists friendships_news on public.friendships;
create trigger friendships_news after insert or update or delete on public.friendships for each row execute function private.news_friend();

create or replace function private.news_like()
returns trigger language plpgsql security definer set search_path = ''
as $like$
begin
  if tg_op <> 'DELETE' and new.yes then perform private.melde(new.to_user, 'like', new.from_user); return null; end if;
  if tg_op = 'DELETE' and exists (select 1 from public.friendships f where f.status = 'accepted' and least(f.requester_id, f.addressee_id) = least(old.from_user, old.to_user) and greatest(f.requester_id, f.addressee_id) = greatest(old.from_user, old.to_user)) then return null; end if;
  delete from private.news n where n.art = 'like' and n.user_id = old.to_user and n.von = old.from_user;
  return null;
end $like$;
drop trigger if exists friend_swipes_news on public.friend_swipes;
create trigger friend_swipes_news after insert or update or delete on public.friend_swipes for each row execute function private.news_like();

create or replace function private.news_pact()
returns trigger language plpgsql security definer set search_path = ''
as $pact$
begin
  perform private.melde(m.user_id, 'pact_ja', new.user_id, p.code, p.stake) from public.week_pact_members m join public.week_pacts p on p.id = m.pact_id where m.pact_id = new.pact_id and m.user_id <> new.user_id;
  return null;
end $pact$;
drop trigger if exists week_pact_members_news on public.week_pact_members;
create trigger week_pact_members_news after insert on public.week_pact_members for each row execute function private.news_pact();

create or replace function private.news_nudge()
returns trigger language plpgsql security definer set search_path = ''
as $stups$ begin perform private.melde(new.to_user, 'stups', new.from_user); return null; end $stups$;
drop trigger if exists week_pact_nudges_news on public.week_pact_nudges;
create trigger week_pact_nudges_news after insert or update of at on public.week_pact_nudges for each row execute function private.news_nudge();

create or replace function private.news_duel()
returns trigger language plpgsql security definer set search_path = ''
as $duell$
begin
  delete from private.news n where n.user_id = new.inviter_id and n.art = 'freund' and n.von = new.redeemed_by and n.at > now() - interval '1 minute';
  perform private.melde(new.inviter_id, 'duell_ja', new.redeemed_by, new.code);
  return null;
end $duell$;
drop trigger if exists duel_invites_news on public.duel_invites;
create trigger duel_invites_news after update of redeemed_by on public.duel_invites for each row when (old.redeemed_by is null and new.redeemed_by is not null) execute function private.news_duel();

create or replace function private.news_message()
returns trigger language plpgsql security definer set search_path = ''
as $post$
declare a text := new.payload -> 'antwort' ->> 'art';
begin
  if new.kind = 'proposal' then perform private.melde(new.receiver_id, 'training', new.sender_id, new.id::text, new.payload -> 'session' ->> 'title');
  elsif new.kind = 'accept' then perform private.melde(new.receiver_id, 'training_ja', new.sender_id, coalesce(new.payload ->> 'ref', ''));
  elsif a = 'ja' then null;
  elsif a is not null then perform private.melde(new.receiver_id, 'absage', new.sender_id, coalesce(new.payload -> 'antwort' ->> 'ref', ''));
  elsif new.payload ? 'einladung' then perform private.melde(new.receiver_id, 'einladung', new.sender_id, new.id::text, concat_ws(' ', new.payload -> 'einladung' ->> 'art', new.payload -> 'einladung' ->> 'titel'));
  else perform private.melde(new.receiver_id, 'nachricht', new.sender_id); end if;
  return null;
end $post$;
drop trigger if exists messages_news on public.messages;
create trigger messages_news after insert on public.messages for each row execute function private.news_message();

create or replace function private.news_date()
returns trigger language plpgsql security definer set search_path = ''
as $date$
begin
  if new.status = 'open' and (tg_op = 'INSERT' or old.from_user <> new.from_user or old.starts_at <> new.starts_at) then
    delete from private.news n where n.art = 'date' and n.user_id = new.from_user and n.von = new.to_user;
    perform private.melde(new.to_user, 'date', new.from_user);
  elsif tg_op = 'UPDATE' and new.status <> 'open' and old.status = 'open' then
    delete from private.news n where n.art = 'date' and n.user_id = new.to_user and n.von = new.from_user;
    if new.status = 'yes' then perform private.melde(new.from_user, 'date_ja', new.to_user); end if;
  end if;
  return null;
end $date$;
drop trigger if exists date_offers_news on public.date_offers;
create trigger date_offers_news after insert or update on public.date_offers for each row execute function private.news_date();

create or replace function private.news_session()
returns trigger language plpgsql security definer set search_path = ''
as $termin$
begin
  if tg_op = 'DELETE' then
    if old.start_at > now() then perform private.melde(x, 'event_weg', old.host_id, old.id::text, old.title) from unnest(old.participants) x where x <> old.host_id; end if;
  else perform private.melde(new.host_id, 'event_ja', x, new.id::text, new.title) from unnest(new.participants) x where x <> new.host_id and not (x = any (old.participants)); end if;
  return null;
end $termin$;
drop trigger if exists sessions_news on public.sessions;
create trigger sessions_news after delete or update of participants on public.sessions for each row execute function private.news_session();

create or replace function public.my_news()
returns jsonb language sql stable security definer set search_path = ''
as $news$
  with l as (select n.* from private.news n where n.user_id = auth.uid() and not private.is_blocked(n.user_id, n.von))
  select jsonb_build_object(
    'likes', (select count(*) from l where art = 'like'),
    'liste', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'art', x.art, 'von', case when x.art <> 'like' then x.von end, 'name', case when x.art <> 'like' then private.first_name(x.von) end,
        'foto', case when x.art <> 'like' then (select p.photos[1] from public.profiles p where p.id = x.von) end, 'ref', x.ref, 'titel', x.titel, 'at', case when x.art = 'like' then date_trunc('hour', x.at) else x.at end, 'seen', x.seen) order by x.at desc)
      from (select * from l where at > now() - interval '30 days' order by at desc limit 60) x), '[]'::jsonb))
$news$;
create or replace function public.news_seen()
returns void language sql security definer set search_path = ''
as $gesehen$ update private.news set seen = true where user_id = auth.uid() and not seen $gesehen$;

insert into private.news (user_id, art, von, at) select f.addressee_id, 'anfrage', f.requester_id, f.created_at from public.friendships f where f.status = 'pending' on conflict do nothing;
insert into private.news (user_id, art, von, at) select w.to_user, 'like', w.from_user, w.created_at from public.friend_swipes w where w.yes on conflict do nothing;

revoke all on function private.melde(uuid, text, uuid, text, text), private.news_friend(), private.news_like(), private.news_pact(), private.news_nudge(), private.news_duel(), private.news_message(), private.news_date(), private.news_session() from public, anon, authenticated;
revoke all on function public.my_news(), public.news_seen() from public, anon;
grant execute on function public.my_news(), public.news_seen() to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Fertig: Glocke' as ergebnis;
