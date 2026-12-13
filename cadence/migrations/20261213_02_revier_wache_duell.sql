-- ── 15. APEX Sprint 4: Revier-Wache & Duell-Link ──────────────────────────────
-- Nicht-destruktiv und idempotent. Setzt 20261213_01_anticheat_privacy.sql voraus (territory_losses).

-- 1) Revier-Wache: eigene Reviere, bald angreifbare Felder (14-Tage-Verfall) und Verluste der letzten 7 Tage
create or replace function public.territory_watch()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'held', (select count(*) from public.territories t where t.owner_id = auth.uid()),
    'fading', (select count(*) from public.territories t where t.owner_id = auth.uid() and t.updated_at < now() - interval '11 days'),
    'next_fade', (select min(t.updated_at) + interval '14 days' from public.territories t where t.owner_id = auth.uid()),
    'weakest', (select coalesce(jsonb_agg(jsonb_build_object('hex_id', x.hex_id, 'lat', x.lat, 'lng', x.lng, 'score', x.score, 'fades_at', x.updated_at + interval '14 days') order by x.updated_at), '[]'::jsonb)
                from (select t.hex_id, t.lat, t.lng, t.score, t.updated_at from public.territories t where t.owner_id = auth.uid() order by t.updated_at asc limit 3) x),
    'lost_7d', (select count(*) from public.territory_losses l where l.loser_id = auth.uid() and l.created_at > now() - interval '7 days'),
    'last_loss', (select jsonb_build_object('at', l.created_at, 'lat', l.lat, 'lng', l.lng,
                    'by', case when l.taker_id is not null and private.are_friends(auth.uid(), l.taker_id)
                               then (select coalesce(nullif(p.name, ''), p.username, '') from public.profiles p where p.id = l.taker_id) else '' end)
                  from public.territory_losses l where l.loser_id = auth.uid() and l.created_at > now() - interval '7 days'
                  order by l.created_at desc limit 1)
  )
  where auth.uid() is not null;
$$;
revoke all on function public.territory_watch() from public, anon;
grant execute on function public.territory_watch() to authenticated;
create index if not exists territories_owner_time_idx on public.territories (owner_id, updated_at);

-- 2) Duell-Link: Pact-Einladung per Link an Menschen, die (noch) nicht befreundet sind
create table if not exists public.duel_invites (
  code text primary key check (code ~ '^[a-f0-9]{12}$'),
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  target_type text not null default 'sessions' check (target_type in ('sessions', 'km', 'steps')),
  target_value numeric not null check (target_value > 0 and target_value <= 1000000),
  stake text not null check (char_length(stake) between 1 and 80),
  days integer not null default 7 check (days between 1 and 31),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  redeemed_by uuid references public.profiles (id) on delete set null,
  redeemed_at timestamptz,
  pact_id uuid references public.pacts (id) on delete set null
);
create index if not exists duel_invites_inviter_idx on public.duel_invites (inviter_id, created_at desc);
create index if not exists duel_invites_redeemed_by_idx on public.duel_invites (redeemed_by);
create index if not exists duel_invites_pact_idx on public.duel_invites (pact_id);
alter table public.duel_invites enable row level security;
revoke all on table public.duel_invites from anon, authenticated;
grant select, delete on table public.duel_invites to authenticated;
drop policy if exists "duel_invites_select_own" on public.duel_invites;
create policy "duel_invites_select_own" on public.duel_invites for select to authenticated
  using (inviter_id = (select auth.uid()) or redeemed_by = (select auth.uid()));
drop policy if exists "duel_invites_delete_own" on public.duel_invites;
create policy "duel_invites_delete_own" on public.duel_invites for delete to authenticated using (inviter_id = (select auth.uid()));

-- Einladung anlegen (max. 20 pro 24 h), liefert den 12-stelligen Code
create or replace function public.create_duel_invite(p_title text, p_target_type text, p_target_value numeric, p_stake text, p_days integer default 7)
returns text
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_code text;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if (select count(*) from public.duel_invites d where d.inviter_id = v_uid and d.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'invite rate limit';
  end if;
  v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into public.duel_invites (code, inviter_id, title, target_type, target_value, stake, days)
  values (v_code, v_uid, left(btrim(coalesce(p_title, '')), 80), p_target_type, p_target_value, left(btrim(coalesce(p_stake, '')), 80),
          greatest(1, least(coalesce(p_days, 7), 31)));
  return v_code;
end;
$$;
revoke all on function public.create_duel_invite(text, text, numeric, text, integer) from public, anon;
grant execute on function public.create_duel_invite(text, text, numeric, text, integer) to authenticated;

-- Vorschau für die eingeladene Person (Code = Geheimnis mit 48 Bit; gesperrte Paare sehen nichts)
create or replace function public.duel_invite_preview(p_code text)
returns table (title text, target_type text, target_value numeric, stake text, days integer, inviter_name text, expired boolean, used boolean, own boolean)
language sql stable security definer set search_path = ''
as $$
  select d.title, d.target_type, d.target_value, d.stake, d.days,
         coalesce(nullif(p.name, ''), p.username, 'Athlet'),
         d.expires_at < now(), d.redeemed_by is not null, d.inviter_id = auth.uid()
  from public.duel_invites d
  join public.profiles p on p.id = d.inviter_id
  where auth.uid() is not null
    and d.code = lower(btrim(p_code))
    and not private.is_blocked(d.inviter_id, auth.uid());
$$;
revoke all on function public.duel_invite_preview(text) from public, anon;
grant execute on function public.duel_invite_preview(text) to authenticated;

-- Annehmen: macht beide zu Freund:innen und startet den Pact sofort (die Annahme ist die Zustimmung beider Seiten)
create or replace function public.redeem_duel_invite(p_code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_inv public.duel_invites; v_pact uuid;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_inv from public.duel_invites where code = lower(btrim(p_code)) for update;
  if not found or private.is_blocked(v_inv.inviter_id, v_uid) then raise exception 'invite not found'; end if;
  if v_inv.redeemed_by is not null then
    if v_inv.redeemed_by = v_uid then return v_inv.pact_id; end if;
    raise exception 'invite already used';
  end if;
  if v_inv.expires_at < now() then raise exception 'invite expired'; end if;
  if v_inv.inviter_id = v_uid then raise exception 'own invite'; end if;
  update public.friendships set status = 'accepted'
   where least(requester_id, addressee_id) = least(v_inv.inviter_id, v_uid)
     and greatest(requester_id, addressee_id) = greatest(v_inv.inviter_id, v_uid);
  if not found then
    insert into public.friendships (requester_id, addressee_id, status) values (v_inv.inviter_id, v_uid, 'accepted');
  end if;
  insert into public.pacts (creator_id, opponent_id, title, target_type, target_value, stake, status, starts_at, ends_at)
  values (v_inv.inviter_id, v_uid, v_inv.title, v_inv.target_type, v_inv.target_value, v_inv.stake, 'active', now(), now() + make_interval(days => v_inv.days))
  returning id into v_pact;
  update public.duel_invites set redeemed_by = v_uid, redeemed_at = now(), pact_id = v_pact where code = v_inv.code;
  return v_pact;
end;
$$;
revoke all on function public.redeem_duel_invite(text) from public, anon;
grant execute on function public.redeem_duel_invite(text) to authenticated;

notify pgrst, 'reload schema';
