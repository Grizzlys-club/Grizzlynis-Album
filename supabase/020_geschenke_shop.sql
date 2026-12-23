-- 020: Admin-Geschenke (Überraschung, z. B. zum Geburtstag), nächstes Päckli festlegen,
--      Grizzly-Coins (Spielgeld), Shop, Sticker-Fusion, Admin-Übersicht. Idempotent.

-- ---------------------------------------------------------------- Spalten
alter table public.user_state add column if not exists coins int not null default 0;
alter table public.user_state add column if not exists owned text[] not null default '{}';
alter table public.user_state add column if not exists equip jsonb not null default '{}'::jsonb;
alter table public.user_state add column if not exists coins_start boolean not null default false;
-- Startguthaben 300 Coins für alle (einmal)
update public.user_state set coins = coins + 300, coins_start = true where not coins_start;

-- Coins verdienen: jedes Mal wenn Bonus-XP dazukommen, gibt es halb so viele Coins.
create or replace function private.coins_from_xp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.bonus_xp > old.bonus_xp then new.coins := new.coins + (new.bonus_xp - old.bonus_xp) / 2; end if;
  return new;
end $$;
drop trigger if exists user_state_coins on public.user_state;
create trigger user_state_coins before update of bonus_xp on public.user_state
  for each row execute function private.coins_from_xp();

-- ---------------------------------------------------------------- Geschenke
create table if not exists public.gifts (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('stickers', 'gold', 'holo', 'legend', 'camp', 'packs', 'special', 'coins', 'wheel', 'mega')),
  amount int not null default 1 check (amount between 1 and 1000),
  ids int[] not null default '{}',
  message text check (char_length(message) <= 200),
  sent_by uuid,
  created_at timestamptz not null default now(),
  opened_at timestamptz
);
alter table public.gifts enable row level security;   -- kein direkter Zugriff, nur über Funktionen
create index if not exists gifts_user on public.gifts(user_id) where opened_at is null;

create table if not exists public.next_pack (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ids int[] not null check (cardinality(ids) between 1 and 5),
  set_by uuid,
  created_at timestamptz not null default now()
);
alter table public.next_pack enable row level security;

-- Nur gültige, sichtbare Sticker dürfen verschenkt / ins Päckli gelegt werden
create or replace function private.valid_ids(p_ids int[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(cardinality(p_ids), 0) > 0 and not exists (
    select 1 from unnest(p_ids) x left join public.stickers k on k.id = x
    where k.id is null or not k.has_image or k.kind = 'retired')
$$;

create or replace function public.admin_gift(p_user uuid, p_kind text, p_amount int, p_ids int[], p_message text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); gid bigint;
begin
  if not exists (select 1 from public.profiles where id = p_user and status = 'approved') then raise exception 'nicht_gefunden'; end if;
  if p_kind = 'stickers' and (not private.valid_ids(p_ids) or cardinality(p_ids) > 20) then raise exception 'sticker_ungueltig'; end if;
  if p_kind not in ('stickers', 'gold', 'holo', 'legend', 'camp', 'packs', 'special', 'coins', 'wheel', 'mega') then raise exception 'art_ungueltig'; end if;
  if p_amount is null or p_amount < 1 or p_amount > (case when p_kind = 'coins' then 1000 when p_kind in ('packs', 'special') then 20 else 10 end) then raise exception 'anzahl_ungueltig'; end if;
  insert into public.gifts(user_id, kind, amount, ids, message, sent_by)
  values (p_user, p_kind, p_amount, case when p_kind = 'stickers' then p_ids else '{}' end, nullif(trim(coalesce(p_message, '')), ''), me)
  returning id into gid;
  perform private.log('geschenk', p_user, jsonb_build_object('art', p_kind, 'anzahl', p_amount, 'ids', p_ids));
  return jsonb_build_object('id', gid);
end $$;

create or replace function public.admin_set_next_pack(p_user uuid, p_ids int[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  if not exists (select 1 from public.profiles where id = p_user and status = 'approved') then raise exception 'nicht_gefunden'; end if;
  if p_ids is null or cardinality(p_ids) = 0 then
    delete from public.next_pack where user_id = p_user;
    perform private.log('naechstes_paeckli_weg', p_user, '{}'::jsonb);
    return jsonb_build_object('ids', null);
  end if;
  if cardinality(p_ids) > 5 or not private.valid_ids(p_ids) then raise exception 'sticker_ungueltig'; end if;
  insert into public.next_pack(user_id, ids, set_by) values (p_user, p_ids, me)
  on conflict (user_id) do update set ids = excluded.ids, set_by = excluded.set_by, created_at = now();
  perform private.log('naechstes_paeckli', p_user, jsonb_build_object('ids', p_ids));
  return jsonb_build_object('ids', to_jsonb(p_ids));
end $$;

create or replace function public.admin_gift_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'gifts', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'user', p.display_name, 'kind', g.kind, 'amount', g.amount, 'ids', g.ids,
                'message', g.message, 'at', g.created_at, 'opened', g.opened_at) order by g.created_at desc)
              from (select * from public.gifts order by created_at desc limit 40) g join public.profiles p on p.id = g.user_id), '[]'::jsonb),
    'next', coalesce((select jsonb_agg(jsonb_build_object('userId', n.user_id, 'user', p.display_name, 'ids', n.ids, 'at', n.created_at))
              from public.next_pack n join public.profiles p on p.id = n.user_id), '[]'::jsonb));
