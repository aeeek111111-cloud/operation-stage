-- ════════════════════════════════════════════════════════════════════════════
--  20261214_02 · Security-Hardening: Profil-Kennzahlen nur noch serverseitig
--  · profiles: Client darf nur noch Profilfelder schreiben – week_km, month_*,
--    highest_tier und last_workout_at rechnet ausschließlich der Server
--  · Trigger auf activities: Wochen-km, Monats-Stats, Athleten-Index-Rang und
--    letztes Training aus echten (nicht manuellen) Aktivitäten
--  · Pacts (pact_progress, public_pacts): manuelle Einträge zählen nicht
--  Idempotent – kann gefahrlos erneut ausgeführt werden.
-- ════════════════════════════════════════════════════════════════════════════

-- 1) Neue Spalte: Ende des letzten echten Trainings (Sweat-Rank / Live-Energie)
alter table public.profiles add column if not exists last_workout_at timestamptz;

-- 2) Spalten-Grants: nur sichere Profilfelder sind vom Client schreibbar
revoke insert, update on table public.profiles from authenticated;
grant insert (id, username, name, age, city, lat, lng, photos, sports, pace, goal, prompts, mode, watch, is_human_verified, onboarded)
  on table public.profiles to authenticated;
grant update (id, username, name, age, city, lat, lng, photos, sports, pace, goal, prompts, mode, watch, is_human_verified, onboarded)
  on table public.profiles to authenticated;  -- id nur fürs Upsert; RLS „profiles_update_own“ verhindert jede Änderung

