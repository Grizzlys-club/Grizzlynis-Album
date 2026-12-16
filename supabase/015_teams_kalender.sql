-- =====================================================================
-- 015: U18/Herren neu geordnet + Event-Kalender statt Event-Sticker
--  - U18: 301 Trainerkarte (2 Trainer, quer), 302-303 Torhüter, 304-313 Spieler
--  - Herren: 321 Trainerkarte, 322 Torhüter, 323-335 Spieler
--  - Bisher gesammelte U18/Herren-Sticker ziehen zur gleichen Person mit (gleiche Anzahl, eingeklebt bleibt eingeklebt)
--  - Ein Sticker, den es nicht mehr gibt, wird mit 1 Päckli pro Exemplar ausgeglichen
--  - Event-Sticker gibt es nicht mehr: dafür ein Event-Kalender (jeden Tag ein Türchen).
--    Ausgleich: XP bleiben erhalten (+100 pro eingeklebtem Event-Sticker), 1 Päckli pro 3 Exemplare
--  - Das erfundene «Grizzlys-Turnier» ist weg
--  Namen kommen wie immer NUR aus der privaten Datei (015_teams_PRIVAT.sql), nie aus dem Repo.
-- =====================================================================

create or replace function private.is_album(i int) returns boolean
language sql immutable set search_path = '' as $$
  select (i between 1 and 151 and i <> 11) or i between 301 and 313 or i between 321 and 335
$$;

-- ---------------------------------------------------------------- Umzug der U18/Herren-Sticker
create temporary table umzug (old_id int primary key, new_id int);
insert into umzug values
  (301, 304), (302, 301), (303, 305), (304, 306), (305, 302), (306, null), (307, 307), (308, 308), (309, 323),
  (310, 309), (311, 310), (312, 311), (313, 322), (314, 303), (315, 312), (316, 313),
  (321, 324), (322, 325), (323, 326), (324, 327), (325, 328), (326, 329), (327, 330), (328, 331), (329, 332),
  (330, 333), (331, 334), (333, 335);
insert into umzug select old_id + 1000, new_id + 1000 from umzug where old_id < 1000;

-- neue Katalogzeilen (Platzhalter; Namen kommen aus der privaten Datei)
insert into public.stickers (id, kind, caption, landscape, has_image)
select i, 'player', 'Spieler', false, true from generate_series(334, 335) i
on conflict (id) do nothing;
update public.stickers set kind = 'player', caption = 'Spieler', full_name = null, landscape = false, has_image = true
where id between 302 and 313 or id between 322 and 335;
update public.stickers set kind = 'coaches', caption = 'Trainer', full_name = null, landscape = true, has_image = true where id = 301;
update public.stickers set kind = 'coaches', caption = 'Trainer', full_name = null, landscape = false, has_image = true where id = 321;
update public.stickers set kind = 'retired', caption = 'Entfernt', full_name = null, has_image = false where id in (314, 315, 316);
insert into public.stickers (id, kind, caption, landscape, has_image, base_id)
select 1000 + s.id, 'goldv', s.caption, s.landscape, true, s.id from public.stickers s
where s.id between 301 and 313 or s.id between 321 and 335
on conflict (id) do update set kind = 'goldv', caption = excluded.caption, landscape = excluded.landscape, has_image = true, base_id = excluded.base_id;
update public.stickers set kind = 'retired', caption = 'Entfernt', full_name = null, has_image = false where id in (1314, 1315, 1316);

-- Bestände umziehen
create temporary table umzug_bestand as
select u.user_id, z.new_id, sum(u.count)::int as cnt, bool_or(u.pasted) as pasted, bool_or(u.gold_page) as gold_page
from public.user_stickers u join umzug z on z.old_id = u.sticker_id
where z.new_id is not null and u.count > 0
group by u.user_id, z.new_id;
-- Ausgleich für Sticker, die es nicht mehr gibt (Anna)
update public.user_state s set packs = least(s.packs + z.n, 20)
from (select u.user_id, sum(u.count)::int n from public.user_stickers u join umzug z on z.old_id = u.sticker_id
      where z.new_id is null and u.count > 0 group by u.user_id) z