end $$;

create or replace function public.admin_cancel_gift(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from public.gifts where id = p_id and opened_at is null;
  return public.admin_gift_overview();
end $$;

-- Mitglied: offene Geschenke sehen und auspacken
create or replace function public.my_gifts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'kind', g.kind, 'amount', g.amount, 'message', g.message, 'at', g.created_at) order by g.created_at)
          from public.gifts g where g.user_id = uid and g.opened_at is null), '[]'::jsonb);
end $$;

create or replace function public.open_gift(p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); g public.gifts; ids int[] := '{}'; x int; i int; c jsonb;
begin
  update public.gifts set opened_at = now() where id = p_id and user_id = uid and opened_at is null returning * into g;
  if not found then raise exception 'nicht_gefunden'; end if;
  case g.kind
    when 'stickers' then foreach x in array g.ids loop ids := ids || private.give(uid, x); end loop;
    when 'gold' then for i in 1..g.amount loop ids := ids || private.give(uid, private.pick(uid, array['goldv'], null, ids)); end loop;
    when 'holo' then for i in 1..g.amount loop ids := ids || private.give(uid, private.pick(uid, array['holo'], null, ids)); end loop;
    when 'legend' then for i in 1..g.amount loop ids := ids || private.give(uid, private.pick(uid, array['legend'], null, ids)); end loop;
    when 'camp' then for i in 1..g.amount loop ids := ids || private.give(uid, private.pick(uid, array['camp'], null, ids)); end loop;
    when 'packs' then update public.user_state set packs = least(packs + g.amount, 50) where user_id = uid;
    when 'special' then update public.user_state set special_packs = special_packs + g.amount where user_id = uid;
    when 'coins' then update public.user_state set coins = coins + g.amount where user_id = uid;
    when 'wheel' then update public.user_state set wheel_bonus = wheel_bonus + g.amount where user_id = uid;
    when 'mega' then update public.user_state set mega_spins = mega_spins + g.amount where user_id = uid;
  end case;
  ids := array_remove(ids, null);
  return private.state_json(uid) || jsonb_build_object('gift', jsonb_build_object('kind', g.kind, 'amount', g.amount, 'message', g.message),
    'cards', coalesce((select jsonb_agg(jsonb_build_object('id', y, 'isNew',
       (select u.count from public.user_stickers u where u.user_id = uid and u.sticker_id = y) = 1) order by o)
       from unnest(ids) with ordinality as z(y, o)), '[]'::jsonb));
end $$;