-- 3) Neuberechnung aller Kennzahlen einer Person (nur nicht-manuelle Aktivitäten)
create or replace function private.recalc_profile_stats(uid uuid, reset_tier boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  tiers constant text[] := array['bronze', 'silber', 'gold', 'platin', 'titan', 'obsidian', 'apex'];
  now_ts timestamptz := now();
  m0 timestamptz := date_trunc('month', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
  v_week numeric; v_last timestamptz; v_mkm numeric; v_msteps bigint; v_mpace numeric; v_mkmh numeric;
  km30 numeric; hrs30 numeric; vol int; weeks12 int; days30 int; cons int;
  max_km numeric; dist_pts numeric; best_pace numeric; pace_pts numeric; bw numeric; best_rel numeric; str_pts numeric; perf int;
  hard30 int; sports30 int; inten int; raw int; min_p int; computed text; cur text;
begin
  if uid is null then return; end if;

  -- Woche, letztes Training, Monat
  select coalesce(sum(greatest(a.km, 0)), 0) into v_week from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at >= now_ts - interval '7 days' and a.start_at <= now_ts + interval '1 minute';
  select max(a.start_at + make_interval(mins => greatest(coalesce(a.minutes, 0), 0))) into v_last from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at <= now_ts + interval '1 minute';
  select coalesce(sum(greatest(a.km, 0)), 0), coalesce(sum(greatest(coalesce(a.steps, 0), 0)), 0),
         min(case when a.sport in ('run', 'trail') and a.km >= 1 and a.minutes > 0 and (a.minutes * 60.0 / a.km) between 150 and 1200 then a.minutes * 60.0 / a.km end),
         max(case when a.sport in ('run', 'trail', 'walk', 'hike') then least(40, greatest(coalesce(a.max_kmh, 0),
             case when a.sport in ('run', 'trail') and a.km > 0.3 and a.minutes > 0 then a.km / a.minutes * 60 else 0 end)) end)
    into v_mkm, v_msteps, v_mpace, v_mkmh
    from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at >= m0 and a.start_at <= now_ts + interval '1 minute';

  -- Athleten-Index (Server-Fassung der 4 Säulen, nur verifizierte Aktivitäten)
  select coalesce(sum(greatest(a.km, 0)), 0), coalesce(sum(greatest(coalesce(a.minutes, 0), 0)) / 60.0, 0),
         count(*) filter (where coalesce(a.rpe_effort, 0) >= 7.5 or a.km >= 15 or a.minutes >= 75),
         count(distinct a.sport), count(distinct (a.start_at at time zone 'UTC')::date)
    into km30, hrs30, hard30, sports30, days30
    from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at > now_ts - interval '30 days' and a.start_at <= now_ts + interval '1 minute';
  select count(distinct date_trunc('week', a.start_at at time zone 'UTC')), coalesce(max(greatest(a.km, 0)), 0),
         min(case when a.sport in ('run', 'trail') and a.km >= 5 and a.minutes > 0 and (a.minutes * 60.0 / a.km) between 180 and 540 then a.minutes * 60.0 / a.km end)
    into weeks12, max_km, best_pace
    from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.start_at > now_ts - interval '90 days' and a.start_at <= now_ts + interval '1 minute';
  select case when b.weight_kg > 30 then b.weight_kg else 75 end into bw from public.profile_body b where b.user_id = uid;
  bw := coalesce(bw, 75);
  select coalesce(max((case when least(greatest(coalesce(a.pr_reps, 1), 1), 30) = 1 then a.pr_weight
                            else a.pr_weight * (1 + least(greatest(coalesce(a.pr_reps, 1), 1), 30) / 30.0) end) / bw), 0)
    into best_rel
    from public.activities a
   where a.user_id = uid and a.source <> 'manual' and a.pr_weight > 0 and a.start_at > now_ts - interval '90 days';

  vol := round(least(100, 100 * power(least(1, (km30 + hrs30 * 7.5) / 520.0), 0.72)));
  cons := round(least(100, 60 * least(1, weeks12 / 12.0) + 40 * least(1, days30 / 25.0)));
  dist_pts := case when max_km >= 50 then 100 when max_km >= 42 then 88 when max_km >= 21 then 62 when max_km >= 10 then 36
                   when max_km > 0 then least(32, max_km * 3.2) else 0 end;
  pace_pts := case when best_pace is null then 0 else greatest(0, least(100, (450 - best_pace) / (450 - 215) * 100)) end;
  str_pts := case when best_rel > 0 then least(100, greatest(0, (best_rel - 0.5) / 1.5 * 100)) else 0 end;
  perf := round(greatest(dist_pts, pace_pts, str_pts));
  inten := round(least(100, 76 * least(1, hard30 / 14.0) + 24 * least(1, sports30 / 3.0)));
  raw := round((vol + cons + perf + inten) / 4.0);
  min_p := least(vol, cons, perf, inten);
  if raw >= 88 and weeks12 < 8 then raw := 87;
  elsif raw >= 96 and (min_p < 92 or weeks12 < 10) then raw := 95; end if;
  computed := case when raw >= 96 then 'apex' when raw >= 88 then 'obsidian' when raw >= 75 then 'titan' when raw >= 60 then 'platin'
                   when raw >= 40 then 'gold' when raw >= 20 then 'silber' else 'bronze' end;

  select p.highest_tier into cur from public.profiles p where p.id = uid;
  if not reset_tier and cur is not null and array_position(tiers, cur) > array_position(tiers, computed) then computed := cur; end if;

  update public.profiles p set
    week_km = least(round(v_week, 1), 2000), last_workout_at = v_last, highest_tier = computed,
    month_key = to_char(now_ts at time zone 'Europe/Berlin', 'YYYY-MM'), month_km = least(round(v_mkm, 1), 20000),
    month_steps = least(v_msteps, 50000000), month_best_pace = case when v_mpace is null then null else round(v_mpace) end,
    month_max_kmh = least(round(coalesce(v_mkmh, 0), 1), 120)
  where p.id = uid;
end;
$$;
revoke all on function private.recalc_profile_stats(uuid, boolean) from public, anon, authenticated;

-- 4) Trigger: jede Änderung an activities rechnet das Profil neu
create or replace function private.activities_recalc()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform private.recalc_profile_stats(old.user_id); end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.user_id is distinct from old.user_id) then perform private.recalc_profile_stats(new.user_id); end if;
  return null;
