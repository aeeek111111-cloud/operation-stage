-- Orcaloo · Fair und privat. Einmal komplett im Supabase SQL-Editor ausführen (mehrfach ist auch in Ordnung). Voraussetzung: home_stage.sql
--  1. Pact und Rivale zählen gleich: jedes live getrackte Workout ab 20 Minuten. Die Coach-Note zeigt dein Niveau und entscheidet nicht mehr, ob es zählt.
--     Einzige Schranke ist eine Note ab 2,0. Darunter lief nur die Uhr.
--  2. Noten, die zu Dauer und Quelle nicht passen, kürzt der Server.
--  3. „Konto löschen“ entfernt dich auch aus den alten Sicherungskopien.
begin;
do $$
begin
  if to_regprocedure('public.pact_units(uuid)') is null or to_regclass('public.seconds') is null then raise exception 'Bitte zuerst home_stage.sql ausführen. Es wurde nichts geändert.'; end if;
end $$;

-- ── 1) Eine Regel für alles ─────────────────────────────────────────────────
create or replace function private.echt(h public.hours)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select h.ended_at is not null and h.minutes >= 20
     and exists (select 1 from public.activities a where a.user_id = h.user_id and a.source = 'gps' and a.minutes >= 20 and a.coach_score >= 2
                  and a.start_at between h.started_at - interval '15 minutes' and h.started_at + interval '15 minutes')
$$;
create or replace function private.echt_span(uid uuid, von timestamptz, bis timestamptz, out units integer, out minutes integer)
language sql stable security definer set search_path = ''
as $$ select count(*)::int, coalesce(sum(h.minutes), 0)::int from public.hours h where h.user_id = uid and h.started_at >= von and h.started_at < bis and private.echt(h) $$;
create or replace function private.pact_done(uid uuid, w date)
returns integer
language sql stable security definer set search_path = ''
as $$ select s.units from private.echt_span(uid, private.week_at(w), private.week_at(w + 7)) s $$;
create or replace function public.pact_units(p_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); w date;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select p.week into w from public.week_pacts p join public.week_pact_members m on m.pact_id = p.id where p.id = p_id and m.user_id = me;
  if w is null then raise exception 'pact not found' using errcode = 'P0002'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('wer', x.user_id, 'start', x.tag, 'sport', x.sport, 'min', x.minutes, 'note', x.note) order by x.tag desc, x.note desc)
      from (select h.user_id, h.sport, h.minutes, (date_trunc('day', h.started_at at time zone 'Europe/Berlin') + interval '12 hours') at time zone 'Europe/Berlin' as tag,
                   (select max(a.coach_score) from public.activities a where a.user_id = h.user_id and a.source = 'gps' and a.minutes >= 20 and a.coach_score >= 2
                     and a.start_at between h.started_at - interval '15 minutes' and h.started_at + interval '15 minutes') as note
              from public.week_pact_members m join public.hours h on h.user_id = m.user_id
             where m.pact_id = p_id and (m.user_id = me or not private.is_blocked(m.user_id, me)) and h.ended_at is not null and h.minutes >= 20
               and h.started_at >= private.week_at(w) and h.started_at < private.week_at(w + 7)) x
     where x.note is not null), '[]'::jsonb);
end $$;

