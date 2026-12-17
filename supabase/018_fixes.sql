-- =====================================================================
-- 018: Challenges zählen gleich wie die App
--  - Ein Feld gilt als gefüllt, wenn der normale Sticker ODER seine Gold-Variante darüber klebt
--  - «Halbes Album» = Hälfte aller Album-Sticker (aufgerundet), «Album komplett» = alle
--  - «Ein Team komplett» und Abzeichen zählen auch U18 und Herren
-- =====================================================================
create or replace function private.slot_filled(uid uuid, i int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_stickers u where u.user_id = uid and u.count > 0 and u.pasted
                   and (u.sticker_id = i or (u.sticker_id = 1000 + i and not u.gold_page)))
$$;

create or replace function private.filled_count(uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(distinct case when u.sticker_id > 1000 then u.sticker_id - 1000 else u.sticker_id end)::int
  from public.user_stickers u
  where u.user_id = uid and u.count > 0 and u.pasted
    and (private.is_album(u.sticker_id) or (u.sticker_id > 1000 and private.is_album(u.sticker_id - 1000) and not u.gold_page))
$$;

create or replace function private.section_done(uid uuid, a int, b int) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.stickers k where k.id between a and b and private.is_album(k.id)
                       and not private.slot_filled(uid, k.id))
$$;

create or replace function public.claim_challenge(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; n int; ok boolean := false; reward int;
        sec public.sections; total int := private.album_count();
begin
  s := private.daily(uid);
  if p_id = any(s.claimed) then raise exception 'schon_abgeholt'; end if;
  n := private.filled_count(uid);
  case p_id
    when 'first-pack' then ok := s.opened >= 1; reward := 50;
    when 'paste-10'   then ok := n >= 10; reward := 100;
    when 'half'       then ok := n >= ceil(total / 2.0); reward := 300;
    when 'complete'   then ok := n >= total; reward := 1000;
    when 'streak-7'   then ok := s.streak >= 7; reward := 150;
    when 'dream-team' then ok := 0 <> all(s.dream_team); reward := 50;
    when 'team-complete' then
      reward := 150;
      ok := exists (select 1 from public.sections x where (x.idx between 1 and 9 or x.idx in (11, 12))
                      and private.section_done(uid, x.first_no, x.last_no));
    else
      if p_id like 'badge-%' then
        select * into sec from public.sections where id = substr(p_id, 7);
        if not found then raise exception 'unbekannt'; end if;
        reward := 50;
        ok := private.section_done(uid, sec.first_no, sec.last_no);
      else
        raise exception 'unbekannt';
      end if;
  end case;
  if not ok then raise exception 'noch_nicht_erreicht'; end if;
  update public.user_state set claimed = claimed || p_id, bonus_xp = bonus_xp + reward where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('reward', reward, 'xp', true);
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.claim_challenge(text) from public, anon;
grant execute on function public.claim_challenge(text) to authenticated;
