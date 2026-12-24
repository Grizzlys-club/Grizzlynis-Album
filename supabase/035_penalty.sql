-- 035 · Penaltyduell und Turnier: andere Seite = immer Tor, kein Pfosten mehr. Shop: 26 neue Sachen, Preise etwas höher und immer glatte Zehner
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;

select private.patch('private.shoot_step(uuid)', 'res := case when z = k then ''halten'' when z % 3 = k % 3 and random() < 0.7 then ''halten'' when z / 3 = k / 3 and abs(z - k) = 1 and random() < 0.12 then ''halten'' when random() < 0.05 then ''pfosten'' else ''tor'' end;', 'res := case when z = k then ''halten'' when z % 3 = k % 3 and random() < 0.7 then ''halten'' else ''tor'' end;');
select private.patch('private.tour_play(bigint)', 'res := case when z = k then ''halten'' when z % 3 = k % 3 and random() < 0.7 then ''halten'' when z / 3 = k / 3 and abs(z - k) = 1 and random() < 0.12 then ''halten'' when random() < 0.05 then ''pfosten'' else ''tor'' end;', 'res := case when z = k then ''halten'' when z % 3 = k % 3 and random() < 0.7 then ''halten'' else ''tor'' end;');
insert into public.shop_items(id, cat, name, price, sort) values
  ('helm:party', 'helm', 'Partyhut', 30, 7), ('helm:bau', 'helm', 'Bauhelm', 35, 8), ('helm:cowboy', 'helm', 'Cowboyhut', 60, 9), ('helm:santa', 'helm', 'Samichlaus-Mütze', 50, 10), ('brille:herz', 'brille', 'Herzbrille', 35, 5), ('brille:stern', 'brille', 'Sternbrille', 45, 6),
  ('trikot:pink', 'trikot', 'Trikot Pink', 25, 7), ('trikot:lila', 'trikot', 'Trikot Lila', 25, 8), ('trikot:tuerkis', 'trikot', 'Trikot Türkis', 25, 9), ('umhang:lila', 'umhang', 'Umhang Lila', 40, 5), ('umhang:lava', 'umhang', 'Umhang Lava', 65, 6), ('nummer:rot', 'nummer', 'Rückennummer Rot', 25, 4), ('nummer:neon', 'nummer', 'Rückennummer Neon', 40, 5), ('tor:pink', 'tor', 'Tor Pink', 35, 6), ('tor:lila', 'tor', 'Tor Lila', 35, 7),
  ('jubel:schnee', 'jubel', 'Schneegestöber', 35, 9), ('jubel:herzen', 'jubel', 'Herzen', 40, 10), ('jubel:sterne', 'jubel', 'Sternenregen', 55, 11), ('pastefx:herzen', 'pastefx', 'Herzen', 30, 7), ('pastefx:sterne', 'pastefx', 'Sterne', 40, 8), ('pastefx:regenbogen', 'pastefx', 'Regenbogen', 65, 9),
  ('ball:blau', 'ball', 'Ball Blau', 25, 20), ('ball:gift', 'ball', 'Giftball', 90, 21), ('ball:magma', 'ball', 'Magmaball', 110, 22), ('spruch:lustig', 'spruch', 'Lustige Sprüche', 30, 4), ('spruch:fair', 'spruch', 'Faire Sprüche', 30, 5) on conflict (id) do nothing;
-- Einmalig: alles rund anderthalbmal so teuer, glatte Zehner (30 bis 150, das Krasseste 300). Das Super-Spezial-Päckli bleibt bei 750.
do $$ begin
  if exists (select 1 from private.app_settings where key = 'preise35') then return; end if; insert into private.app_settings(key, value) values ('preise35', 'true');
  update public.shop_items set price = greatest(30, round(price * 1.5 / 10) * 10)::int where cat <> 'set' and id <> 'item:super';
  update public.shop_items s set price = (select sum(x.price) from public.shop_items x where x.id = any(s.parts)) where s.cat = 'set';
end $$;
select private.patch('private.shop_price(text)', 'greatest(20, round(price * (100 - private.num(''deal_percent'')) / 100))::int', 'greatest(20, round(price * (100 - private.num(''deal_percent'')) / 1000.0) * 10)::int');
select private.patch('private.set_price(uuid,text)', 'least(200, round(sum(x.price) * (100 - private.num(''set_percent'')) / 100))::int', 'least(300, round(sum(x.price) * (100 - private.num(''set_percent'')) / 1000.0) * 10)::int');
select private.patch('public.shoot_say(uuid,text)', '(frei|baer|cool|profi)', '(frei|baer|cool|profi|lustig|fair)');
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated; grant execute on function private.is_approved(), private.is_admin() to authenticated;
select 'ok' as status, position('pfosten' in pg_get_functiondef('private.shoot_step(uuid)'::regprocedure)) + position('pfosten' in pg_get_functiondef('private.tour_play(bigint)'::regprocedure)) as pfosten, (select count(*) from public.shop_items where active) as artikel, (select string_agg(cat || ' ' || lo || '-' || hi, ', ') from (select cat, min(price) lo, max(price) hi from public.shop_items where active group by cat order by cat) z) as preise;
