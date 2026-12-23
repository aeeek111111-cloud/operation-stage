-- Orcaloo · Enthüllen per Knopf und persönliche Icebreaker
-- 1. Enthüllt wird, wenn beide „Ich will wissen, wer es ist“ gedrückt und ihr Wochenziel geschafft haben. Eine Antwort ist keine Pflicht mehr.
-- 2. Wer will, zieht eine Frage, die zu den echten Workouts der beiden passt. Sie sagt „einer von euch“, nie, wer es ist.
-- Mehrfach ausführbar. Löscht nichts.
begin;
alter table public.seconds add column if not exists want_a boolean not null default false, add column if not exists want_b boolean not null default false, add column if not exists ice text;
-- Wer nach der alten Regel geantwortet hat, wollte die Enthüllung
update public.seconds set want_a = want_a or answer_a is not null, want_b = want_b or answer_b is not null where state = 'live' and ice is null;

create or replace function private.ice_text(a uuid, b uuid, nicht text)
returns text language sql volatile security definer set search_path = ''
as $ice$
  with h as (select h.user_id u, h.sport, h.minutes m, h.effort e, h.started_at von, h.started_at + h.minutes * interval '1 minute' bis, h.started_at at time zone 'Europe/Berlin' t
               from public.hours h where h.user_id in (a, b) and h.minutes >= 20 and h.started_at > now() - interval '28 days'),
  s as (select u, avg((extract(hour from t) < 10)::int) > 0.5 frueh, avg((extract(hour from t) >= 17)::int) > 0.5 spaet, avg(m) dauer, avg(e) muehe, bool_or(extract(isodow from t) = 7) so,
               bool_or(sport in ('run', 'trail')) lauf, bool_or(sport = 'strength') kraft from h group by u),
  k(f, gut) as (select v.* from s x, s y, lateral (values
    ('Ihr habt schon mal zur selben Zeit trainiert, ohne es zu wissen. Was lief da auf deinen Ohren?', exists (select 1 from h p, h q where p.u = a and q.u = b and p.von < q.bis and q.von < p.bis)),
    ('Einer von euch trainiert morgens, einer abends. Wer von euch ist normal?', (x.frueh and y.spaet) or (y.frueh and x.spaet)),
    ('Ihr trainiert beide früh. Wie oft drückst du vorher auf Schlummern?', x.frueh and y.frueh),
    ('Ihr trainiert beide abends. Was ist deine beste Ausrede, wenn das Sofa ruft?', x.spaet and y.spaet),
    ('Einer von euch läuft, einer hebt. Wie lange hältst du im Sport des anderen durch?', (x.lauf and not x.kraft and y.kraft and not y.lauf) or (y.lauf and not y.kraft and x.kraft and not x.lauf)),
    ('Ihr lauft beide. Welchen peinlichen Song hörst du beim Laufen?', x.lauf and y.lauf),
    ('Ihr macht beide Kraft. Welche Übung lässt du heimlich immer aus?', x.kraft and y.kraft),
    ('Ihr trainiert beide auch sonntags. Was lässt du dafür sausen?', x.so and y.so),
    ('Einer von euch trainiert lang, einer kurz. Quatschst du viel oder ziehst du durch?', greatest(x.dauer, y.dauer) > 1.5 * least(x.dauer, y.dauer)),
    ('Ihr gebt beide fast immer alles. Wann hast du beim Sport zuletzt laut geflucht?', x.muehe >= 7.5 and y.muehe >= 7.5)) v(f, gut) where x.u = a and y.u = b)
  select f from (select f, 0 r from k where gut union all select unnest(array['Welcher peinliche Song läuft bei dir beim Training?', 'Was ist dir beim Sport passiert, das hoffentlich keiner gesehen hat?', 'Was ist deine beste Ausrede, um nicht zu trainieren?']), 1) z
   where f is distinct from nicht order by r, random() limit 1
$ice$;

