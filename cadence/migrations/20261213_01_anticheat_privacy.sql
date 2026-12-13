-- ── 14. APEX Sprint 1: Anti-Cheat-Rate-Limit, Revier-Privacy, Wohnort-Grobkoordinaten ──
-- Nicht-destruktiv: legt nur Tabellen/Indizes/Trigger an und ersetzt Funktionen mit gleicher Signatur.
-- Idempotent: mehrfach ausführbar.

-- 1) Claim-Protokoll: nur für das Rate-Limit (keine Positionen, 48 h Aufbewahrung)
create table if not exists public.territory_claim_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  hex_id text not null,
  created_at timestamptz not null default now()
);
create index if not exists territory_claim_log_user_time_idx on public.territory_claim_log (user_id, created_at desc);
alter table public.territory_claim_log enable row level security;
revoke all on table public.territory_claim_log from anon, authenticated;
grant select on table public.territory_claim_log to authenticated;
drop policy if exists "territory_claim_log_select_own" on public.territory_claim_log;
create policy "territory_claim_log_select_own" on public.territory_claim_log for select to authenticated using (user_id = (select auth.uid()));

-- 2) Revier-Verluste: Grundlage für die Revier-Wache („2 Reviere verloren“), 30 Tage Aufbewahrung
create table if not exists public.territory_losses (
  id bigint generated always as identity primary key,
  hex_id text not null,
  loser_id uuid not null references public.profiles (id) on delete cascade,
  taker_id uuid references public.profiles (id) on delete set null,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);
create index if not exists territory_losses_loser_idx on public.territory_losses (loser_id, created_at desc);
create index if not exists territory_losses_taker_idx on public.territory_losses (taker_id);
alter table public.territory_losses enable row level security;
revoke all on table public.territory_losses from anon, authenticated;
grant select (id, hex_id, lat, lng, created_at, loser_id) on table public.territory_losses to authenticated;
drop policy if exists "territory_losses_select_own" on public.territory_losses;
create policy "territory_losses_select_own" on public.territory_losses for select to authenticated using (loser_id = (select auth.uid()));