where z.user_id = s.user_id;
update public.trades set status = 'ungueltig', decided_at = now()
where status = 'offen' and exists (select 1 from unnest(give_ids || want_ids) x where x between 301 and 399 or x between 1301 and 1399);
update public.profiles set avatar = null where avatar between 301 and 399 or avatar between 1301 and 1399;
update public.user_state set dream_team = (select array_agg(case when x between 301 and 399 then 0 else x end order by o) from unnest(dream_team) with ordinality t(x, o))
where exists (select 1 from unnest(dream_team) x where x between 301 and 399);
delete from public.user_stickers where sticker_id between 301 and 399 or sticker_id between 1301 and 1399;
insert into public.user_stickers (user_id, sticker_id, count, pasted, gold_page)
select user_id, new_id, cnt, pasted, coalesce(gold_page, false) from umzug_bestand;

drop table umzug; drop table umzug_bestand;

update public.sections set first_no = 301, last_no = 313 where idx = 11;
update public.sections set first_no = 321, last_no = 335 where idx = 12;

-- ---------------------------------------------------------------- Event-Sticker -> Event-Kalender
-- XP bleiben erhalten: eingeklebte Event-Sticker zählten 100 XP
update public.user_state s set bonus_xp = s.bonus_xp + z.xp, packs = least(s.packs + z.p, 20)
from (select u.user_id,
             100 * count(*) filter (where u.pasted)::int as xp,
             ceil(sum(u.count) / 3.0)::int as p
      from public.user_stickers u join public.stickers k on k.id = u.sticker_id
      where k.event_id is not null and u.count > 0 group by u.user_id) z
where z.user_id = s.user_id;
update public.trades set status = 'ungueltig', decided_at = now()
where status = 'offen' and exists (select 1 from unnest(give_ids || want_ids) x join public.stickers k on k.id = x where k.event_id is not null);
update public.profiles p set avatar = null from public.stickers k where k.id = p.avatar and k.event_id is not null;
delete from public.user_stickers u using public.stickers k where k.id = u.sticker_id and k.event_id is not null;
update public.stickers set kind = 'retired', has_image = false where event_id is not null;
update public.stickers set event_id = null where event_id = 'turnier';
delete from public.events where id = 'turnier';

create table if not exists public.cal_opens (
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id text not null,
  day int not null,
  opened_at timestamptz not null default now(),
  primary key (user_id, event_id, day)
);
alter table public.cal_opens enable row level security;   -- nur über die Funktionen unten

create or replace function private.cal_len(e public.events) returns int
language sql immutable set search_path = '' as $$ select least(24, (e.ends - e.starts) + 1) $$;

-- Was ist hinter Türchen d? (letztes Türchen = gross)
create or replace function private.cal_plan(d int, n int) returns text
language sql immutable set search_path = '' as $$
  select case
    when d = n then 'special+legend'
    when d = n / 2 then 'wheel+pack1'
    when d % 6 = 0 then 'gold1'
    when d % 5 = 0 then 'holo'
    else case d % 4 when 1 then 'pack1' when 2 then 'xp60' when 3 then 'sticker' else 'pack1' end
  end
$$;