create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l_id int := private.lucky_id(private.today()); lucky_open boolean; is_lucky boolean := false; special int; sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int; ev_card int := null; forced int[];
begin
  select s.lucky_day is distinct from private.today() into lucky_open from public.user_state s where s.user_id = uid;
  special := private.try_one_of_one(uid, case when guaranteed then 1.0 / 700 else 1.0 / 2000 end);
  if special is null and (guaranteed or random() < 1.0 / 25) then special := private.random_special(); end if;
  if special is not null and special <> 176 and exists (select 1 from public.stickers where id = special and kind in ('gold', 'fizzy', 'legend')) then
    insert into public.feed(user_id, kind, sticker) values (uid, 'special', special);
  end if;
  -- vom Admin festgelegtes nächstes Päckli (einmalig)
  delete from public.next_pack n where n.user_id = uid returning n.ids into forced;
  if random() < 1.0 / 8 then ev_card := private.pick_event_card(uid); end if;
  for i in 0..4 loop
    sid := case when forced is not null and i < coalesce(cardinality(forced), 0) then forced[i + 1]
                when i = 4 and special is not null then special
                when i = 3 and ev_card is not null then ev_card
                when random() < 0.048 then 260 + floor(random() * 12)::int
                else private.random_album() end;
    if not (forced is not null and i < coalesce(cardinality(forced), 0)) and private.is_album(sid) and random() < 1.0 / 60 and exists (select 1 from public.stickers k where k.id = 1000 + sid and k.kind = 'goldv') then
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

-- ---------------------------------------------------------------- Shop (Spielgeld)
create or replace function private.shop_price(item text) returns int
language sql immutable set search_path = '' as $$
  select case item
    when 'theme:eis' then 400 when 'theme:gold' then 900 when 'theme:nacht' then 500 when 'theme:neon' then 700
    when 'theme:wald' then 400 when 'theme:lava' then 800
    when 'homebg:schnee' then 300 when 'homebg:sterne' then 450 when 'homebg:feuer' then 600 when 'homebg:aurora' then 750 when 'homebg:stadion' then 500
    when 'cover:gold' then 1000 when 'cover:winter' then 500 when 'cover:carbon' then 600 when 'cover:holo' then 1200 when 'cover:retro' then 450
    when 'packfx:blitz' then 350 when 'packfx:feuer' then 500 when 'packfx:schnee' then 400 when 'packfx:galaxie' then 900 when 'packfx:konfetti' then 300
    when 'item:paeckli' then 250 when 'item:spezial' then 1500 when 'item:rad' then 400
    else null end
$$;

create or replace function public.shop_buy(p_item text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); price int := private.shop_price(p_item); s public.user_state;
begin
  if price is null then raise exception 'unbekannt'; end if;
  select * into s from public.user_state where user_id = uid for update;
  if p_item not like 'item:%' and p_item = any(s.owned) then raise exception 'schon_gekauft'; end if;
  if s.coins < price then raise exception 'zu_wenig_coins'; end if;
  update public.user_state set coins = coins - price,
    owned = case when p_item like 'item:%' then owned else owned || p_item end,
    packs = case when p_item = 'item:paeckli' then least(packs + 1, 50) else packs end,
    special_packs = case when p_item = 'item:spezial' then special_packs + 1 else special_packs end,
    wheel_bonus = case when p_item = 'item:rad' then wheel_bonus + 1 else wheel_bonus end
  where user_id = uid;
  return private.state_json(uid);
end $$;

