-- 019: Fizzy-Bros-Seite entfernt, Eventkarten als Sammel-Galerie (zählen nicht fürs Album), Mega-Glücksrad.
-- Sicher mehrfach ausführbar (idempotent).

-- ---------------------------------------------------------------- 1) Fizzy Bros entfernen
-- Wer Fizzy-Sticker hatte, verliert nichts: +100 XP pro eingeklebtem, 1 Päckli pro Exemplar (max. 20 Päckli).
update public.user_state s set bonus_xp = s.bonus_xp + z.xp, packs = least(s.packs + z.p, 20)
from (select u.user_id,
             100 * count(*) filter (where u.pasted)::int as xp,
             sum(u.count)::int as p
      from public.user_stickers u join public.stickers k on k.id = u.sticker_id
      where k.kind = 'fizzy' and u.count > 0 group by u.user_id) z
where z.user_id = s.user_id;
update public.trades set status = 'ungueltig', decided_at = now()
where status = 'offen' and exists (select 1 from unnest(give_ids || want_ids) x join public.stickers k on k.id = x where k.kind = 'fizzy');
update public.profiles p set avatar = null from public.stickers k where k.id = p.avatar and k.kind = 'fizzy';
delete from public.user_stickers u using public.stickers k where k.id = u.sticker_id and k.kind = 'fizzy';
update public.stickers set kind = 'retired', caption = 'Entfernt', full_name = null, has_image = false where kind = 'fizzy';

-- Spezial-Sticker ohne Fizzy
create or replace function private.random_special() returns int
language sql volatile set search_path = '' as $$
  select id from (
    select k.id, case when k.kind in ('holo', 'legend') then 2 when k.kind = 'goldv' then 0.15 else 4 end as w
    from public.stickers k where k.kind in ('holo', 'legend', 'goldv') and k.has_image
  ) s
  order by -ln(1 - random()) / s.w
  limit 1
$$;

-- ---------------------------------------------------------------- 2) Eventkarten (Galerie, nicht im Album)
-- Die alten Event-Sticker kommen als Eventkarten zurück. is_album() bleibt für sie false -> zählen nie fürs Album.
update public.stickers set kind = 'event', has_image = true
where event_id is not null and event_id in (select id from public.events) and kind = 'retired';

-- Eine Eventkarte des laufenden Events (zuerst eine, die man noch nicht hat). Ohne Event: null.
create or replace function private.pick_event_card(uid uuid) returns int
language sql volatile security definer set search_path = '' as $$
  select k.id from public.stickers k
  where k.kind = 'event' and k.has_image and k.event_id = private.active_event()
  order by (exists (select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = k.id and u.count > 0)), random()
  limit 1
$$;

create or replace function private.cal_plan(d int, n int) returns text
language sql immutable set search_path = '' as $$
  select case
    when d = n then 'special+legend'
    when d = n / 2 then 'wheel+pack1'
    when d % 6 = 0 then 'gold1'
    when d % 5 = 0 then 'holo'
    else case d % 4 when 1 then 'pack1' when 2 then 'event1+xp60' when 3 then 'sticker' else 'pack1' end
  end
$$;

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
      when part = 'event1' then
        x := private.pick_event_card(uid);
        if x is null then x := private.pick(uid, array['player', 'coaches', 'teamPhoto', 'teamLogo', 'category', 'club', 'logo']); t := t || 'Sticker'::text;
        else t := t || 'Eventkarte'::text; end if;
        ids := ids || x;
      when part = 'event2' then
        x := private.pick_event_card(uid);
        a := private.pick(uid, array['player', 'coaches', 'teamPhoto', 'teamLogo', 'category', 'club', 'logo']);
        if x is null then x := private.pick(uid, array['player', 'coaches', 'teamPhoto', 'teamLogo', 'category', 'club', 'logo'], null, array[a]); t := t || '2 Sticker'::text;
        else t := t || 'Eventkarte + Sticker'::text; end if;
        ids := ids || array[x, a];
      when part = 'sticker2' then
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

