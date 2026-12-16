-- =====================================================================
--  012: Gold-Varianten für jeden Spieler- und Trainer-Sticker + Grizzly-Pass
--  - Gold-Variante = Nummer + 1000 (z. B. 1084 ist Nr. 84 in Gold), wird übers normale Feld geklebt
--  - etwa 1 von 60 normalen Spieler-/Trainer-Stickern kommt in Gold
--  - bisherige Gold-Sticker werden zur Gold-Variante desselben Spielers (niemand verliert etwas)
--  - Grizzly-Pass: jede Stufe gibt eine Belohnung (automatisch beim Level-Up)
-- =====================================================================
alter table public.stickers drop constraint if exists stickers_kind_check;
alter table public.stickers add constraint stickers_kind_check check (kind in
  ('logo', 'category', 'teamLogo', 'teamPhoto', 'coaches', 'player', 'club', 'gold', 'fizzy', 'holo', 'oneofone',
   'event', 'legend', 'camp', 'goldv', 'goldalt'));

alter table public.stickers drop constraint if exists stickers_id_check;
alter table public.stickers add constraint stickers_id_check check (id between 1 and 1200);

-- Gold-Varianten anlegen (Namen kommen aus den bestehenden Zeilen, nichts Privates im Repo)
insert into public.stickers (id, kind, caption, full_name, landscape, has_image, base_id)
select 1000 + s.id, 'goldv', s.caption, s.full_name, s.landscape, true, s.id
from public.stickers s where s.id <= 151 and s.kind in ('player', 'coaches')
on conflict (id) do update set kind = 'goldv', caption = excluded.caption, full_name = excluded.full_name,
  landscape = excluded.landscape, has_image = true, base_id = excluded.base_id;

-- Bisherige Gold-Sticker -> Gold-Variante des gleichen Spielers
create temporary table gold_map (old int primary key, base int not null);
insert into gold_map values (152, 84), (153, 86), (155, 115), (161, 141), (162, 74), (163, 117), (164, 120);
insert into public.user_stickers (user_id, sticker_id, count, pasted)
select u.user_id, 1000 + m.base, u.count, u.pasted
from public.user_stickers u join gold_map m on m.old = u.sticker_id where u.count > 0
on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + excluded.count,
  pasted = public.user_stickers.pasted or excluded.pasted;
update public.trades set status = 'ungueltig', decided_at = now()
where status = 'offen' and (give_ids && (select array_agg(old) from gold_map) or want_ids && (select array_agg(old) from gold_map));
update public.profiles p set avatar = 1000 + m.base from gold_map m where p.avatar = m.old;
delete from public.user_stickers where sticker_id in (select old from gold_map);
update public.stickers set kind = 'goldalt', has_image = false where id in (select old from gold_map);
drop table gold_map;

-- Spezial-Päckli: Gold-Varianten statt der alten Gold-Seite
create or replace function private.random_special() returns int
language sql volatile set search_path = '' as $$
  select id from (
    select k.id, case when k.id = 159 then 1 when k.kind in ('holo', 'legend') then 2 when k.kind = 'goldv' then 0.15 else 4 end as w
    from public.stickers k where k.kind in ('gold', 'fizzy', 'holo', 'legend', 'goldv') and k.has_image
  ) s
  order by -ln(1 - random()) / s.w
  limit 1
$$;

