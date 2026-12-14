-- 20261214_03 · Pre-Beta-Lockdown
-- „Echter Mensch“-Status ist nicht mehr per Profil-Upsert schreibbar.
-- Der Client setzt ihn nur noch über die RPC confirm_human_selfie(): einmalig, nur fürs eigene Konto,
-- nie zurück auf false, mit Zeitstempel. Hinweis: Die Selfie-Prüfung selbst läuft weiterhin auf dem Gerät
-- (Selfie verlässt das Gerät nicht) – der Server erzwingt Einweg-Setzen + Audit-Zeitstempel, keine Liveness.

alter table public.profiles add column if not exists human_verified_at timestamptz;

-- 1) Direkte Schreibrechte auf die Spalte entziehen (Spalten-Grants aus 20261214_02)
revoke insert (is_human_verified), update (is_human_verified) on table public.profiles from authenticated;
revoke insert, update on table public.profiles from anon;

-- 2) Einweg-RPC für die Selfie-Verifizierung
create or replace function public.confirm_human_selfie()
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  update public.profiles
     set is_human_verified = true, human_verified_at = coalesce(human_verified_at, now())
   where id = me and coalesce(cardinality(photos), 0) > 0;
  return found;
end $$;
revoke all on function public.confirm_human_selfie() from public, anon;
grant execute on function public.confirm_human_selfie() to authenticated;