create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l_id int := private.lucky_id(private.today()); lucky_open boolean; is_lucky boolean := false; special int; sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int; ev_card int := null;
begin
  select s.lucky_day is distinct from private.today() into lucky_open from public.user_state s where s.user_id = uid;
  special := private.try_one_of_one(uid, case when guaranteed then 1.0 / 700 else 1.0 / 2000 end);
  if special is null and (guaranteed or random() < 1.0 / 25) then special := private.random_special(); end if;
  if special is not null and special <> 176 and exists (select 1 from public.stickers where id = special and kind in ('gold', 'fizzy', 'legend')) then
    insert into public.feed(user_id, kind, sticker) values (uid, 'special', special);
  end if;
  if random() < 1.0 / 8 then ev_card := private.pick_event_card(uid); end if;
  for i in 0..4 loop
    sid := case when i = 4 and special is not null then special
                when i = 3 and ev_card is not null then ev_card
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

-- ---------------------------------------------------------------- 3) Mega-Glücksrad
alter table public.user_state add column if not exists mega_spins int not null default 0;

create or replace function public.spin_wheel() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; r float; idx int; sid int;
        weights int[] := '{18,22,16,12,14,8,5,1,4}'; acc int := 0; i int;
begin
  s := private.daily(uid);
  if s.wheel_day = private.today() then
    if s.wheel_bonus <= 0 then raise exception 'heute_schon_gedreht'; end if;
    update public.user_state set wheel_bonus = wheel_bonus - 1 where user_id = uid;
  end if;
  r := random() * 100;
  for i in 1..9 loop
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
    when 4 then sid := private.random_album();
    when 5 then update public.user_state set bonus_xp = bonus_xp + 250 where user_id = uid;
    when 6 then sid := 260 + floor(random() * 12)::int;
    when 7 then sid := private.random_special();
    when 8 then update public.user_state set mega_spins = mega_spins + 1 where user_id = uid;
  end case;
  if sid is not null then
    insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end if;
  return private.state_json(uid) || jsonb_build_object('index', idx, 'sticker', sid, 'mega', idx = 8);
end $$;

create or replace function public.mega_wheel_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); n int;
begin
  select mega_spins into n from public.user_state where user_id = uid;
  return jsonb_build_object('spins', coalesce(n, 0));
end $$;

-- Mega-Rad: 35 % Legenden-Päckli (5 Sticker + 1 Legende), 35 % Gold-Sticker, 25 % Holo-Teamfoto, 5 % Raphael Moor.
create or replace function public.spin_mega() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); r float8; idx int; sid int; ids int[] := '{}'; c jsonb;
begin
  update public.user_state set mega_spins = mega_spins - 1 where user_id = uid and mega_spins > 0;
  if not found then raise exception 'kein_mega_dreh'; end if;
  r := random() * 100;
  if r < 5 then
    idx := 3;
    sid := private.try_one_of_one(uid, 1.0);
    if sid is null then idx := 1; end if;               -- Sicherheitsnetz: dann gibt es Gold
  elsif r < 40 then idx := 0;
  elsif r < 75 then idx := 1;
  else idx := 2; end if;
  if idx = 0 then
    for c in select * from jsonb_array_elements(private.deal(uid, false)) loop ids := ids || (c->>'id')::int; end loop;
    sid := private.give(uid, private.pick(uid, array['legend']));
    ids := ids || sid;
    insert into public.feed(user_id, kind, sticker) values (uid, 'special', sid);
  elsif idx = 1 then sid := private.give(uid, private.pick(uid, array['goldv']));
  elsif idx = 2 then sid := private.give(uid, private.pick(uid, array['holo']));
  else perform private.give(uid, sid);
  end if;
  if idx <> 0 then ids := array[sid]; end if;
  ids := array_remove(ids, null);
  return private.state_json(uid) || jsonb_build_object('index', idx, 'sticker', sid,
    'cards', coalesce((select jsonb_agg(jsonb_build_object('id', x, 'isNew',
       (select u.count from public.user_stickers u where u.user_id = uid and u.sticker_id = x) = 1) order by o)
       from unnest(ids) with ordinality as z(x, o)), '[]'::jsonb));
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.spin_wheel(), public.mega_wheel_state(), public.spin_mega() from public, anon;
grant execute on function public.spin_wheel(), public.mega_wheel_state(), public.spin_mega() to authenticated;

select 'ok' as status,
  (select count(*) from public.stickers where kind = 'fizzy') as fizzy_uebrig,
  (select count(*) from public.stickers where kind = 'event') as eventkarten,
  (select count(*) from public.stickers k where private.is_album(k.id) and k.kind = 'event') as eventkarten_im_album;