-- Tauschen: auch Gold-Varianten (Nummern bis 1200)
create or replace function private.valid_trade_ids(ids int[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(array_length(ids, 1), 0) between 1 and 5
     and (select count(distinct x) from unnest(ids) x) = array_length(ids, 1)
     and not exists (select 1 from unnest(ids) x where x is null or x < 1 or x > 1200)
$$;

create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l_id int := private.lucky_id(private.today()); lucky_open boolean; is_lucky boolean := false; special int; ev int; ev_id text := private.active_event(); sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int;
begin
  -- Glückssticker: nur einmal pro Tag Bonus
  select s.lucky_day is distinct from private.today() into lucky_open from public.user_state s where s.user_id = uid;
  -- Raphael Moor: etwa 1 von 2000 Päckli (im Spezial-Päckli 1 von 700)
  special := private.try_one_of_one(uid, case when guaranteed then 1.0 / 700 else 1.0 / 2000 end);
  if special is null and (guaranteed or random() < 1.0 / 25) then special := private.random_special(); end if;
  if ev_id is not null and random() < (case when guaranteed then 0.6 else 1.0 / 5 end) then
    select s.id into ev from public.stickers s where s.event_id = ev_id
      order by random() * (case when exists (select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = s.id) then 2.5 else 1 end) limit 1;
  end if;
  if special is not null and special <> 176 and exists (select 1 from public.stickers where id = special and kind in ('gold', 'fizzy', 'legend')) then
    insert into public.feed(user_id, kind, sticker) values (uid, 'special', special);
  end if;
  for i in 0..4 loop
    sid := case when i = 4 and special is not null then special
                when i = 3 and ev is not null then ev
                -- Trainingscamp: jeder Camp-Sticker etwas seltener als ein normaler
                when random() < 0.048 then 260 + floor(random() * 12)::int
                else 1 + floor(random() * 151)::int end;
    -- Gold-Variante: etwa 1 von 60 normalen Spieler-/Trainer-Stickern kommt in Gold
    if sid <= 151 and random() < 1.0 / 60 and exists (select 1 from public.stickers k where k.id = 1000 + sid and k.kind = 'goldv') then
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

-- ---------------------------------------------------------------- Grizzly-Pass (50 Stufen)
alter table public.user_state add column if not exists wheel_bonus int not null default 0;
alter table public.user_state add column if not exists wish_tokens int not null default 0;
alter table public.user_state add column if not exists goldwish_tokens int not null default 0;
alter table public.user_state add column if not exists frame text;

create or replace function private.state_json(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'packs', s.packs, 'specialPacks', s.special_packs, 'streak', s.streak, 'opened', s.opened, 'team', s.team,
    'quizDone', s.quiz_day = private.today(),
    'wheelDone', s.wheel_day = private.today() and s.wheel_bonus <= 0,
    'wheelBonus', s.wheel_bonus,
    'skillDone', s.skill_day = private.today(),
    'bonusXP', s.bonus_xp, 'dreamTeam', to_jsonb(s.dream_team), 'claimed', to_jsonb(s.claimed),
    'stickers', coalesce((select jsonb_agg(jsonb_build_array(u.sticker_id, u.count, u.pasted) order by u.sticker_id)
                          from public.user_stickers u where u.user_id = uid and u.count > 0), '[]'::jsonb),
    'incoming', (select count(*) from public.trades t where t.to_user = uid and t.status = 'offen'),
    'event', (select jsonb_build_object('id', e.id, 'title', e.title, 'ends', e.ends) from public.events e
               where e.id = private.active_event()),
    'oneOfOne', (select jsonb_agg(jsonb_build_object('id', o.sticker_id, 'mine', o.owner = uid,
                   'owner', p.display_name, 'at', o.found_at)) from public.one_of_one o join public.profiles p on p.id = o.owner),
    'duelTurn', (select count(*) from public.duels d where d.status = 'offen' and d.created_at > now() - interval '3 days'
                   and ((d.challenger = uid and d.c_end is null) or (d.opponent = uid and d.o_end is null))),
    'avatar', (select avatar from public.profiles where id = uid),
    'today', private.today(),
    'lucky', private.lucky_id(private.today()),
    'luckyGot', s.lucky_day = private.today(),
    'levelClaimed', s.level_claimed,
    'frame', s.frame, 'wishes', s.wish_tokens, 'goldWishes', s.goldwish_tokens,
    'games', coalesce((select jsonb_object_agg(g.game, g.score) from public.game_plays g where g.user_id = uid and g.day = private.today()), '{}'::jsonb)
  )
  from public.user_state s where s.user_id = uid
$$;

create or replace function public.spin_wheel() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; r float; idx int; sid int;
        weights int[] := '{18,24,16,12,14,8,6,2}'; acc int := 0; i int;
begin
  s := private.daily(uid);
  if s.wheel_day = private.today() then
    if s.wheel_bonus <= 0 then raise exception 'heute_schon_gedreht'; end if;
    update public.user_state set wheel_bonus = wheel_bonus - 1 where user_id = uid;
  end if;
  r := random() * 100;
  for i in 1..8 loop
    acc := acc + weights[i];
    if r < acc then idx := i - 1; exit; end if;
  end loop;
  idx := coalesce(idx, 1);
  update public.user_state set wheel_day = private.today() where user_id = uid;
  case idx
    when 0 then update public.user_state set packs = least(packs + 1, 20) where user_id = uid;
    when 1 then update public.user_state set bonus_xp = bonus_xp + 100 where user_id = uid;
    when 2 then update public.user_state set bonus_xp = bonus_xp + 150 where user_id = uid;
    when 3 then select id into sid from public.stickers where kind in ('logo', 'teamLogo', 'club') order by random() limit 1;
    when 4 then sid := 1 + floor(random() * 151)::int;
    when 5 then update public.user_state set bonus_xp = bonus_xp + 250 where user_id = uid;
    when 6 then sid := 260 + floor(random() * 12)::int;
    when 7 then sid := private.random_special();
  end case;
  if sid is not null then
    insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end if;
  return private.state_json(uid) || jsonb_build_object('index', idx, 'sticker', sid);
end $$;

create or replace function public.leaderboard() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); ws timestamptz := (private.week_start()::timestamp at time zone 'Europe/Zurich');
begin
  return jsonb_build_object(
    'all', coalesce((select jsonb_agg(row_to_json(z) order by z.pasted desc, z.name) from (
      select p.display_name as name, p.team, p.id = uid as me, p.avatar, (select us.frame from public.user_state us where us.user_id = p.id) as frame,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.sticker_id <= 151) as pasted,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.sticker_id > 151) as specials
      from public.profiles p where p.status = 'approved'
      order by pasted desc limit 50) z), '[]'::jsonb),
    'week', coalesce((select jsonb_agg(row_to_json(z) order by z.pasted desc, z.name) from (
      select p.display_name as name, p.team, p.id = uid as me, p.avatar, (select us.frame from public.user_state us where us.user_id = p.id) as frame,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.pasted_at >= ws) as pasted
      from public.profiles p where p.status = 'approved'
      order by pasted desc limit 50) z where z.pasted > 0), '[]'::jsonb),
    'weekStart', private.week_start(),
    'lastWinners', coalesce((select jsonb_agg(jsonb_build_object('rank', w.rank, 'name', p.display_name, 'pasted', w.pasted, 'avatar', p.avatar) order by w.rank)
       from public.weekly_winners w join public.profiles p on p.id = w.user_id
       where w.week = (select max(week) from public.weekly_winners)), '[]'::jsonb));
