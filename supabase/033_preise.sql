-- 033 · Shop viel günstiger: 20 bis 100 Coins, die krassesten Stücke bis 200; Super-Spezial-Päckli 750. Wer mehr bezahlt hat, bekommt den Unterschied zurück.
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;
do $$ declare done boolean := exists (select 1 from private.app_settings where key = 'preise33'); r record; begin
  if done then return; end if; insert into private.app_settings(key, value) values ('preise33', 'true');
  -- Reihenfolge in jeder Kategorie bleibt: das Einfachste kostet 20, das Meiste 25 bis 70, nur das Krasseste viel
  update public.shop_items s set price = greatest(20, round((20 + (q.top - 20) * power(q.k, case when q.top = 200 then 2.4 else 2 end)) / 5) * 5)::int
    from (select id, percent_rank() over (partition by cat order by price) k, case when cat in ('arena', 'ball', 'cover', 'wrap', 'theme') then 200 when cat in ('brille', 'nummer', 'sound') then 60 when cat = 'music' then 80 else 100 end top from public.shop_items where cat not in ('item', 'set')) q where q.id = s.id;
  update public.shop_items set price = 30 where cat = 'spruch'; update public.shop_items set price = 100 where id = 'item:rad'; update public.shop_items set active = false where id = 'item:spezial';
  insert into public.shop_items(id, cat, name, price, sort) values ('item:super', 'item', 'Super-Spezial-Päckli', 750, 1) on conflict (id) do nothing;
  update public.shop_items s set price = (select sum(x.price) from public.shop_items x where x.id = any(s.parts)) where s.cat = 'set';
  -- Rückzahlung: bezahlt (nach der letzten Senkung) minus neuer Preis
  for r in select l.user_id, sum(greatest(0, case when l.at < timestamptz '2026-12-24 00:00+01' then round(-l.delta * 0.7 / 10) * 10 else -l.delta end - case when i.cat = 'set' then least(200, i.price) else i.price end))::int c
             from public.coin_log l join public.shop_items i on i.id = l.ref where l.reason in ('shop', 'verschenkt') and l.delta < 0 group by l.user_id loop
    if r.c > 0 then perform private.move_coins(r.user_id, r.c, 'sonstiges', 'Preissenkung'); perform private.push_user(r.user_id, 'news', 'Coins zurück!', 'Der Shop ist günstiger geworden. Du bekommst ' || r.c || ' Coins zurück.', 'shop'); end if;
  end loop;
end $$;
select private.patch('private.deals()', $a$and cat not in ('item', 'set')$a$, $a$and cat not in ('item', 'set') and price >= 40$a$);
select private.patch('private.shop_price(text)', 'greatest(1, round(', 'greatest(20, round(');
select private.patch('private.set_price(uuid,text)', 'greatest(1, round(', 'least(200, round(');
select private.patch('public.shop_buy(text)', 'ids int[]; x int;', 'ids int[]; x int; k text;');
select private.patch('public.shop_buy(text)', $a$  if p_item = 'item:event' then
    ids := private.event_cards(uid, 3); foreach$a$, $a$  if p_item in ('item:event', 'item:super') then
    if p_item = 'item:event' then ids := private.event_cards(uid, 3);
    else ids := '{}'; foreach k in array array['camp', 'goldv', 'goldv', 'holo', 'legend'] loop ids := ids || private.pick(uid, array[k], null, ids); end loop; ids := array_remove(ids, null); end if;
    foreach$a$);
select private.patch('public.shop_buy(text)', $a$jsonb_build_object('title', 'Event-Päckli'$a$, $a$jsonb_build_object('title', i.name$a$);
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated; grant execute on function private.is_approved(), private.is_admin() to authenticated;
select 'ok' as status, (select string_agg(cat || ' ' || lo || '-' || hi || ' (' || m || ')', ', ') from (select cat, min(price) lo, max(price) hi, percentile_disc(0.5) within group (order by price) m from public.shop_items where active group by cat order by cat) z) as preise;
