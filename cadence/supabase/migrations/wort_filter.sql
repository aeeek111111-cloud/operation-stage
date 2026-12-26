-- Schlimme Beleidigungen und Drohungen werden zu ***. Mehrfach ausfuehrbar.
begin;
create or replace function private.sauber(t text)
returns text language sql immutable set search_path = ''
as $s$
  select regexp_replace(t, '\y(huren(s(ö|oe)hne|kind)\w*|hurensohn\w*|nutte\w*|schlampe\w*|fotze\w*|missgeburt\w*|spast(i|is|en)?|mongo(s|loide?r?)?|schwuchtel\w*|kanake\w*|neger\w*|zigeuner\w*|judensau\w*|vergas(t|en) \w+|(sieg )?heil hitler|sieg heil|bring(e)? dich um|t(ö|oe)te dich|kill yourself|kys|nigg(er|a)s?|faggots?|fags?|retards?|trann(y|ies)|kikes?|cunts?|whores?|sluts?|rape you|encul(é|e)s?|fils de pute|putes?|salopes?|n(è|e)gres?|p(é|e)d(é|ale)s?|orospu\w*|siktir\w*|amk|ibne)\y', '***', 'gi')
$s$;

create or replace function private.worte()
returns trigger language plpgsql security definer set search_path = ''
as $w$
declare k text; a text; b text;
begin
  foreach k in array tg_argv loop
    a := to_jsonb(new) ->> k; b := private.sauber(a);
    if a is distinct from b then
      if k = 'username' then raise exception 'username taken' using errcode = '23505'; end if;
      if jsonb_typeof(to_jsonb(new) -> k) = 'string' then new := jsonb_populate_record(new, jsonb_build_object(k, b)); else new := jsonb_populate_record(new, jsonb_build_object(k, b::jsonb)); end if;
    end if;
  end loop;
  return new;
end $w$;
revoke all on function private.sauber(text), private.worte() from public, anon, authenticated;

do $t$
declare r record;
begin
  for r in select * from (values ('messages', 'body'), ('profiles', 'name,username,prompts,goal'), ('sessions', 'title,description,place'), ('pacts', 'title,stake'), ('duel_invites', 'title,stake'),
    ('week_pacts', 'stake'), ('pact_comments', 'body'), ('likes', 'note'), ('dating_profiles', 'prompts'), ('clubs', 'name,description'), ('halves', 'title,place')) v(tab, sp) loop
    execute format('drop trigger if exists aa_worte on public.%I', r.tab);
    execute format('create trigger aa_worte before insert or update of %s on public.%I for each row execute function private.worte(%s)', r.sp, r.tab, (select string_agg(quote_literal(x), ',') from unnest(string_to_array(r.sp, ',')) x));
  end loop;
end $t$;
commit;
select 'Fertig: Date oeffnet mit genug Leuten, Wortfilter an' as ergebnis;
