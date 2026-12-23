-- Geburtstag statt fester Zahl, eigene Blockierliste mit Namen, gelöschte Workouts zählen nirgends mehr
begin;
alter table public.takt_prefs add column if not exists born date;
alter table public.takt_prefs drop constraint if exists takt_prefs_born_check;
alter table public.takt_prefs add constraint takt_prefs_born_check check (born is null or born between date '1920-01-01' and date '2015-01-01');

create or replace function private.jahre(b date)
returns integer language sql stable set search_path = ''
as $jahre$ select extract(year from age((now() at time zone 'Europe/Berlin')::date, b))::int $jahre$;

create or replace function public.my_born(p_born date default null)
returns date language plpgsql security definer set search_path = ''
as $born$
declare me uuid := auth.uid(); b date := (select t.born from public.takt_prefs t where t.user_id = auth.uid());
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if b is null and p_born is not null then
    if private.jahre(p_born) not between 18 and 99 then raise exception 'adults only' using errcode = 'P0001'; end if;
    insert into public.takt_prefs (user_id, born) values (me, p_born) on conflict (user_id) do update set born = excluded.born;
    b := p_born;
  end if;
  if b is not null then update public.profiles set age = private.jahre(b) where id = me and age is distinct from private.jahre(b); end if;
  return b;
end $born$;

create or replace function private.age_from_born()
returns trigger language plpgsql security definer set search_path = ''
as $alter$
declare b date := (select t.born from public.takt_prefs t where t.user_id = new.id);
begin
  if b is not null then new.age := private.jahre(b); end if;
  return new;
end $alter$;
drop trigger if exists profiles_age_born on public.profiles;
create trigger profiles_age_born before insert or update on public.profiles for each row execute function private.age_from_born();

create or replace function public.my_blocks()
returns jsonb language sql stable security definer set search_path = ''
as $sperren$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'username', p.username, 'foto', p.photos[1]) order by b.created_at desc), '[]'::jsonb)
    from public.blocks b join public.profiles p on p.id = b.blocked_id where b.blocker_id = auth.uid()
$sperren$;

create or replace function private.activity_gone()
returns trigger language plpgsql security definer set search_path = ''
as $weg$
begin
  with w as (delete from public.hours h where h.user_id = old.user_id and h.ended_at is not null and h.started_at between old.start_at - interval '15 minutes' and old.start_at + interval '15 minutes'
      and not exists (select 1 from public.together x where x.hour_a = h.id or x.hour_b = h.id)
      and not exists (select 1 from public.activities a where a.user_id = old.user_id and a.id <> old.id and a.start_at between h.started_at - interval '15 minutes' and h.started_at + interval '15 minutes')
      returning h.id)
  delete from public.sentences s where s.user_id = old.user_id and s.hour_ids && array(select w.id from w);
  return null;
end $weg$;
drop trigger if exists activities_gone on public.activities;
create trigger activities_gone after delete on public.activities for each row execute function private.activity_gone();

revoke all on function private.jahre(date), private.age_from_born(), private.activity_gone() from public, anon;
revoke all on function public.my_born(date), public.my_blocks() from public, anon;
grant execute on function public.my_born(date), public.my_blocks() to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Fertig: Geburtstag und Löschen' as ergebnis;