end $$;

create or replace function private.give(uid uuid, sid int) returns int
language plpgsql volatile security definer set search_path = '' as $$
begin
  if sid is null then return null; end if;
  insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
  on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  return sid;
end $$;

-- zufälliger Sticker einer Art, bevorzugt einer, der noch fehlt (und nicht einer aus «skip»)
create or replace function private.pick(uid uuid, kinds text[], only_ids int[] default null, skip int[] default '{}') returns int
language sql volatile security definer set search_path = '' as $$
  select k.id from public.stickers k
  where k.kind = any(kinds) and k.has_image and (only_ids is null or k.id = any(only_ids)) and not (k.id = any(skip))
  order by (exists (select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = k.id and u.count > 0)), random()
  limit 1
$$;

-- Welche Belohnung gibt es auf Stufe lvl? (Grundrhythmus 1-10, dazwischen besondere Stufen)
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
      when 6 then 'gold2' when 7 then 'pack2' when 8 then 'event2' when 9 then 'pack2' else 'legend' end
  end
$$;

create or replace function private.pass_reward(uid uuid, lvl int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare plan text := private.pass_plan(lvl); part text; ids int[] := '{}'; n_packs int := 0; n_special int := 0;
        ev text := private.active_event(); evids int[]; t text[] := '{}'; x int; a int; b int; c jsonb;
begin
  foreach part in array string_to_array(plan, '+') loop
    case
      when part = 'pack1' then n_packs := n_packs + 1; t := t || '1 Päckli'::text;
      when part = 'pack2' then n_packs := n_packs + 2; t := t || '2 Päckli'::text;
      when part = 'gold1' then ids := ids || private.pick(uid, array['goldv']); t := t || 'Gold-Sticker'::text;
      when part = 'gold2' then a := private.pick(uid, array['goldv']); b := private.pick(uid, array['goldv'], null, array[a]);
                               ids := ids || array[a, b]; t := t || '2 Gold-Sticker'::text;
      when part = 'sticker' then ids := ids || private.pick(uid, array['player', 'coaches', 'teamPhoto', 'teamLogo', 'category', 'club', 'logo']); t := t || 'Sticker'::text;
      when part = 'event2' then
        if ev is not null then
          select array_agg(id) into evids from public.stickers where event_id = ev and has_image;
          a := private.pick(uid, array['event'], evids); b := private.pick(uid, array['event'], evids, array[a]);
          ids := ids || array[a, b]; t := t || '2 Event-Sticker'::text;
        else n_packs := n_packs + 1; t := t || '1 Päckli (gerade kein Event)'::text; end if;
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
        -- Raphael-Booster: 10-fache Chance (etwa 1 zu 200)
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
  -- Sticker aus Mega/Booster stammen aus private.deal und sind schon gutgeschrieben
  if plan not in ('mega', 'booster') then foreach x in array ids loop perform private.give(uid, x); end loop; end if;
  if n_packs > 0 or n_special > 0 then
    update public.user_state set packs = least(packs + n_packs, 20), special_packs = special_packs + n_special where user_id = uid;
  end if;
  return jsonb_build_object('level', lvl, 'title', array_to_string(t, ' + '), 'cards', to_jsonb(ids), 'packs', n_packs, 'special', n_special, 'plan', plan);
end $$;

-- Die ganze Strecke für die Anzeige (ohne zu würfeln)
create or replace function public.pass_track() returns jsonb
language sql security definer set search_path = '' as $$
  select case when private.is_approved() then
    (select jsonb_agg(jsonb_build_object('level', l, 'plan', private.pass_plan(l)) order by l) from generate_series(1, 50) l) end
$$;

-- Wunsch-Sticker einlösen: NUR normale Album-Sticker (1-151) und Camp-Sticker. Raphael, Legenden usw. sind gesperrt.
-- Gold nach Wahl: nur Gold-Varianten.
create or replace function public.use_wish(p_kind text, p_id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; k text;
begin
  select * into s from public.user_state where user_id = uid for update;
  select kind into k from public.stickers where id = p_id and has_image;
  if p_kind = 'wish' then
    if s.wish_tokens <= 0 then raise exception 'kein_wunsch'; end if;
    if k is null or not ((p_id between 1 and 151) or k = 'camp') then raise exception 'sticker_ungueltig'; end if;
    update public.user_state set wish_tokens = wish_tokens - 1 where user_id = uid;
  elsif p_kind = 'gold' then
    if s.goldwish_tokens <= 0 then raise exception 'kein_wunsch'; end if;
    if k is distinct from 'goldv' then raise exception 'sticker_ungueltig'; end if;
    update public.user_state set goldwish_tokens = goldwish_tokens - 1 where user_id = uid;
  else raise exception 'unbekannt'; end if;
  perform private.give(uid, p_id);
  return private.state_json(uid) || jsonb_build_object('card', jsonb_build_object('id', p_id,
    'isNew', (select count from public.user_stickers where user_id = uid and sticker_id = p_id) = 1));
end $$;

create or replace function public.claim_level_reward() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; lvl int; l int; rewards jsonb := '[]'; ids int[] := '{}'; r jsonb;
begin
  s := private.daily(uid);
  select * into s from public.user_state where user_id = uid for update;
  lvl := least(50, 1 + floor(sqrt(greatest(private.xp(uid), 0) / 40.0))::int);
  if lvl <= s.level_claimed then return private.state_json(uid) || jsonb_build_object('rewards', rewards, 'cards', '[]'::jsonb); end if;
  for l in (s.level_claimed + 1)..lvl loop
    r := private.pass_reward(uid, l);
    rewards := rewards || r;
    ids := ids || array(select jsonb_array_elements_text(r->'cards')::int);
  end loop;
  update public.user_state set level_claimed = lvl where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('rewards', rewards,
    'cards', coalesce((select jsonb_agg(jsonb_build_object('id', c, 'isNew',
       (select u.count from public.user_stickers u where u.user_id = uid and u.sticker_id = c) = 1) order by o)
       from unnest(ids) with ordinality as z(c, o)), '[]'::jsonb));
end $$;

-- Bestehende Mitglieder: Pass beginnt beim heutigen Level (keine Flut beim Update)
update public.user_state u set level_claimed = greatest(u.level_claimed, least(50, 1 + floor(sqrt(greatest(private.xp(u.user_id), 0) / 40.0))::int));

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.claim_level_reward(), public.pass_track(), public.use_wish(text, int), public.spin_wheel(), public.leaderboard() from public, anon;
grant execute on function public.claim_level_reward(), public.pass_track(), public.use_wish(text, int), public.spin_wheel(), public.leaderboard() to authenticated;
