-- =====================================================================
-- 017: Kader vervollständigt
--  - U18 301-321: Trainerkarte, 3 Torhüter, dann Spieler alphabetisch (neu auch die U16-Spieler, die U18 spielen)
--  - Herren 341-362: Trainerkarte, 2 Torhüter, dann Spieler alphabetisch (neu auch U18-Spieler, die Herren spielen)
--  - Gesammelte Sticker ziehen zur gleichen Person mit. Namen NUR in 017_kader_PRIVAT.sql.
-- =====================================================================
create or replace function private.is_album(i int) returns boolean
language sql immutable set search_path = '' as $$
  select (i between 1 and 151 and i <> 11) or i between 301 and 321 or i between 341 and 362
$$;

create temporary table umzug17 (old_id int primary key, new_id int not null);
insert into umzug17 values
  (301, 301), (302, 302), (303, 303), (304, 305), (305, 306), (306, 307), (307, 308), (308, 310), (309, 311),
  (310, 315), (311, 318), (312, 319), (313, 320), (314, 321),
  (321, 341), (322, 342), (323, 343), (324, 344), (325, 345), (326, 346), (327, 347), (328, 348), (329, 349),
  (330, 350), (331, 351), (332, 352), (333, 353), (334, 354), (335, 355), (336, 356), (337, 357), (338, 360),
  (339, 361), (340, 362);
insert into umzug17 select old_id + 1000, new_id + 1000 from umzug17 where old_id < 1000;

-- Katalog: alle Zeilen 301-399 neu aufsetzen (Platzhalter; Namen aus der privaten Datei)
insert into public.stickers (id, kind, caption, landscape, has_image)
select i, 'player', 'Spieler', false, true from generate_series(301, 399) i
on conflict (id) do nothing;
update public.stickers set kind = 'player', caption = 'Spieler', full_name = null, landscape = false, has_image = true
where id between 302 and 321 or id between 342 and 362;
update public.stickers set kind = 'coaches', caption = 'Trainer', full_name = null, landscape = true, has_image = true where id = 301;
update public.stickers set kind = 'coaches', caption = 'Trainer', full_name = null, landscape = false, has_image = true where id = 341;
update public.stickers set kind = 'retired', caption = 'Entfernt', full_name = null, has_image = false
where id between 322 and 340 or id between 363 and 399;
insert into public.stickers (id, kind, caption, landscape, has_image, base_id)
select 1000 + s.id, 'goldv', s.caption, s.landscape, true, s.id from public.stickers s
where s.id between 301 and 321 or s.id between 341 and 362
on conflict (id) do update set kind = 'goldv', caption = excluded.caption, landscape = excluded.landscape, has_image = true, base_id = excluded.base_id;
insert into public.stickers (id, kind, caption, landscape, has_image)
select 1000 + i, 'retired', 'Entfernt', false, false from generate_series(301, 399) i
where not (i between 301 and 321 or i between 341 and 362)
on conflict (id) do update set kind = 'retired', caption = 'Entfernt', full_name = null, has_image = false;

create temporary table umzug17_bestand as
select u.user_id, z.new_id, sum(u.count)::int as cnt, bool_or(u.pasted) as pasted, bool_or(u.gold_page) as gold_page
from public.user_stickers u join umzug17 z on z.old_id = u.sticker_id
where u.count > 0
group by u.user_id, z.new_id;
update public.trades set status = 'ungueltig', decided_at = now()
where status = 'offen' and exists (select 1 from unnest(give_ids || want_ids) x where x between 301 and 399 or x between 1301 and 1399);
update public.profiles p set avatar = coalesce((select z.new_id from umzug17 z where z.old_id = p.avatar), null)
where p.avatar between 301 and 399 or p.avatar between 1301 and 1399;
update public.user_state s set dream_team = (select array_agg(coalesce((select z.new_id from umzug17 z where z.old_id = x), case when x between 301 and 399 then 0 else x end) order by o) from unnest(s.dream_team) with ordinality t(x, o))
where exists (select 1 from unnest(s.dream_team) x where x between 301 and 399);
delete from public.user_stickers where sticker_id between 301 and 399 or sticker_id between 1301 and 1399;
insert into public.user_stickers (user_id, sticker_id, count, pasted, gold_page)
select user_id, new_id, cnt, pasted, coalesce(gold_page, false) from umzug17_bestand;
drop table umzug17; drop table umzug17_bestand;

update public.sections set first_no = 301, last_no = 321 where idx = 11;
update public.sections set first_no = 341, last_no = 362 where idx = 12;
