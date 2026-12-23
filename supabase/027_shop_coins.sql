-- 027: Realistische Coins, neue Shop-Artikel (Arena und Ball für die 3D-Spiele), normale Päckli raus aus dem Shop
-- Einnahmen: ein fleissiger Tag bringt rund 100 bis 130 Coins, ein normaler 40 bis 70. Ein Design ist also ein Ziel für mehrere Tage.
update private.app_settings s set value = v.neu::jsonb from (values ('coin_rate', '0.5', '0.15'), ('game_rounds', '3', '1'), ('game_coins', '40', '10'), ('fusion_coins', '10', '3'), ('shoot_win', '30', '8'), ('shoot_lose', '10', '2'), ('shoot_max', '5', '3'),
  ('tip_exact', '120', '50'), ('tip_diff', '60', '25'), ('tip_trend', '30', '12'), ('tip_besj', '3', '1'), ('tip_besj_cap', '45', '15'), ('task_coins', '20', '8'), ('task_bonus', '40', '15'), ('quick_max', '30', '15')) v(k, alt, neu) where s.key = v.k and s.value = v.alt::jsonb;
create or replace function private.quick_price(k text) returns int language sql immutable set search_path = '' as $$ select case k when 'camp' then 4 when 'event' then 4 when 'holo' then 8 when 'goldv' then 12 when 'gold' then 15 when 'legend' then 20 when 'oneofone' then 0 when 'retired' then 0 else 1 end $$;
create or replace function private.boss_stage(s int, out pct int, out coins int, out txt text) language sql immutable set search_path = '' as $$
  select v.p, v.c, v.t from (values (1, 75, 15, '15 Coins'), (2, 50, 15, '1 Päckli + 15 Coins'), (3, 25, 30, 'Glücksrad-Dreh + 30 Coins'), (4, 0, 60, 'Spezial-Päckli + 60 Coins')) v(s, p, c, t) where v.s = $1 $$;
do $$ declare d text := pg_get_functiondef('private.boss_give(public.bosses,uuid,int)'::regprocedure); begin
  if position('when 1 then 300 when 2 then 200 when 3 then 100' in d) > 0 then execute replace(d, 'when 1 then 300 when 2 then 200 when 3 then 100', 'when 1 then 100 when 2 then 60 when 3 then 30'); end if;
  d := pg_get_functiondef('public.shop_equip(text,text)'::regprocedure);
  if position('''arena''' in d) = 0 then execute replace(d, '''sound'', ''effect'')', '''sound'', ''effect'', ''arena'', ''ball'')'); end if;
end $$;
update public.shop_items set active = false where id in ('item:paeckli', 'item:event');
insert into public.shop_items(id, cat, name, price, sort) values
  ('arena:nacht', 'arena', 'Nachtspiel', 500, 10), ('arena:eis', 'arena', 'Eishalle', 650, 20), ('arena:lava', 'arena', 'Vulkan-Arena', 800, 30), ('arena:neon', 'arena', 'Neon-Arena', 950, 40), ('arena:gold', 'arena', 'Final-Arena', 1400, 50),
  ('ball:orange', 'ball', 'Orange', 200, 10), ('ball:pink', 'ball', 'Pink', 250, 20), ('ball:neon', 'ball', 'Neongelb', 300, 30), ('ball:schwarz', 'ball', 'Black', 450, 40), ('ball:gold', 'ball', 'Goldener Ball', 1100, 50),
  ('theme:tuerkis', 'theme', 'Lagune', 550, 45), ('theme:beere', 'theme', 'Beere', 550, 46), ('theme:galaxie', 'theme', 'Galaxie', 950, 95),
  ('homebg:stadt', 'homebg', 'Skyline bei Nacht', 700, 75), ('homebg:lava', 'homebg', 'Lavastrom', 850, 85), ('homebg:galaxie', 'homebg', 'Galaxie', 1200, 105),
  ('cover:marmor', 'cover', 'Marmor', 850, 85), ('cover:neon', 'cover', 'Neonröhren', 950, 88), ('cover:holz', 'cover', 'Alpenholz', 600, 45),
  ('packfx:laser', 'packfx', 'Lasershow', 800, 85), ('packfx:sterne', 'packfx', 'Sternenregen', 550, 55),
  ('wrap:lava', 'wrap', 'Lava', 800, 65), ('wrap:neon', 'wrap', 'Neon', 900, 75), ('wrap:holo', 'wrap', 'Hologramm', 1300, 95),
  ('frame2:neon', 'frame2', 'Neonring', 600, 55), ('frame2:regen', 'frame2', 'Regenbogen', 900, 75), ('frame2:lorbeer', 'frame2', 'Champion', 1100, 90),
  ('effect:feuer', 'effect', 'Feuerspur', 650, 60), ('effect:regen', 'effect', 'Regenbogen', 750, 70), ('sound:disco', 'sound', 'Disco', 450, 40)
  on conflict (id) do nothing;
revoke execute on function private.quick_price(text), private.boss_stage(int) from public, anon, authenticated;
select 'ok' as status, (select count(*) from public.shop_items where active) as artikel, (select value from private.app_settings where key = 'maintenance') as sperre;