create or replace function private.second_side(p public.seconds, uid uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('units', r.units, 'minutes', r.minutes, 'word', case when p.user_a = uid then p.word_a else p.word_b end,
    'prozent', least(130, round(100.0 * r.minutes / case when p.user_a = uid then p.norm_a else p.norm_b end)),
    'min7', w.minutes, 'units7', w.units, 'sealed', (case when p.user_a = uid then p.answer_a else p.answer_b end) is not null,
    'note', (select round(avg(a.coach_score), 1) from public.activities a where a.user_id = uid and a.source = 'gps' and a.minutes >= 20 and a.coach_score is not null and a.start_at >= p.started_at and a.start_at < p.ends_at),
    'tage', (select count(distinct (h.started_at at time zone 'Europe/Berlin')::date) from public.hours h where private.echt(h) and h.user_id = uid and h.started_at >= p.started_at and h.started_at < p.ends_at))
    from private.echt_span(uid, p.started_at, p.ends_at) r, private.echt_span(uid, now() - interval '7 days', now()) w
$$;

create or replace function private.second_finish(pid uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare p public.seconds; a integer; b integer; auf boolean;
begin
  select * into p from public.seconds where id = pid and state = 'live' and ends_at <= now() for update;
  if not found then return; end if;
  select s.units into a from private.echt_span(p.user_a, p.started_at, p.ends_at) s; select s.units into b from private.echt_span(p.user_b, p.started_at, p.ends_at) s;
  auf := a >= p.word_a and b >= p.word_b and p.answer_a is not null and p.answer_b is not null;
  update public.seconds set state = 'done', kept_a = a >= p.word_a, kept_b = b >= p.word_b, opened_at = case when auf then now() end,
    answer_a = case when auf then answer_a end, answer_b = case when auf then answer_b end where id = pid;
end $$;
-- „regel“ sagt der App, welche Regel gilt. So stimmt der Text auch, bevor diese Datei gelaufen ist.
create or replace function public.my_week_pacts()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); w date := private.week_of(now()); l jsonb; s jsonb;
begin
  if me is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from public.week_pacts p where p.week < current_date - 60;   -- nach 60 Tagen ist alles weg
  select coalesce(jsonb_agg(private.week_pact_json(p, me) order by p.week), '[]'::jsonb) into l
    from public.week_pact_members m join public.week_pacts p on p.id = m.pact_id where m.user_id = me and m.week >= w - 7;
  -- Jeder Stups kommt genau einmal an
  with neu as (update public.week_pact_nudges n set seen = true where n.to_user = me and not n.seen returning n.from_user, n.at)
  select coalesce(jsonb_agg(private.first_name(neu.from_user) order by neu.at desc), '[]'::jsonb) into s from neu where neu.at > now() - interval '3 days' and not private.is_blocked(neu.from_user, me);
  return jsonb_build_object('pacts', l, 'stupser', s, 'regel', 2);
end $$;

-- ── 2) Noten-Schutz: dieselben Grenzen wie auf dem Handy ────────────────────
create or replace function private.activities_note()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare g numeric := 10;
begin
  if new.coach_score is null then return new; end if;
  if new.source = 'manual' then g := 7; end if;
  g := least(g, case when new.minutes < 5 then 1.9 when new.minutes < 10 then 3.4 when new.minutes < 20 then 7.4 when new.minutes < 30 then 8.4 else 10 end);
  if new.telemetry is null or coalesce(new.telemetry ->> 'rpe', '') = '' then g := least(g, 6.9); end if;
  if new.coach_score > g then new.coach_score := g; end if;
  return new;
end $$;
drop trigger if exists activities_zz_note on public.activities;   -- läuft nach der Prüfung der Quelle (Namen entscheiden die Reihenfolge)
create trigger activities_zz_note before insert or update on public.activities for each row execute function private.activities_note();

-- ── 3) Konto löschen, wirklich überall ──────────────────────────────────────
create or replace function private.vergiss(me uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  -- backup_ab: Kopien aus dem Umbau im Dezember. Jede Zeile, in der du vorkommst, geht.
  for r in select c.table_schema s, c.table_name t, c.column_name k from information_schema.columns c join information_schema.tables b on b.table_schema = c.table_schema and b.table_name = c.table_name and b.table_type = 'BASE TABLE'
            where c.table_schema = 'backup_ab' and c.data_type = 'uuid' loop
    execute format('delete from %I.%I where %I = $1', r.s, r.t, r.k) using me;
  end loop;
end $$;
create or replace function public.delete_own_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  update public.sessions set participants = array_remove(participants, me) where me = any (participants);
  perform private.vergiss(me);
  delete from public.profiles where id = me;  -- CASCADE: Workouts, Likes, Matches, Nachrichten, Freundschaften, Blocks, Meldungen
  delete from auth.users where id = me;       -- Login-Konto
end $$;
-- Konten, die schon früher gelöscht wurden, verschwinden jetzt auch aus den Kopien
do $$
declare r record;
begin
  if to_regclass('backup_ab.profiles') is null then return; end if;
  for r in select b.id from backup_ab.profiles b where not exists (select 1 from auth.users u where u.id = b.id) loop perform private.vergiss(r.id); end loop;
end $$;

revoke all on function private.echt(public.hours), private.echt_span(uuid, timestamptz, timestamptz), private.pact_done(uuid, date), private.second_side(public.seconds, uuid), private.second_finish(uuid), private.activities_note(), private.vergiss(uuid) from public, anon, authenticated;
revoke all on function public.my_week_pacts(), public.pact_units(uuid), public.delete_own_account() from public, anon;
grant execute on function public.my_week_pacts(), public.pact_units(uuid), public.delete_own_account() to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Fertig: fair und privat' as ergebnis;