-- Belohnung nach Plan (gemeinsam für Pass und Kalender)
create or replace function private.grant_plan(uid uuid, plan text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare part text; ids int[] := '{}'; n_packs int := 0; n_special int := 0; t text[] := '{}'; x int; a int; b int; c jsonb;
begin
  foreach part in array string_to_array(plan, '+') loop
    case
      when part = 'pack1' then n_packs := n_packs + 1; t := t || '1 Päckli'::text;
      when part = 'pack2' then n_packs := n_packs + 2; t := t || '2 Päckli'::text;
      when part = 'xp60' then update public.user_state set bonus_xp = bonus_xp + 60 where user_id = uid; t := t || '+60 XP'::text;
      when part = 'gold1' then ids := ids || private.pick(uid, array['goldv']); t := t || 'Gold-Sticker'::text;
      when part = 'gold2' then a := private.pick(uid, array['goldv']); b := private.pick(uid, array['goldv'], null, array[a]);
                               ids := ids || array[a, b]; t := t || '2 Gold-Sticker'::text;
      when part = 'sticker' then ids := ids || private.pick(uid, array['player', 'coaches', 'teamPhoto', 'teamLogo', 'category', 'club', 'logo']); t := t || 'Sticker'::text;
      when part in ('sticker2', 'event2') then
        a := private.pick(uid, array['player', 'coaches', 'teamPhoto', 'teamLogo', 'category', 'club', 'logo']);
        b := private.pick(uid, array['player', 'coaches', 'teamPhoto', 'teamLogo', 'category', 'club', 'logo'], null, array[a]);
        ids := ids || array[a, b]; t := t || '2 Sticker'::text;
      when part = 'legend' then ids := ids || private.pick(uid, array['legend']); t := t || 'Legenden-Sticker'::text;
      when part = 'special' then n_special := n_special + 1; t := t || 'Spezial-Päckli'::text;
      when part = 'holo' then ids := ids || private.pick(uid, array['holo']); t := t || 'Holo-Teamfoto'::text;
      when part = 'camp' then ids := ids || private.pick(uid, array['camp']); t := t || 'Camp-Sticker'::text;
      when part = 'wheel' then update public.user_state set wheel_bonus = wheel_bonus + 1 where user_id = uid; t := t || 'Extra-Glücksrad'::text;
      when part = 'wish' then update public.user_state set wish_tokens = wish_tokens + 1 where user_id = uid; t := t || 'Wunsch-Sticker'::text;
      when part = 'goldwish' then update public.user_state set goldwish_tokens = goldwish_tokens + 1 where user_id = uid; t := t || 'Gold-Sticker nach Wahl'::text;
      when part = 'mega' then
        for c in select * from jsonb_array_elements(private.deal(uid, false) || private.deal(uid, false)) loop ids := ids || (c->>'id')::int; end loop;
        t := t || 'Mega-Päckli (10 Sticker)'::text;
      when part = 'booster' then
        x := private.try_one_of_one(uid, 1.0 / 200);
        if x is not null then perform private.give(uid, x); end if;
        for c in select * from jsonb_array_elements(private.deal(uid, false)) loop ids := ids || (c->>'id')::int; end loop;
        if x is not null then ids := ids || x; end if;
        t := t || 'Raphael-Booster-Päckli'::text;
      when part like 'frame:%' then update public.user_state set frame = substr(part, 7) where user_id = uid;
        t := t || (initcap(substr(part, 7)) || '-Rahmen');
      when part = 'king' then
        ids := ids || private.pick(uid, array['legend']); n_special := n_special + 1;
        update public.user_state set frame = 'krone' where user_id = uid;
        t := t || 'Grizzly-König: Krone, Urkunde, Legende und Spezial-Päckli'::text;
      else null;
    end case;
  end loop;
  ids := array_remove(ids, null);
  if plan not in ('mega', 'booster') then foreach x in array ids loop perform private.give(uid, x); end loop; end if;
  if n_packs > 0 or n_special > 0 then
    update public.user_state set packs = least(packs + n_packs, 20), special_packs = special_packs + n_special where user_id = uid;
  end if;
  return jsonb_build_object('title', array_to_string(t, ' + '), 'cards', to_jsonb(ids), 'packs', n_packs, 'special', n_special, 'plan', plan);
end $$;

create or replace function private.pass_plan(lvl int) returns text
language sql immutable set search_path = '' as $$
  select case
    when lvl = 50 then 'king'
    when lvl = 40 then 'goldwish+legend+special+frame:flamme'
    when lvl = 30 then 'legend+special+frame:gold'
    when lvl = 20 then 'legend+special+frame:silber'
    when lvl = 10 then 'legend+frame:bronze'
    when lvl in (31, 45) then 'booster'
    when lvl = 25 then 'mega'
    when lvl in (15, 35) then 'wish'
    when lvl in (12, 22, 32) then 'holo'
    when lvl in (13, 23) then 'camp'
    when lvl in (14, 24, 34) then 'wheel'
    else case ((lvl - 1) % 10) + 1
      when 1 then 'pack1' when 2 then 'gold1' when 3 then 'pack1' when 4 then 'gold1' when 5 then 'sticker'
      when 6 then 'gold2' when 7 then 'pack2' when 8 then 'sticker2' when 9 then 'pack2' else 'legend' end
  end
$$;

create or replace function private.pass_reward(uid uuid, lvl int) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select private.grant_plan(uid, private.pass_plan(lvl)) || jsonb_build_object('level', lvl)
$$;

-- Kalender des laufenden Events (ohne zu würfeln)
create or replace function public.calendar_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); e public.events; n int; today_i int; nxt public.events;
begin
  select * into e from public.events where id = private.active_event();
  if not found then
    select * into nxt from public.events where starts > private.today() order by starts limit 1;
    return jsonb_build_object('total', (select count(*) from public.cal_opens o where o.user_id = uid), 'event', null, 'next', case when nxt.id is null then null else jsonb_build_object('id', nxt.id, 'title', nxt.title, 'starts', nxt.starts) end);
  end if;
  n := private.cal_len(e);
  today_i := least(n, (private.today() - e.starts) + 1);
  return jsonb_build_object(
    'event', jsonb_build_object('id', e.id, 'title', e.title, 'starts', e.starts, 'ends', e.ends),
    'len', n, 'today', today_i, 'total', (select count(*) from public.cal_opens o where o.user_id = uid),
    'doors', (select jsonb_agg(jsonb_build_object('day', d, 'plan', private.cal_plan(d, n),
                 'open', exists (select 1 from public.cal_opens o where o.user_id = uid and o.event_id = e.id and o.day = d)) order by d)
              from generate_series(1, n) d));