end;
$$;
drop trigger if exists activities_recalc on public.activities;
create trigger activities_recalc after insert or update or delete on public.activities
  for each row execute function private.activities_recalc();

-- 5) Wochenfenster altert ohne neue Aktivität: der Client darf die EIGENEN Werte neu rechnen lassen
create or replace function public.refresh_my_stats()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then return; end if;
  perform private.recalc_profile_stats((select auth.uid()));
end;
$$;
revoke all on function public.refresh_my_stats() from public, anon;
grant execute on function public.refresh_my_stats() to authenticated;

-- 6) Pacts: nur echte Aktivitäten zählen
create or replace function public.pact_progress(pid uuid)
returns table (user_id uuid, sessions integer, km numeric, steps bigint)
language sql stable security definer set search_path = ''
as $$
  select u.id, count(a.*)::int, coalesce(round(sum(a.km)::numeric, 2), 0), coalesce(sum(a.steps), 0)::bigint
  from public.pacts p
  cross join lateral (values (p.creator_id), (p.opponent_id)) as u(id)
  left join public.activities a on a.user_id = u.id and a.source <> 'manual' and a.start_at >= p.starts_at and a.start_at < p.ends_at
  where p.id = pid and p.status in ('active', 'completed')
    and (select auth.uid()) in (p.creator_id, p.opponent_id)
  group by u.id;
$$;
revoke all on function public.pact_progress(uuid) from public, anon;
grant execute on function public.pact_progress(uuid) to authenticated;

create or replace function public.public_pacts()
returns table (
  pact_id uuid, title text, target_type text, target_value numeric, stake text, starts_at timestamptz, ends_at timestamptz,
  subject_id uuid, subject_name text, subject_photo text, sessions integer, km numeric, steps bigint
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.title, p.target_type, p.target_value, p.stake, p.starts_at, p.ends_at,
         u.id, coalesce(nullif(split_part(btrim(pr.name), ' ', 1), ''), 'Athlet:in')::text, pr.photos[1],
         count(a.*)::int, coalesce(round(sum(a.km)::numeric, 2), 0), coalesce(sum(a.steps), 0)::bigint
  from public.pacts p
  cross join lateral (values (p.creator_id), (p.opponent_id)) as u(id)
  join public.profiles pr on pr.id = u.id
  left join public.activities a on a.user_id = u.id and a.source <> 'manual' and a.start_at >= p.starts_at and a.start_at < least(p.ends_at, now())
  where (select auth.uid()) is not null
    and p.is_public and p.status = 'active' and p.ends_at > now()
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = (select auth.uid()))
    )
  group by p.id, u.id, pr.name, pr.photos
  order by p.ends_at asc
  limit 40;
$$;
revoke all on function public.public_pacts() from public, anon;
grant execute on function public.public_pacts() to authenticated;

-- 7) Puls auf bestehendes Like: eigene Like-Notiz einmalig nachtragen (nur wenn noch keine Notiz da ist)
create or replace function public.upgrade_like_note(peer uuid, note text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare n int;
begin
  if (select auth.uid()) is null or peer is null or note is null or length(btrim(note)) = 0 then return false; end if;
  update public.likes l set note = left(btrim(note), 500)
   where l.liker_id = (select auth.uid()) and l.liked_id = peer and (l.note is null or l.note not like '⚡ Puls%');
  get diagnostics n = row_count;
  return n > 0;
end;
$$;
revoke all on function public.upgrade_like_note(uuid, text) from public, anon;
grant execute on function public.upgrade_like_note(uuid, text) to authenticated;

-- 8) Einmaliger Backfill: alle Profile aus echten Aktivitäten neu rechnen (Rang wird zurückgesetzt)
do $$
declare r record;
begin
  for r in select id from public.profiles loop
    perform private.recalc_profile_stats(r.id, true);
  end loop;
end;
$$;
