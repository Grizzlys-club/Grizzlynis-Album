-- =====================================================================
-- 016: Doppel-Spieler (laut RudelCheck) zusätzlich im zweiten Team, sauber sortiert
--  - U18 301-314: Trainerkarte, Torhüter, Spieler (alphabetisch), neu mit dem U16-Spieler, der auch U18 spielt
--  - Herren 321-340: Trainerkarte, Torhüter, Spieler (alphabetisch), neu mit den U18-Spielern, die auch Herren spielen
--  - Gesammelte Sticker ziehen zur gleichen Person mit (gleiche Anzahl, eingeklebt bleibt eingeklebt)
--  Namen NUR in der privaten Datei 016_doppelte_PRIVAT.sql.
-- =====================================================================
create or replace function private.is_album(i int) returns boolean
language sql immutable set search_path = '' as $$
  select (i between 1 and 151 and i <> 11) or i between 301 and 314 or i between 321 and 340
$$;

create temporary table umzug16 (old_id int primary key, new_id int not null);
insert into umzug16 values
  (305, 306), (306, 307), (307, 308), (308, 309), (309, 310), (310, 311), (311, 312), (312, 313), (313, 314),
  (323, 332), (324, 325), (325, 326), (326, 330), (327, 331), (328, 333), (329, 334), (330, 335),
  (331, 336), (332, 337), (333, 338), (334, 339), (335, 340);
insert into umzug16 select old_id + 1000, new_id + 1000 from umzug16 where old_id < 1000;

insert into public.stickers (id, kind, caption, landscape, has_image)
select i, 'player', 'Spieler', false, true from (values (314), (336), (337), (338), (339), (340)) v(i)
on conflict (id) do nothing;
update public.stickers set kind = 'player', caption = 'Spieler', full_name = null, landscape = false, has_image = true
where id between 302 and 314 or id between 322 and 340;
insert into public.stickers (id, kind, caption, landscape, has_image, base_id)
select 1000 + s.id, 'goldv', s.caption, s.landscape, true, s.id from public.stickers s
where s.id between 301 and 314 or s.id between 321 and 340
on conflict (id) do update set kind = 'goldv', caption = excluded.caption, landscape = excluded.landscape, has_image = true, base_id = excluded.base_id;

create temporary table umzug16_bestand as
select u.user_id, coalesce(z.new_id, u.sticker_id) as new_id, sum(u.count)::int as cnt, bool_or(u.pasted) as pasted, bool_or(u.gold_page) as gold_page
from public.user_stickers u left join umzug16 z on z.old_id = u.sticker_id
where (u.sticker_id between 301 and 399 or u.sticker_id between 1301 and 1399) and u.count > 0
group by u.user_id, coalesce(z.new_id, u.sticker_id);
update public.trades set status = 'ungueltig', decided_at = now()
where status = 'offen' and exists (select 1 from unnest(give_ids || want_ids) x join umzug16 z on z.old_id = x);
update public.profiles p set avatar = z.new_id from umzug16 z where p.avatar = z.old_id;
update public.user_state s set dream_team = (select array_agg(coalesce((select z.new_id from umzug16 z where z.old_id = x), x) order by o) from unnest(s.dream_team) with ordinality t(x, o))
where exists (select 1 from unnest(s.dream_team) x join umzug16 z on z.old_id = x);
delete from public.user_stickers where sticker_id between 301 and 399 or sticker_id between 1301 and 1399;
insert into public.user_stickers (user_id, sticker_id, count, pasted, gold_page)
select user_id, new_id, cnt, pasted, coalesce(gold_page, false) from umzug16_bestand;
drop table umzug16; drop table umzug16_bestand;

update public.sections set first_no = 301, last_no = 314 where idx = 11;
update public.sections set first_no = 321, last_no = 340 where idx = 12;