-- 3) claim_territory gehärtet:
--    · Rate-Limit 120 Felder/Stunde, 400/Tag (eine Einheit liefert höchstens 40)
--    · speichert den serverseitig berechneten Hex-Mittelpunkt statt der Client-Position
--    · protokolliert Eroberungen für die Revier-Wache
--    · gibt Besitzer-ID & Namen fremder Felder nur an Freund:innen zurück (vorher: an alle)
create or replace function public.claim_territory(
  p_hex_id text, p_q integer, p_r integer, p_lat double precision, p_lng double precision, p_points numeric, p_sport text default 'run'
) returns public.territories
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid(); v_name text; v_pts numeric := greatest(1, least(coalesce(p_points, 1), 50));
  v_x double precision; v_y double precision; v_qf double precision; v_rf double precision; v_sf double precision;
  v_q integer; v_r integer; v_s integer; v_hex text; v_sport text := left(coalesce(nullif(p_sport, ''), 'run'), 24);
  v_clat double precision; v_clng double precision;
  v_cur public.territories; v_res public.territories;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_lat is null or p_lng is null or p_lat not between -85 and 85 or p_lng not between -180 and 180 then raise exception 'invalid position'; end if;
  if (select count(*) from public.territory_claim_log l where l.user_id = v_uid and l.created_at > now() - interval '1 hour') >= 120
     or (select count(*) from public.territory_claim_log l where l.user_id = v_uid and l.created_at > now() - interval '24 hours') >= 400 then
    raise exception 'claim rate limit';
  end if;
  -- Hex-Zelle serverseitig aus der Position (identisch zu latLngToHex in der App)
  v_x := radians(p_lng) * 6378137; v_y := ln(tan(pi() / 4 + radians(p_lat) / 2)) * 6378137;
  v_qf := (sqrt(3) / 3 * v_x - v_y / 3) / 350; v_rf := (2.0 / 3 * v_y) / 350; v_sf := -v_qf - v_rf;
  v_q := round(v_qf); v_r := round(v_rf); v_s := round(v_sf);
  if abs(v_q - v_qf) > abs(v_r - v_rf) and abs(v_q - v_qf) > abs(v_s - v_sf) then v_q := -v_r - v_s;
  elsif abs(v_r - v_rf) > abs(v_s - v_sf) then v_r := -v_q - v_s; end if;
  v_hex := v_q || ':' || v_r;
  if v_hex <> p_hex_id or v_q <> p_q or v_r <> p_r then raise exception 'hex mismatch'; end if;
  -- Mittelpunkt der Zelle (identisch zu hexCenter in der App): nie die rohe Position speichern
  v_clng := degrees(350 * (sqrt(3) * v_q + sqrt(3) / 2 * v_r) / 6378137);
  v_clat := degrees(2 * atan(exp(350 * 1.5 * v_r / 6378137)) - pi() / 2);
  insert into public.territory_claim_log (user_id, hex_id) values (v_uid, v_hex);
  delete from public.territory_claim_log where user_id = v_uid and created_at < now() - interval '48 hours';
  select coalesce(nullif(name, ''), username, 'Athlet') into v_name from public.profiles where id = v_uid;
  select * into v_cur from public.territories where hex_id = v_hex for update;
  if not found then
    insert into public.territories (hex_id, q, r, lat, lng, owner_id, owner_name, sport, score, takeovers, updated_at)
    values (v_hex, v_q, v_r, v_clat, v_clng, v_uid, left(coalesce(v_name, 'Athlet'), 60), v_sport, v_pts, 0, now())
    on conflict (hex_id) do nothing returning * into v_res;
    if v_res.hex_id is null then select * into v_res from public.territories where hex_id = v_hex; end if;
  elsif v_cur.owner_id = v_uid then
    update public.territories set score = least(v_cur.score + v_pts, 100000), sport = v_sport, owner_name = left(coalesce(v_name, v_cur.owner_name), 60),
      lat = v_clat, lng = v_clng, updated_at = now()
    where hex_id = v_hex returning * into v_res;
  elsif v_pts > v_cur.score or v_cur.updated_at < now() - interval '14 days' or v_cur.owner_id is null then
    update public.territories set owner_id = v_uid, owner_name = left(coalesce(v_name, 'Athlet'), 60), sport = v_sport, score = v_pts,
      takeovers = v_cur.takeovers + 1, lat = v_clat, lng = v_clng, updated_at = now()
    where hex_id = v_hex returning * into v_res;
    if v_cur.owner_id is not null then
      insert into public.territory_losses (hex_id, loser_id, taker_id, lat, lng) values (v_hex, v_cur.owner_id, v_uid, v_clat, v_clng);
      delete from public.territory_losses where loser_id = v_cur.owner_id and created_at < now() - interval '30 days';
    end if;
  else
    v_res := v_cur;
  end if;
  if v_res.owner_id is distinct from v_uid and not coalesce(private.are_friends(v_uid, v_res.owner_id), false) then
    v_res.owner_id := null; v_res.owner_name := '';
  end if;
  return v_res;
end;
$$;
revoke all on function public.claim_territory(text, integer, integer, double precision, double precision, numeric, text) from public, anon;
grant execute on function public.claim_territory(text, integer, integer, double precision, double precision, numeric, text) to authenticated;

-- 4) Profil-Standort serverseitig auf ~1 km runden (die App rundet bereits; schützt auch vor manipulierten Clients)
create or replace function private.profiles_coarse_location() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.lat is not null then new.lat := round(new.lat::numeric, 2)::double precision; end if;
  if new.lng is not null then new.lng := round(new.lng::numeric, 2)::double precision; end if;
  return new;
end;
$$;
drop trigger if exists profiles_coarse_location on public.profiles;
create trigger profiles_coarse_location before insert or update of lat, lng on public.profiles
  for each row execute function private.profiles_coarse_location();

-- 5) Performance-Advisor: Fremdschlüssel ohne Index
create index if not exists reports_reporter_idx on public.reports (reporter_id);

notify pgrst, 'reload schema';
