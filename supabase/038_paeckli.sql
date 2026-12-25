-- 038: Normale Päckli wieder im Shop: 1 Päckli 100, 3 Päckli 270, höchstens 5 Päckli pro Tag und Mitglied. Idempotent.
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;
insert into private.app_settings(key, value) values ('shop_packs_day', '5') on conflict (key) do nothing;
insert into public.shop_items(id, cat, name, price, sort) values ('item:paeckli3', 'item', '3 Päckli', 270, 1) on conflict (id) do nothing;
update public.shop_items set name = '1 Päckli', price = 100, sort = 0, active = true where id = 'item:paeckli';
update public.shop_items set sort = 2 where id = 'item:super';
update public.shop_items set sort = 3 where id = 'item:rad';

-- Wie viele Päckli darf dieses Mitglied heute noch kaufen?
create or replace function private.packs_left(uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select greatest(0, private.num('shop_packs_day') - coalesce((select sum(case ref when 'item:paeckli3' then 3 else 1 end) from public.coin_log
    where user_id = uid and reason = 'shop' and ref in ('item:paeckli', 'item:paeckli3') and at >= private.day_at(private.today(), 0)), 0))::int
$$;

select private.patch('public.shop_buy(text)', $a$  perform private.move_coins(uid, -price, 'shop', p_item);$a$, $a$  x := case p_item when 'item:paeckli' then 1 when 'item:paeckli3' then 3 else 0 end;
  if x > 0 and private.packs_left(uid) < x then raise exception 'genug_paeckli'; end if;
  if x > 0 and s.packs + x > 50 then raise exception 'paeckli_voll'; end if;
  perform private.move_coins(uid, -price, 'shop', p_item);$a$);
select private.patch('public.shop_buy(text)', $a$packs = case when p_item = 'item:paeckli' then least(packs + 1, 50) else packs end$a$, $a$packs = packs + x$a$);
select private.patch('public.shop_list()', $a$'giftsLeft', private.gifts_left(uid),$a$, $a$'giftsLeft', private.gifts_left(uid), 'packsLeft', private.packs_left(uid),$a$);
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated; grant execute on function private.is_approved(), private.is_admin() to authenticated;
select 'zz38' as k, (select string_agg(name || ' ' || price, ', ' order by sort) from public.shop_items where cat = 'item' and active) as paeckli;
