-- Zwei Luecken: Workouts in der Zukunft werden nicht gespeichert, erfundene Sportarten werden zu 'other'.
-- Laeuft zuerst (aa_). Zeile ueberspringen statt Fehler, damit der Abgleich der uebrigen Workouts weiterlaeuft.
create or replace function private.activity_echt() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.start_at > now() + interval '2 days' then return null; end if;
  if new.sport not in ('run','trail','walk','hike','bike','swim','row','hybrid','strength','climb','yoga','martial','football','basketball','volleyball','tennis','other') then new.sport := 'other'; end if;
  return new;
end $$;
revoke all on function private.activity_echt() from public, anon, authenticated;
drop trigger if exists activities_aa_echt on public.activities;
create trigger activities_aa_echt before insert or update of sport, start_at on public.activities for each row execute function private.activity_echt();
