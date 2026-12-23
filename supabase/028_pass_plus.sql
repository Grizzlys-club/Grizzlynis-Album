-- 028: Grizzly-Pass – je höher die Stufe, desto besser die Belohnung. Schon abgeholte Stufen bleiben, wie sie sind.
create or replace function private.pass_plan(lvl integer) returns text language sql immutable set search_path = '' as $$
  select (array[
    'pack1', 'sticker', 'pack1', 'gold1', 'sticker2', 'pack1', 'gold1', 'pack2', 'sticker2', 'legend+frame:bronze',
    'pack1', 'gold1', 'camp', 'wheel', 'holo', 'pack2', 'gold2', 'wish', 'pack2+sticker', 'legend+special+frame:silber',
    'pack2', 'gold2', 'camp+pack1', 'wheel+pack1', 'holo+gold1', 'pack3', 'gold2+sticker', 'mega', 'wish+pack2', 'legend+special+frame:gold',
    'pack3', 'gold2+pack1', 'holo+pack2', 'wheel+gold2', 'booster', 'pack3+sticker2', 'gold3', 'special', 'wish+gold2', 'goldwish+legend+special+frame:flamme',
    'pack3+gold1', 'gold3', 'special+pack2', 'booster+pack2', 'legend+gold2', 'goldwish+pack3', 'mega+special', 'legend+special+pack3', 'goldwish+booster+special', 'king'])[lvl] $$;
do $$ declare d text := pg_get_functiondef('private.grant_plan(uuid,text)'::regprocedure); r record; begin
  if position('own int[]' in d) > 0 then return; end if;
  for r in select * from (values
    ('ids int[] := ''{}'';', 'ids int[] := ''{}''; own int[] := ''{}'';'),
    ('      when part = ''xp60''', '      when part = ''pack3'' then n_packs := n_packs + 3; t := t || ''3 Päckli''::text;
      when part = ''gold3'' then a := private.pick(uid, array[''goldv'']); b := private.pick(uid, array[''goldv''], null, array[a]); x := private.pick(uid, array[''goldv''], null, array[a, b]); ids := ids || array[a, b, x]; t := t || ''3 Gold-Sticker''::text;
      when part = ''xp60'''),
    ('for c in select * from jsonb_array_elements(private.deal(uid, false) || private.deal(uid, false)) loop ids := ids ||', 'for c in select * from jsonb_array_elements(private.deal(uid, false) || private.deal(uid, false)) loop own := own ||'),
    ('for c in select * from jsonb_array_elements(private.deal(uid, false)) loop ids := ids ||', 'for c in select * from jsonb_array_elements(private.deal(uid, false)) loop own := own ||'),
    ('if x is not null then ids := ids || x; end if;
        t := t || ''Raphael', 'if x is not null then own := own || x; end if;
        t := t || ''Raphael'),
    ('ids := ids || private.pick(uid, array[''legend'']); n_special := n_special + 1;
        update public.user_state set frame = ''krone''', 'a := private.pick(uid, array[''legend'']); ids := ids || array[a, private.pick(uid, array[''legend''], null, array[a])]; n_special := n_special + 3; n_packs := n_packs + 5;
        update public.user_state set goldwish_tokens = goldwish_tokens + 1, frame = ''krone'''),
    ('Krone, Urkunde, Legende und Spezial-Päckli', 'Krone, Urkunde, 2 Legenden, 3 Spezial-Päckli, 5 Päckli und Gold nach Wahl'),
    ('if plan not in (''mega'', ''booster'') then foreach x in array ids loop perform private.give(uid, x); end loop; end if;', 'foreach x in array ids loop perform private.give(uid, x); end loop; ids := ids || own;                     -- own ist beim Ziehen schon gutgeschrieben'),
    ('packs = least(packs + n_packs, 20)', 'packs = greatest(packs, least(packs + n_packs, 50))')) v(alt, neu) loop
    if position(r.alt in d) = 0 then raise exception 'Stelle fehlt: %', r.alt; end if; d := replace(d, r.alt, r.neu);
  end loop; execute d;
end $$;
revoke execute on function private.pass_plan(int), private.grant_plan(uuid, text) from public, anon, authenticated;
select 'ok' as status, (select string_agg(l || ':' || private.pass_plan(l), ' ') from generate_series(41, 50) l) as stufen;