end $$;

create or replace function public.calendar_open(p_day int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); e public.events; n int; today_i int; r jsonb; ids int[];
begin
  perform private.daily(uid);
  select * into e from public.events where id = private.active_event();
  if not found then raise exception 'kein_event'; end if;
  n := private.cal_len(e);
  today_i := least(n, (private.today() - e.starts) + 1);
  if p_day is null or p_day < 1 or p_day > today_i then raise exception 'noch_zu'; end if;
  insert into public.cal_opens (user_id, event_id, day) values (uid, e.id, p_day) on conflict do nothing;
  if not found then raise exception 'schon_offen'; end if;
  r := private.grant_plan(uid, private.cal_plan(p_day, n)) || jsonb_build_object('level', p_day, 'door', true);
  ids := array(select jsonb_array_elements_text(r->'cards')::int);
  return private.state_json(uid) || jsonb_build_object('rewards', jsonb_build_array(r),
    'cards', coalesce((select jsonb_agg(jsonb_build_object('id', c, 'isNew',
       (select u.count from public.user_stickers u where u.user_id = uid and u.sticker_id = c) = 1) order by o)
       from unnest(ids) with ordinality as z(c, o)), '[]'::jsonb));
end $$;

-- Beim Zurücksetzen eines Kontos auch die Türchen löschen
create or replace function private.cal_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin delete from public.cal_opens where user_id = old.user_id; return old; end $$;
drop trigger if exists user_state_cal_cleanup on public.user_state;
create trigger user_state_cal_cleanup after delete on public.user_state for each row execute function private.cal_cleanup();

-- Päckli ohne Event-Sticker
create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l_id int := private.lucky_id(private.today()); lucky_open boolean; is_lucky boolean := false; special int; sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int;
begin
  select s.lucky_day is distinct from private.today() into lucky_open from public.user_state s where s.user_id = uid;
  special := private.try_one_of_one(uid, case when guaranteed then 1.0 / 700 else 1.0 / 2000 end);
  if special is null and (guaranteed or random() < 1.0 / 25) then special := private.random_special(); end if;
  if special is not null and special <> 176 and exists (select 1 from public.stickers where id = special and kind in ('gold', 'fizzy', 'legend')) then
    insert into public.feed(user_id, kind, sticker) values (uid, 'special', special);
  end if;
  for i in 0..4 loop
    sid := case when i = 4 and special is not null then special
                when random() < 0.048 then 260 + floor(random() * 12)::int
                else private.random_album() end;
    if private.is_album(sid) and random() < 1.0 / 60 and exists (select 1 from public.stickers k where k.id = 1000 + sid and k.kind = 'goldv') then
      sid := 1000 + sid;
    end if;
    select count into was from public.user_stickers where user_id = uid and sticker_id = sid;
    is_lucky := coalesce(lucky_open, false) and sid = l_id;
    if is_lucky then
      lucky_open := false;
      update public.user_state set bonus_xp = bonus_xp + 150, lucky_day = private.today() where user_id = uid;
    end if;
    cards := cards || jsonb_build_object('id', sid, 'isNew', coalesce(was, 0) = 0 and not (sid = any(seen)), 'lucky', is_lucky);
    seen := seen || sid;
    insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end loop;
  return cards;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.calendar_state(), public.calendar_open(int) from public, anon;
grant execute on function public.calendar_state(), public.calendar_open(int) to authenticated;