create or replace function public.want_second(p_id uuid, p_an boolean)
returns void language plpgsql security definer set search_path = ''
as $want$
declare me uuid := auth.uid();
begin
  update public.seconds set want_a = case when user_a = me then p_an is true else want_a end, want_b = case when user_b = me then p_an is true else want_b end where id = p_id and me in (user_a, user_b) and state = 'live' and ends_at > now();
  if not found then raise exception 'second gone' using errcode = 'P0002'; end if;
end $want$;

-- Beide sehen dieselbe Frage. Eine andere gibt es nur, solange noch keiner geantwortet hat.
create or replace function public.ice_second(p_id uuid, p_neu boolean default false)
returns void language plpgsql security definer set search_path = ''
as $zieh$
declare me uuid := auth.uid(); p public.seconds; fest boolean;
begin
  p := (select s from public.seconds s where s.id = p_id and me in (s.user_a, s.user_b) and s.state = 'live' and s.ends_at > now() for update);
  if p.id is null then raise exception 'second gone' using errcode = 'P0002'; end if;
  fest := p.answer_a is not null or p.answer_b is not null;
  if p.ice is null or (p_neu and not fest) then update public.seconds set ice = case when fest then private.second_question(p.question) else private.ice_text(p.user_a, p.user_b, p.ice) end where id = p_id; end if;
end $zieh$;

create or replace function private.second_finish(pid uuid)
returns void language plpgsql security definer set search_path = ''
as $ende$
declare p public.seconds; a boolean; b boolean; auf boolean;
begin
  p := (select s from public.seconds s where s.id = pid and s.state = 'live' and s.ends_at <= now() for update);
  if p.id is null then return; end if;
  a := (private.echt_span(p.user_a, p.started_at, p.ends_at)).units >= p.word_a; b := (private.echt_span(p.user_b, p.started_at, p.ends_at)).units >= p.word_b;
  auf := a and b and (p.invited or (p.want_a and p.want_b));
  update public.seconds set state = 'done', kept_a = a, kept_b = b, opened_at = case when auf then now() end, answer_a = case when auf then answer_a end, answer_b = case when auf then answer_b end,
    ice = case when auf then coalesce(p.ice, case when p.answer_a is not null or p.answer_b is not null then private.second_question(p.question) else private.ice_text(p.user_a, p.user_b, null) end) end where id = pid;
end $ende$;

do $umbau$
declare d text;
begin
  d := pg_get_functiondef('public.my_second()'::regprocedure);
  if position('want_a' in d) = 0 then
    d := replace(d, $a$alt := case when p.user_a = me$a$, $a$alt := case when p.ice is not null then null when p.user_a = me$a$);
    d := replace(d, $a$'laeuft', exists ($a$, $a$'will', case when p.user_a = me then p.want_a else p.want_b end, 'ice', p.ice, 'laeuft', exists ($a$);
    d := replace(d, $a$'gefragt', case when l.user_a$a$, $a$'ice', case when l.opened_at > now() - interval '7 days' then l.ice end, 'gefragt', case when l.user_a$a$);
    if (length(d) - length(replace(d, '.ice', ''))) <> 12 then raise exception 'my_second passt nicht'; end if;
    execute d;
  end if;
  d := pg_get_functiondef('private.tidy()'::regprocedure);
  if position('ice' in d) = 0 then
    d := replace(d, $a$answer_b = null where opened_at < now() - interval '7 days' and (answer_a$a$, $a$answer_b = null, ice = null where opened_at < now() - interval '7 days' and (ice is not null or answer_a$a$);
    if position('ice' in d) = 0 then raise exception 'tidy passt nicht'; end if;
    execute d;
  end if;
end $umbau$;

revoke all on function private.ice_text(uuid, uuid, text), private.second_finish(uuid), public.want_second(uuid, boolean), public.ice_second(uuid, boolean) from public, anon, authenticated;
grant execute on function public.want_second(uuid, boolean), public.ice_second(uuid, boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Fertig: Enthüllen und Icebreaker' as ergebnis;
