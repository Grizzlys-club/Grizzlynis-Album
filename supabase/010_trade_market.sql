-- =====================================================================
--  010: Tausch-Partner besser finden
--  - zählt jetzt auch Spezial-, Event- und Camp-Sticker (nicht Raphael 1/2000)
--  - schneller: alle Daten in einem Durchgang statt pro Mitglied mehrfach
-- =====================================================================
create or replace function public.trade_market() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((
    with tradeable as (select id from public.stickers where kind <> 'oneofone'),
    mine_have as (select sticker_id from public.user_stickers where user_id = uid and count > 0),
    mine_dbl  as (select sticker_id from public.user_stickers where user_id = uid and count >= 2 and sticker_id in (select id from tradeable)),
    others as (select p.id, p.display_name, p.team from public.profiles p where p.status = 'approved' and p.id <> uid),
    their_dbl as (
      select u.user_id, u.sticker_id from public.user_stickers u
      join others o on o.id = u.user_id
      where u.count >= 2 and u.sticker_id in (select id from tradeable)
        and u.sticker_id not in (select sticker_id from mine_have)),
    i_give as (
      select o.id as user_id, m.sticker_id from others o cross join mine_dbl m
      where not exists (select 1 from public.user_stickers x where x.user_id = o.id and x.sticker_id = m.sticker_id and x.count > 0)),
    z as (
      select o.id, o.display_name as name, o.team,
        coalesce((select jsonb_agg(t.sticker_id order by t.sticker_id) from their_dbl t where t.user_id = o.id), '[]') as they_have,
        coalesce((select jsonb_agg(g.sticker_id order by g.sticker_id) from i_give g where g.user_id = o.id), '[]') as i_have
      from others o)
    select jsonb_agg(jsonb_build_object('id', z.id, 'name', z.name, 'team', z.team, 'they_have', z.they_have, 'i_have', z.i_have,
             'score', least(jsonb_array_length(z.they_have), jsonb_array_length(z.i_have)) * 100 + jsonb_array_length(z.they_have))
           order by least(jsonb_array_length(z.they_have), jsonb_array_length(z.i_have)) desc, jsonb_array_length(z.they_have) desc, z.name)
    from z where jsonb_array_length(z.they_have) > 0 or jsonb_array_length(z.i_have) > 0), '[]'::jsonb);
end $$;

revoke execute on function public.trade_market() from public, anon;
grant execute on function public.trade_market() to authenticated;