create or replace function public.shop_equip(p_slot text, p_item text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if p_slot not in ('theme', 'homebg', 'cover', 'packfx') then raise exception 'unbekannt'; end if;
  if p_item is null or p_item = '' then
    update public.user_state set equip = equip - p_slot where user_id = uid;
  else
    if split_part(p_item, ':', 1) <> p_slot or not exists (select 1 from public.user_state where user_id = uid and p_item = any(owned)) then raise exception 'nicht_gekauft'; end if;
    update public.user_state set equip = equip || jsonb_build_object(p_slot, p_item) where user_id = uid;
  end if;
  return private.state_json(uid);
end $$;

-- ---------------------------------------------------------------- Sticker-Fusion: 5 Doppelte -> 1 neuer + 10 Coins
create or replace function public.fuse(p_ids int[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); x int; n int; sid int; gold boolean := random() < 0.12;
begin
  perform 1 from public.user_state where user_id = uid for update;
  if p_ids is null or cardinality(p_ids) <> 5 then raise exception 'genau_5'; end if;
  for x in select distinct unnest(p_ids) loop
    n := (select count(*) from unnest(p_ids) y where y = x);
    if not private.is_album(x) or coalesce((select count from public.user_stickers where user_id = uid and sticker_id = x for update), 0) - n < 1 then
      raise exception 'keine_doppelten';
    end if;
  end loop;
  for x in select distinct unnest(p_ids) loop
    n := (select count(*) from unnest(p_ids) y where y = x);
    update public.user_stickers set count = count - n where user_id = uid and sticker_id = x;
  end loop;
  -- zuerst ein Sticker, der noch fehlt; mit 12 % eine Gold-Variante
  if gold then sid := private.pick(uid, array['goldv']); end if;
  if sid is null then
    select k.id into sid from public.stickers k
    where private.is_album(k.id) and k.has_image
    order by (exists (select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = k.id and u.count > 0)), random() limit 1;
  end if;
  perform private.give(uid, sid);
  update public.user_state set coins = coins + 10 where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('sticker', sid,
    'isNew', (select count from public.user_stickers where user_id = uid and sticker_id = sid) = 1);
end $$;

create or replace function private.state_json(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'packs', s.packs, 'specialPacks', s.special_packs, 'streak', s.streak, 'opened', s.opened, 'team', s.team,
    'quizDone', s.quiz_day = private.today(),
    'wheelDone', s.wheel_day = private.today() and s.wheel_bonus <= 0,
    'wheelBonus', s.wheel_bonus,
    'skillDone', s.skill_day = private.today(),
    'bonusXP', s.bonus_xp, 'dreamTeam', to_jsonb(s.dream_team), 'claimed', to_jsonb(s.claimed),
    'stickers', coalesce((select jsonb_agg(jsonb_build_array(u.sticker_id, u.count, u.pasted, u.gold_page) order by u.sticker_id)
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
    'coins', s.coins, 'owned', to_jsonb(s.owned), 'equip', s.equip,
    'gifts', (select count(*) from public.gifts g where g.user_id = uid and g.opened_at is null),
    'games', coalesce((select jsonb_object_agg(g.game, g.score) from public.game_plays g where g.user_id = uid and g.day = private.today()), '{}'::jsonb)
  )
  from public.user_state s where s.user_id = uid
$$;

-- ---------------------------------------------------------------- Admin-Übersicht: wer fehlt was, Coins
create or replace function public.admin_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'rarest', (select jsonb_agg(z) from (select k.id, k.caption, count(u.user_id) filter (where u.count > 0) as owners
               from public.stickers k left join public.user_stickers u on u.sticker_id = k.id
               where private.is_album(k.id) group by k.id, k.caption order by 3, k.id limit 15) z),
    'coinsTotal', (select coalesce(sum(coins), 0) from public.user_state),
    'shop', (select jsonb_object_agg(i, n) from (select unnest(owned) i, count(*) n from public.user_state group by 1) z),
    'giftsOpen', (select count(*) from public.gifts where opened_at is null),
    'members', (select jsonb_agg(z order by z.name) from (select p.id, p.display_name as name, s.coins, s.packs, s.last_day,
               (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and private.is_album(u.sticker_id)) as pasted
               from public.profiles p left join public.user_state s on s.user_id = p.id where p.status = 'approved') z));
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.admin_gift(uuid, text, int, int[], text), public.admin_set_next_pack(uuid, int[]), public.admin_gift_overview(),
  public.admin_cancel_gift(bigint), public.my_gifts(), public.open_gift(bigint), public.shop_buy(text), public.shop_equip(text, text),
  public.fuse(int[]), public.admin_overview() from public, anon;
grant execute on function public.admin_gift(uuid, text, int, int[], text), public.admin_set_next_pack(uuid, int[]), public.admin_gift_overview(),
  public.admin_cancel_gift(bigint), public.my_gifts(), public.open_gift(bigint), public.shop_buy(text), public.shop_equip(text, text),
  public.fuse(int[]), public.admin_overview() to authenticated;

select 'ok' as status, (select count(*) from public.user_state where coins_start) as mit_startguthaben;
