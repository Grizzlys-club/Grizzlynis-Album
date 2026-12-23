-- 024: Fünf neue Events (65 Motive), Sticker aufwerten, Vitrine, Sticker der Woche, Live-Penaltyduell, Matchtag-Tipps, Boss-Bär.
-- Alles läuft über geprüfte Funktionen; die neuen Tabellen sind für niemanden direkt lesbar oder änderbar.

-- ================================================================ Hilfe: bestehende Funktion an einer Stelle ergänzen
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;

-- ================================================================ Neue Events
insert into public.events(id, title, starts, ends) values
  ('silvester', 'Silvester', '2026-12-29', '2026-12-31'), ('sechselaeuten', 'Sechseläuten', '2027-04-16', '2027-04-19'), ('auffahrt', 'Auffahrt', '2027-05-06', '2027-05-09'),
  ('august', '1. August', '2027-07-30', '2027-08-01'), ('raebeliechtli', 'Räbeliechtli', '2027-11-01', '2027-11-14') on conflict (id) do nothing;
insert into public.stickers(id, kind, caption, landscape, has_image, event_id)
select e.base + n.o - 1, 'event', n.t, n.o = 7, true, e.id from (values
  ('silvester', 400, array['Prosit Grizzlys', 'Silvester-Team', 'Punkt Mitternacht', 'Gold-Logo', 'Raketen-Bär', 'Gala-Bär', 'Der ganze Verein', 'Grosses Feuerwerk', 'Glücksklee', 'Willkommen 2027', 'Disco-Kugel', 'Wunderkerzen-Bär', 'Party-Knaller']),
  ('sechselaeuten', 413, array['Zünfter-Logo', 'Zunft-Team', 'Der Böögg', 'Feuer-Logo', 'Steckenpferd-Bär', 'Fahnenträger', 'Der ganze Verein', 'Blumen-Bär', 'Trommler-Bär', 'Zürcher Türme', 'Holz-Logo', 'Fackel-Bär', 'Zunftfahne']),
  ('auffahrt', 426, array['Wander-Logo', 'Wander-Team', 'Heissluftballon', 'Wegweiser', 'Wander-Bär', 'Velo-Bär', 'Der ganze Verein', 'Ballon-Bär', 'Gipfel-Logo', 'Cervelat-Bär', 'Zelt-Abenteuer', 'Drachen-Bär', 'Wolken-Logo']),
  ('august', 439, array['1.-August-Logo', 'Rot-weisses Team', 'Lampion', 'Rot-weisses Logo', 'Fahnen-Bär', 'Feuerwerks-Bär', 'Der ganze Verein', 'Höhenfeuer', '1.-August-Weggen', 'Alphorn-Bär', 'Käse-Logo', 'Grosse Glocke', 'Feuerwerk am Berg']),
  ('raebeliechtli', 452, array['Mützen-Logo', 'Laternen-Team', 'Räbeliechtli', 'Leucht-Logo', 'Laternen-Bär', 'Räbenwagen', 'Der ganze Verein', 'Vollmond', 'Herbstlaub-Logo', 'Räben-Bär', 'Sternlaterne', 'Marroni-Bär', 'Glaslaterne'])) e(id, base, t),
  unnest(e.t) with ordinality n(t, o)
on conflict (id) do update set kind = 'event', caption = excluded.caption, landscape = excluded.landscape, has_image = true, event_id = excluded.event_id;

-- Laufen zwei Events gleichzeitig, gilt das kürzere (Silvester vor Weihnachten, 1. August vor Sommer)
create or replace function private.active_event() returns text language sql stable security definer set search_path = '' as $$
  select id from public.events where private.today() between starts and ends order by ends - starts, starts limit 1 $$;
/** Wie oft ein Event-Sticker im Päckli steckt: kurze Events viel öfter, damit man eine Chance hat */
create or replace function private.event_chance() returns float8 language sql stable security definer set search_path = '' as $$
  select case when ends - starts < 6 then 0.5 when ends - starts < 15 then 0.28 else 0.125 end from public.events where id = private.active_event() $$;
/** Mehrere verschiedene Event-Sticker, fehlende zuerst */
create or replace function private.event_cards(uid uuid, n int) returns int[] language sql volatile security definer set search_path = '' as $$
  select coalesce(array_agg(id), '{}') from (select k.id from public.stickers k where k.kind = 'event' and k.has_image and k.event_id = private.active_event()
    order by exists (select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = k.id and u.count > 0), random() limit n) z $$;
-- Kurze Events (bis 6 Tage): hinter jedem Türchen drei Event-Sticker. Bis 14 Tage: jeden zweiten Tag einer.
create or replace function private.cal_plan(d int, n int) returns text language sql immutable set search_path = '' as $$
  select case
    when n < 7 then case when d = n then 'ev3+special+legend' when d % 2 = 1 then 'ev3+pack1' else 'ev3+wheel' end
    when d = n then 'special+legend' || case when n < 15 then '+event1' else '' end
    when d = n / 2 then 'wheel+pack1'
    when d % 6 = 0 then 'gold1'
    when n < 15 and d % 2 = 1 then 'event1+pack1'
    when d % 5 = 0 then 'holo'
    else case d % 4 when 1 then 'pack1' when 2 then 'event1+xp60' when 3 then 'sticker' else 'pack1' end
  end $$;
select private.patch('private.grant_plan(uuid,text)', E'      when part = ''event2'' then', E'      when part = ''ev3'' then ids := ids || private.event_cards(uid, 3); t := t || ''3 Event-Sticker''::text;\n      when part = ''event2'' then');
insert into public.shop_items(id, cat, name, price, sort) values ('item:event', 'item', 'Event-Päckli (3 Event-Sticker)', 350, 3) on conflict (id) do nothing;

-- ================================================================ Sticker aufwerten: Silber und Diamant
alter table public.user_stickers add column if not exists tier smallint not null default 0;
insert into private.app_settings(key, value) values ('up_silver', '3'), ('up_diamond', '6'), ('week_chance', '12'), ('week_price', '300'), ('shoot_win', '30'), ('shoot_lose', '10'), ('shoot_max', '5'),
  ('boss_hp', '100'), ('tip_exact', '60'), ('tip_diff', '30'), ('tip_trend', '15'), ('shoot_on', 'true'), ('tips_on', 'true'), ('boss_on', 'true'), ('upgrade_on', 'true') on conflict (key) do nothing;
create or replace function public.upgrade_sticker(p_id int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); u public.user_stickers; need int; k text;
begin
  if not private.flag('upgrade_on') then raise exception 'zu_geschlossen'; end if;
  select kind into k from public.stickers where id = p_id;
  if k is null or k in ('oneofone', 'retired') then raise exception 'sticker_ungueltig'; end if;
  select * into u from public.user_stickers where user_id = uid and sticker_id = p_id and count > 0 for update;
  if u.user_id is null then raise exception 'sticker_ungueltig'; end if;
  if u.tier >= 2 then raise exception 'schon_diamant'; end if;
  need := private.num(case when u.tier = 0 then 'up_silver' else 'up_diamond' end)::int;
  if u.count - 1 < need then raise exception 'zu_wenig_doppelte'; end if;
  update public.user_stickers set count = count - need, tier = tier + 1 where user_id = uid and sticker_id = p_id;
  update public.user_state set bonus_xp = bonus_xp + case when u.tier = 0 then 60 else 200 end where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('tier', u.tier + 1);
end $$;

-- ================================================================ Vitrine
alter table public.user_state add column if not exists showcase int[] not null default '{}', add column if not exists week_bought date;
create table if not exists public.showcase_likes (owner uuid not null references public.profiles(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, at timestamptz not null default now(), primary key (owner, user_id));
create or replace function public.showcases() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(z.j order by z.me desc, z.likes desc, z.nm) from (
    select p.id = uid as me, p.display_name as nm, (select count(*) from public.showcase_likes l where l.owner = p.id) as likes,
      jsonb_build_object('id', p.id, 'me', p.id = uid, 'name', p.display_name, 'team', p.team, 'avatar', p.avatar, 'frame', s.frame, 'frame2', s.equip->>'frame2',
        'likes', (select count(*) from public.showcase_likes l where l.owner = p.id), 'liked', exists (select 1 from public.showcase_likes l where l.owner = p.id and l.user_id = uid),
        'items', it.a) as j
    from public.user_state s join public.profiles p on p.id = s.user_id and p.status = 'approved'
    cross join lateral (select jsonb_agg(jsonb_build_array(x.id, u.tier) order by x.o) a from unnest(s.showcase) with ordinality x(id, o) join public.user_stickers u on u.user_id = s.user_id and u.sticker_id = x.id and u.count > 0) it
    where it.a is not null) z), '[]'::jsonb);
end $$;
create or replace function public.showcase_set(p_ids int[]) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); n int := coalesce(cardinality(p_ids), 0);
begin
  if n > 6 or (select count(distinct x) from unnest(p_ids) x) <> n then raise exception 'ungueltige_vitrine'; end if;
  if (select count(*) from public.user_stickers where user_id = uid and count > 0 and pasted and sticker_id = any(p_ids)) <> n then raise exception 'nicht_eingeklebt'; end if;
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  update public.user_state set showcase = coalesce(p_ids, '{}') where user_id = uid;
  return public.showcases();
end $$;
create or replace function public.showcase_like(p_owner uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d int;
begin
  if p_owner = uid or not exists (select 1 from public.user_state s join public.profiles p on p.id = s.user_id and p.status = 'approved' where s.user_id = p_owner and cardinality(s.showcase) > 0) then raise exception 'nicht_gefunden'; end if;
  delete from public.showcase_likes where owner = p_owner and user_id = uid; get diagnostics d = row_count;
  if d = 0 then insert into public.showcase_likes(owner, user_id) values (p_owner, uid) on conflict do nothing; end if;
  return jsonb_build_object('liked', d = 0, 'likes', (select count(*) from public.showcase_likes where owner = p_owner));
end $$;

-- ================================================================ Sticker der Woche (Nummern 500 bis 999)
do $$ declare d text; begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conname = 'stickers_kind_check' and conrelid = 'public.stickers'::regclass;
  if d is not null and position('woche' in d) = 0 then
    alter table public.stickers drop constraint stickers_kind_check;
    execute 'alter table public.stickers add constraint stickers_kind_check ' || replace(d, 'ARRAY[', 'ARRAY[''woche''::text, ');
  end if;
end $$;
create table if not exists public.week_stickers (week date primary key, sticker int not null unique references public.stickers(id), base int not null references public.stickers(id));
create or replace function private.week_base() returns int language sql volatile security definer set search_path = '' as $$
  select k.id from public.stickers k where k.kind = 'player' and private.is_album(k.id) and k.has_image and not k.landscape
  order by exists (select 1 from public.week_stickers w where w.base = k.id), random() limit 1 $$;
create or replace function private.week_make() returns void language plpgsql volatile security definer set search_path = '' as $$
declare w date := private.week_start(); sid int := 500 + (w - date '2026-12-21') / 7; b int;
begin
  if sid not between 500 and 999 or exists (select 1 from public.week_stickers where week = w) then return; end if;
  perform pg_catalog.pg_advisory_xact_lock(hashtext('woche')); if exists (select 1 from public.week_stickers where week = w) then return; end if;
  b := private.week_base(); if b is null then return; end if;
  insert into public.stickers(id, kind, caption, full_name, landscape, has_image, base_id) select sid, 'woche', caption, full_name, false, true, id from public.stickers where id = b
    on conflict (id) do update set caption = excluded.caption, full_name = excluded.full_name, base_id = excluded.base_id;
  insert into public.week_stickers(week, sticker, base) values (w, sid, b);
end $$;
create or replace function private.week_json(uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', w.sticker, 'base', w.base, 'caption', k.caption, 'ends', w.week + 7, 'price', private.num('week_price'),
    'bought', coalesce((select week_bought = w.week from public.user_state where user_id = uid), false)) from public.week_stickers w join public.stickers k on k.id = w.sticker where w.week = private.week_start() $$;
create or replace function private.week_paste() returns trigger language plpgsql set search_path = '' as $$
begin if new.sticker_id between 500 and 999 then new.pasted := true; new.pasted_at := coalesce(new.pasted_at, now()); end if; return new; end $$;   -- kein Feld im Album, sondern eine eigene Wand
drop trigger if exists woche_einkleben on public.user_stickers;
create trigger woche_einkleben before insert on public.user_stickers for each row execute function private.week_paste();
create or replace function public.week_buy() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); w public.week_stickers; n int;
begin
  if not private.flag('shop_on') then raise exception 'shop_zu'; end if;
  perform private.week_make(); select * into w from public.week_stickers where week = private.week_start(); if w.week is null then raise exception 'unbekannt'; end if;
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  update public.user_state set week_bought = w.week where user_id = uid and week_bought is distinct from w.week; get diagnostics n = row_count;
  if n = 0 then raise exception 'schon_gekauft'; end if;
  perform private.move_coins(uid, -private.num('week_price')::int, 'woche', w.sticker::text); perform private.give(uid, w.sticker);
  return private.state_json(uid) || jsonb_build_object('sticker', w.sticker);
end $$;

-- Päckli: Event-Chance je nach Länge, Sticker der Woche an dritter Stelle
select private.patch('private.deal(uuid,boolean)', 'ev_card int := null; forced int[];', 'ev_card int := null; forced int[]; wk int := null;');
select private.patch('private.deal(uuid,boolean)', 'if random() < 1.0 / 8 then ev_card := private.pick_event_card(uid); end if;',
  'if random() < private.event_chance() then ev_card := private.pick_event_card(uid); end if;
  perform private.week_make(); if random() < private.num(''week_chance'') / 100 then select w.sticker into wk from public.week_stickers w where w.week = private.week_start(); end if;');
select private.patch('private.deal(uuid,boolean)', 'when i = 3 and ev_card is not null then ev_card', E'when i = 3 and ev_card is not null then ev_card\n                when i = 2 and wk is not null then wk');
select private.patch('public.get_state()', 's := private.daily(uid);', 's := private.daily(uid); perform private.week_make();');
select private.patch('public.shop_buy(text)', 'declare uid uuid := private.require_approved();', 'declare uid uuid := private.require_approved(); ids int[]; x int;');
select private.patch('public.shop_buy(text)', 'perform private.move_coins(uid, -price, ''shop'', p_item);', 'if p_item = ''item:event'' and private.active_event() is null then raise exception ''kein_event''; end if;
  perform private.move_coins(uid, -price, ''shop'', p_item);');
select private.patch('public.shop_buy(text)', 'return private.state_json(uid);', 'if p_item = ''item:event'' then
    ids := private.event_cards(uid, 3); foreach x in array ids loop perform private.give(uid, x); end loop;
    return private.state_json(uid) || jsonb_build_object(''rewards'', jsonb_build_array(jsonb_build_object(''title'', ''Event-Päckli'', ''cards'', to_jsonb(ids), ''packs'', 0, ''special'', 0, ''plan'', ''ev3'', ''door'', true)),
      ''cards'', (select jsonb_agg(jsonb_build_object(''id'', c, ''isNew'', (select u.count from public.user_stickers u where u.user_id = uid and u.sticker_id = c) = 1) order by o) from unnest(ids) with ordinality z(c, o)));
  end if;
  return private.state_json(uid);');

-- ================================================================ Live-Penaltyduell
create table if not exists public.presence (user_id uuid primary key references public.profiles(id) on delete cascade, at timestamptz not null default now());
create table if not exists public.shootouts (
  id uuid primary key default gen_random_uuid(), a uuid not null references public.profiles(id) on delete cascade, b uuid references public.profiles(id) on delete cascade, bot boolean not null default false,
  status text not null check (status in ('einladung', 'sucht', 'laeuft', 'fertig', 'weg')), round int not null default 0, sa int not null default 0, sb int not null default 0, pa int, pb int, miss_a int not null default 0, miss_b int not null default 0,
  deadline timestamptz, log jsonb not null default '[]', winner text, coins_a int not null default 0, coins_b int not null default 0, created_at timestamptz not null default now(), seen_a timestamptz not null default now(), ended_at timestamptz);
create index if not exists shootouts_a on public.shootouts(a, status); create index if not exists shootouts_b on public.shootouts(b, status);
create or replace function private.shoot_active(u uuid) returns uuid language sql stable security definer set search_path = '' as $$ select id from public.shootouts where status = 'laeuft' and (a = u or b = u) and deadline > now() - interval '2 minutes' order by created_at desc limit 1 $$;
create or replace function private.shoot_end(g uuid, w text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s public.shootouts; u uuid; side text; c int; n int;
begin
  update public.shootouts set status = 'fertig', winner = w, ended_at = now() where id = g and status = 'laeuft' returning * into s; if s.id is null then return; end if;
  foreach side in array array['a', 'b'] loop
    u := case side when 'a' then s.a else s.b end; continue when u is null;
    -- höchstens x belohnte Duelle am Tag, höchstens 3 davon gegen dieselbe Person
    select count(*) into n from public.shootouts x where x.ended_at >= (private.today()::timestamp at time zone 'Europe/Zurich') and ((x.a = u and x.coins_a > 0) or (x.b = u and x.coins_b > 0));
    c := case when w = side then private.num('shoot_win') when w = 'x' then (private.num('shoot_win') + private.num('shoot_lose')) / 2 else private.num('shoot_lose') end;
    if s.bot then c := c / 3; end if;
    if n >= private.num('shoot_max') or jsonb_array_length(s.log) < 4 then c := 0; end if;
    if not s.bot and (select count(*) from public.shootouts x where x.ended_at >= (private.today()::timestamp at time zone 'Europe/Zurich') and x.id <> s.id and x.coins_a > 0 and ((x.a = s.a and x.b = s.b) or (x.a = s.b and x.b = s.a))) >= 3 then c := 0; end if;
    if c > 0 then perform private.move_coins(u, c, 'duell', s.id::text); if side = 'a' then update public.shootouts set coins_a = c where id = g; else update public.shootouts set coins_b = c where id = g; end if; end if;
  end loop;
end $$;
/** Runde auswerten: gleiche Ecke = gehalten, gleiche Seite = meistens, daneben = selten, sonst Tor (selten Pfosten) */
create or replace function private.shoot_step(g uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s public.shootouts; sh text; z int; k int; res text; ra int; rb int; na int; nb int;
begin
  select * into s from public.shootouts where id = g for update; if s.id is null or s.status <> 'laeuft' then return; end if;
  if s.deadline < now() - interval '2 minutes' then update public.shootouts set status = 'weg', ended_at = now() where id = g; return; end if;
  if s.bot and s.pb is null and s.pa is not null then s.pb := floor(random() * 6); end if;
  if s.deadline < now() then
    if s.pa is null then s.pa := floor(random() * 6); s.miss_a := s.miss_a + 1; else s.miss_a := 0; end if;
    if s.pb is null then s.pb := floor(random() * 6); s.miss_b := s.miss_b + case when s.bot then 0 else 1 end; else s.miss_b := 0; end if;
  end if;
  if s.pa is null or s.pb is null then return; end if;
  sh := case when s.round % 2 = 0 then 'a' else 'b' end; z := case sh when 'a' then s.pa else s.pb end; k := case sh when 'a' then s.pb else s.pa end;
  res := case when z = k then 'halten' when z % 3 = k % 3 and random() < 0.7 then 'halten' when z / 3 = k / 3 and abs(z - k) = 1 and random() < 0.12 then 'halten' when random() < 0.05 then 'pfosten' else 'tor' end;
  if res = 'tor' then if sh = 'a' then s.sa := s.sa + 1; else s.sb := s.sb + 1; end if; end if;
  s.round := s.round + 1;
  update public.shootouts set round = s.round, sa = s.sa, sb = s.sb, pa = null, pb = null, miss_a = s.miss_a, miss_b = s.miss_b, deadline = now() + interval '20 seconds',
    log = log || jsonb_build_object('s', sh, 'z', z, 'k', k, 'r', res) where id = g;
  if s.miss_a >= 3 or s.miss_b >= 3 then perform private.shoot_end(g, case when s.miss_a >= 3 and s.miss_b >= 3 then 'x' when s.miss_a >= 3 then 'b' else 'a' end); return; end if;
  na := (s.round + 1) / 2; nb := s.round / 2; ra := greatest(0, 5 - na); rb := greatest(0, 5 - nb);                   -- geschossen / noch übrig
  if s.round <= 10 then
    if s.sa > s.sb + rb then perform private.shoot_end(g, 'a'); elsif s.sb > s.sa + ra then perform private.shoot_end(g, 'b'); end if;
  elsif s.round % 2 = 0 and s.sa <> s.sb then perform private.shoot_end(g, case when s.sa > s.sb then 'a' else 'b' end);
  end if;
  if s.round >= 20 then perform private.shoot_end(g, case when s.sa > s.sb then 'a' when s.sb > s.sa then 'b' else 'x' end); end if;
end $$;
create or replace function private.shoot_json(g uuid, u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'status', s.status, 'round', s.round, 'bot', s.bot, 'mine', case when s.a = u then s.sa else s.sb end, 'theirs', case when s.a = u then s.sb else s.sa end,
    'shooter', (s.round % 2 = 0) = (s.a = u), 'picked', (case when s.a = u then s.pa else s.pb end) is not null, 'opPicked', (case when s.a = u then s.pb else s.pa end) is not null,
    'left', greatest(0, extract(epoch from s.deadline - now()))::numeric(6, 1), 'op', case when s.bot then jsonb_build_object('name', 'Grizzly-Bot') else (select jsonb_build_object('name', p.display_name, 'avatar', p.avatar) from public.profiles p where p.id = case when s.a = u then s.b else s.a end) end,
    'log', coalesce((select jsonb_agg(jsonb_build_object('me', (x->>'s' = 'a') = (s.a = u), 'z', x->'z', 'k', x->'k', 'r', x->'r') order by o) from jsonb_array_elements(s.log) with ordinality q(x, o)), '[]'::jsonb),
    'result', case when s.status = 'fertig' then case when s.winner = 'x' then 'draw' when (s.winner = 'a') = (s.a = u) then 'win' else 'lose' end end, 'coins', case when s.a = u then s.coins_a else s.coins_b end)
  from public.shootouts s where s.id = g and (s.a = u or s.b = u) $$;
create or replace function private.shoot_guard(u uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.flag('shoot_on') then raise exception 'zu_geschlossen'; end if;
  perform pg_catalog.pg_advisory_xact_lock(hashtext('penalty'));                                                        -- Zuteilung immer nacheinander
  update public.shootouts set status = 'weg', ended_at = now() where (status = 'einladung' and created_at < now() - interval '3 minutes') or (status = 'sucht' and seen_a < now() - interval '15 seconds') or (status = 'laeuft' and deadline < now() - interval '2 minutes');
  if private.shoot_active(u) is not null then raise exception 'schon_im_spiel'; end if;
end $$;
create or replace function public.shoot_home() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d timestamptz := private.today()::timestamp at time zone 'Europe/Zurich';
begin
  insert into public.presence(user_id) values (uid) on conflict (user_id) do update set at = now();
  return jsonb_build_object('on', private.flag('shoot_on'), 'game', private.shoot_active(uid), 'win', private.num('shoot_win'), 'lose', private.num('shoot_lose'),
    'left', greatest(0, private.num('shoot_max') - (select count(*) from public.shootouts x where x.ended_at >= d and ((x.a = uid and x.coins_a > 0) or (x.b = uid and x.coins_b > 0)))),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', p.display_name, 'avatar', p.avatar) order by s.created_at desc) from public.shootouts s join public.profiles p on p.id = s.a where s.b = uid and s.status = 'einladung' and s.created_at > now() - interval '3 minutes'), '[]'::jsonb),
    'sent', (select jsonb_build_object('id', s.id, 'name', p.display_name) from public.shootouts s join public.profiles p on p.id = s.b where s.a = uid and s.status = 'einladung' and s.created_at > now() - interval '3 minutes' order by s.created_at desc limit 1),
    'people', coalesce((select jsonb_agg(z order by z.online desc, z.name) from (select p.id, p.display_name as name, p.team, p.avatar, coalesce(q.at > now() - interval '40 seconds', false) as online from public.profiles p left join public.presence q on q.user_id = p.id where p.status = 'approved' and p.id <> uid) z), '[]'::jsonb),
    'searching', exists (select 1 from public.shootouts where status = 'sucht' and a <> uid and seen_a > now() - interval '15 seconds'),
    'stats', (select jsonb_build_object('w', count(*) filter (where (winner = 'a') = (a = uid) and winner <> 'x'), 'x', count(*) filter (where winner = 'x'), 'l', count(*) filter (where (winner = 'a') <> (a = uid) and winner <> 'x')) from public.shootouts where status = 'fertig' and not bot and (a = uid or b = uid)),
    'top', coalesce((select jsonb_agg(z order by z.w desc, z.name) from (select p.display_name as name, p.avatar, p.id = uid as me, count(*) as w from public.shootouts s join public.profiles p on p.id = case s.winner when 'a' then s.a when 'b' then s.b end where s.status = 'fertig' and not s.bot and p.status = 'approved' group by p.id order by w desc limit 10) z), '[]'::jsonb));
end $$;
create or replace function public.shoot_new(p_opponent uuid, p_bot boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.shootouts;
begin
  perform private.shoot_guard(uid);
  update public.shootouts set status = 'weg', ended_at = now() where a = uid and status in ('einladung', 'sucht');         -- immer nur eine offene Anfrage
  if coalesce(p_bot, false) then insert into public.shootouts(a, bot, status, deadline) values (uid, true, 'laeuft', now() + interval '40 seconds') returning * into s;
  elsif p_opponent is not null then
    if p_opponent = uid or not exists (select 1 from public.profiles where id = p_opponent and status = 'approved') then raise exception 'ungueltig'; end if;
    if (select count(*) from public.shootouts where a = uid and b is not null and created_at > now() - interval '1 hour') >= 20 then raise exception 'zu_viele'; end if;
    insert into public.shootouts(a, b, status) values (uid, p_opponent, 'einladung') returning * into s;
    perform private.push_user(p_opponent, 'trade', 'Penaltyduell!', (select display_name from public.profiles where id = uid) || ' wartet auf dich. Du hast 3 Minuten.', 'shootout');
  else
    select * into s from public.shootouts where status = 'sucht' and a <> uid order by created_at limit 1 for update;
    if s.id is not null then update public.shootouts set b = uid, status = 'laeuft', deadline = now() + interval '40 seconds' where id = s.id returning * into s;
    else insert into public.shootouts(a, status) values (uid, 'sucht') returning * into s; end if;
  end if;
  return private.shoot_json(s.id, uid);
end $$;
create or replace function public.shoot_join(p_id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.shootouts;
begin
  perform private.shoot_guard(uid); select * into s from public.shootouts where id = p_id and b = uid and status = 'einladung' for update;
  if s.id is null then raise exception 'kein_duell'; end if; if private.shoot_active(s.a) is not null then raise exception 'gegner_spielt'; end if;
  update public.shootouts set status = 'weg', ended_at = now() where a = uid and status in ('einladung', 'sucht');
  update public.shootouts set status = 'laeuft', deadline = now() + interval '40 seconds' where id = p_id; return private.shoot_json(p_id, uid);
end $$;
create or replace function public.shoot_get(p_id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); r jsonb;
begin
  insert into public.presence(user_id) values (uid) on conflict (user_id) do update set at = now();
  update public.shootouts set seen_a = now() where id = p_id and a = uid and status = 'sucht';
  if exists (select 1 from public.shootouts where id = p_id and (a = uid or b = uid) and status = 'laeuft' and deadline < now()) then perform private.shoot_step(p_id); end if;
  r := private.shoot_json(p_id, uid); if r is null then raise exception 'kein_duell'; end if; return r;
end $$;
create or replace function public.shoot_pick(p_id uuid, p_round int, p_zone int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.shootouts;
begin
  if p_zone is null or p_zone not between 0 and 5 then raise exception 'ungueltig'; end if;
  select * into s from public.shootouts where id = p_id and (a = uid or b = uid) for update; if s.id is null then raise exception 'kein_duell'; end if;
  if s.status = 'laeuft' and s.round = p_round and s.deadline > now() then                                               -- eine Wahl pro Runde, danach nicht mehr änderbar
    if s.a = uid then update public.shootouts set pa = p_zone, miss_a = 0 where id = p_id and pa is null; else update public.shootouts set pb = p_zone, miss_b = 0 where id = p_id and pb is null; end if;
  end if;
  perform private.shoot_step(p_id); return private.shoot_json(p_id, uid);
end $$;
create or replace function public.shoot_leave(p_id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.shootouts;
begin
  select * into s from public.shootouts where id = p_id and (a = uid or b = uid) for update; if s.id is null then raise exception 'kein_duell'; end if;
  if s.status in ('einladung', 'sucht') then update public.shootouts set status = 'weg', ended_at = now() where id = p_id;
  elsif s.status = 'laeuft' then perform private.shoot_end(p_id, case when s.a = uid then 'b' else 'a' end); end if;
  return private.shoot_json(p_id, uid);
end $$;

-- ================================================================ Matchtag-Tipps
create table if not exists public.matches (id bigserial primary key, team text not null, opponent text not null, home boolean not null default true, place text not null default '', kickoff timestamptz not null, us int, them int, created_at timestamptz not null default now());
create table if not exists public.tips (match bigint not null references public.matches(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, us int not null, them int not null, coins int, at timestamptz not null default now(), primary key (match, user_id));
create or replace function private.match_json(m public.matches, uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'team', m.team, 'opponent', m.opponent, 'home', m.home, 'place', m.place, 'kickoff', m.kickoff, 'open', m.kickoff > now() and m.us is null, 'us', m.us, 'them', m.them, 'n', (select count(*) from public.tips t where t.match = m.id),
    'tip', (select jsonb_build_object('us', t.us, 'them', t.them, 'coins', t.coins) from public.tips t where t.match = m.id and t.user_id = uid),
    -- Tipps der anderen sieht man erst nach dem Anpfiff
    'all', case when m.kickoff <= now() or m.us is not null then coalesce((select jsonb_agg(jsonb_build_object('name', p.display_name, 'avatar', p.avatar, 'us', t.us, 'them', t.them, 'coins', t.coins, 'me', t.user_id = uid) order by t.coins desc nulls last, p.display_name) from public.tips t join public.profiles p on p.id = t.user_id where t.match = m.id), '[]'::jsonb) end) $$;
create or replace function public.tips_state() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return jsonb_build_object('on', private.flag('tips_on'), 'exact', private.num('tip_exact'), 'diff', private.num('tip_diff'), 'trend', private.num('tip_trend'),
    'next', coalesce((select jsonb_agg(private.match_json(m, uid) order by m.kickoff) from public.matches m where m.us is null and m.kickoff > now() - interval '14 days'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(private.match_json(m, uid) order by m.kickoff desc) from (select * from public.matches where us is not null order by kickoff desc limit 15) m), '[]'::jsonb),
    'top', coalesce((select jsonb_agg(z order by z.pts desc, z.name) from (select p.display_name as name, p.avatar, p.id = uid as me, sum(coalesce(t.coins, 0)) as pts, count(*) filter (where t.coins >= private.num('tip_exact')) as exact from public.tips t join public.profiles p on p.id = t.user_id where t.coins is not null and p.status = 'approved' group by p.id order by pts desc limit 20) z), '[]'::jsonb));
end $$;
create or replace function public.tip_set(p_match bigint, p_us int, p_them int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); m public.matches;
begin
  if not private.flag('tips_on') then raise exception 'zu_geschlossen'; end if;
  if p_us is null or p_them is null or p_us not between 0 and 40 or p_them not between 0 and 40 then raise exception 'tipp_ungueltig'; end if;
  select * into m from public.matches where id = p_match for share; if m.id is null then raise exception 'nicht_gefunden'; end if;
  if m.kickoff <= now() or m.us is not null then raise exception 'tipp_zu_spaet'; end if;
  insert into public.tips(match, user_id, us, them) values (p_match, uid, p_us, p_them) on conflict (match, user_id) do update set us = excluded.us, them = excluded.them, at = now();
  return public.tips_state();
end $$;

-- ================================================================ Boss-Bär: jede Woche ein neuer Gegner für den ganzen Verein
create table if not exists public.bosses (id bigserial primary key, week date not null unique, look int not null, name text not null, hp_max int not null check (hp_max > 0), hp int not null check (hp >= 0), defeated_at timestamptz, settled boolean not null default false);
create table if not exists public.boss_runs (id uuid primary key default gen_random_uuid(), boss bigint not null references public.bosses(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, day date not null default private.today(), started timestamptz not null default now(), finished timestamptz, dmg int not null default 0, reward int);
create index if not exists boss_runs_i on public.boss_runs(boss, user_id);
create or replace function private.boss_settle(bid bigint, won boolean) returns void language plpgsql volatile security definer set search_path = '' as $$
declare r record; c int; n int;
begin
  update public.bosses set settled = true where id = bid and not settled; get diagnostics n = row_count; if n = 0 then return; end if;
  for r in select z.*, row_number() over (order by z.d desc, z.f) as pos from (select user_id, sum(dmg) as d, min(finished) as f from public.boss_runs where boss = bid and finished is not null group by user_id having sum(dmg) >= 50) z loop
    c := case when won then 60 + case r.pos when 1 then 90 when 2 then 60 when 3 then 40 else 0 end else 30 end;
    insert into public.user_state(user_id) values (r.user_id) on conflict do nothing;
    perform private.move_coins(r.user_id, c, 'boss', bid::text);
    if won then update public.user_state set special_packs = special_packs + 1 where user_id = r.user_id; end if;
    update public.boss_runs set reward = c where id = (select id from public.boss_runs where boss = bid and user_id = r.user_id and finished is not null order by finished limit 1);
    perform private.push_user(r.user_id, 'events', case when won then 'Boss besiegt!' else 'Der Boss ist entkommen' end, case when won then '1 Spezial-Päckli und ' || c || ' Coins für dich.' else c || ' Coins für deinen Einsatz.' end, 'boss');
  end loop;
end $$;
create or replace function private.boss_make() returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare w date := private.week_start(); i bigint; k int; act int; hp0 int; o record;
begin
  select id into i from public.bosses where week = w; if i is not null and not exists (select 1 from public.bosses where week < w and not settled) then return i; end if;
  perform pg_catalog.pg_advisory_xact_lock(hashtext('boss'));
  for o in select id from public.bosses where week < w and not settled loop perform private.boss_settle(o.id, false); end loop;
  select id into i from public.bosses where week = w; if i is not null then return i; end if;
  k := ((w - date '2026-12-21') / 7) % 8; if k < 0 then k := k + 8; end if;
  select count(*) into act from public.user_state s join public.profiles p on p.id = s.user_id and p.status = 'approved' where s.last_day > private.today() - 10;
  hp0 := greatest(800, round((800 + 450 * act) * private.num('boss_hp') / 100))::int;                                   -- so stark, dass der Verein ihn gemeinsam schafft
  insert into public.bosses(week, look, name, hp_max, hp) values (w, k, (array['Frosti der Eisbär', 'Lava-Tatze', 'Schatten-Goalie', 'Gold-Brummer', 'Neon-Bär', 'Donner-Grizzly', 'Giftzahn', 'König Grimm'])[k + 1], hp0, hp0) returning id into i;
  return i;
end $$;
create or replace function private.boss_json(bid bigint, uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('on', private.flag('boss_on'), 'id', b.id, 'name', b.name, 'look', b.look, 'hp', b.hp, 'max', b.hp_max, 'ends', b.week + 7, 'defeated', b.defeated_at,
    'left', greatest(0, 3 - (select count(*) from public.boss_runs r where r.boss = b.id and r.user_id = uid and r.day = private.today() and r.finished is not null)),
    'mine', coalesce((select sum(dmg) from public.boss_runs r where r.boss = b.id and r.user_id = uid), 0), 'best', coalesce((select max(dmg) from public.boss_runs r where r.user_id = uid), 0), 'reward', (select sum(reward) from public.boss_runs r where r.boss = b.id and r.user_id = uid),
    'top', coalesce((select jsonb_agg(z order by z.dmg desc, z.name) from (select p.display_name as name, p.avatar, p.id = uid as me, sum(r.dmg) as dmg from public.boss_runs r join public.profiles p on p.id = r.user_id where r.boss = b.id and r.finished is not null group by p.id order by dmg desc limit 20) z), '[]'::jsonb),
    'last', (select jsonb_build_object('name', l.name, 'won', l.defeated_at is not null) from public.bosses l where l.week < b.week order by l.week desc limit 1)) from public.bosses b where b.id = bid $$;
create or replace function public.boss_state() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); begin return private.boss_json(private.boss_make(), uid); end $$;
create or replace function public.boss_start() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); b bigint; r uuid;
begin
  if not private.flag('boss_on') then raise exception 'zu_geschlossen'; end if; b := private.boss_make();
  if (select hp from public.bosses where id = b) = 0 then raise exception 'boss_besiegt'; end if;
  if (select count(*) from public.boss_runs where boss = b and user_id = uid and day = private.today() and finished is not null) >= 3 then raise exception 'keine_versuche'; end if;
  delete from public.boss_runs where user_id = uid and finished is null; insert into public.boss_runs(boss, user_id) values (b, uid) returning id into r; return jsonb_build_object('run', r);
end $$;
create or replace function public.boss_finish(p_run uuid, p_dmg int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); r public.boss_runs; b public.bosses; d int;
begin
  select * into b from public.bosses where id = (select boss from public.boss_runs where id = p_run and user_id = uid) for update;   -- immer zuerst der Boss, damit gleichzeitige Treffer sauber zählen
  select * into r from public.boss_runs where id = p_run and user_id = uid and finished is null for update; if r.id is null or b.id is null then raise exception 'kein_spiel'; end if;
  if (select count(*) from public.boss_runs where boss = b.id and user_id = uid and day = private.today() and finished is not null) >= 3 then raise exception 'keine_versuche'; end if;
  d := greatest(0, least(coalesce(p_dmg, 0), 400)); if now() - r.started < interval '25 seconds' then d := least(d, 40); end if; d := least(d, b.hp);
  update public.boss_runs set finished = now(), dmg = d where id = r.id;
  update public.bosses set hp = hp - d, defeated_at = case when hp - d = 0 then now() end where id = b.id and hp > 0;
  if b.hp > 0 and b.hp = d then perform private.boss_settle(b.id, true); end if;
  return private.state_json(uid) || jsonb_build_object('boss', private.boss_json(b.id, uid), 'dmg', d);
end $$;

-- ================================================================ Spielstand: Stufe pro Sticker, Sticker der Woche, neue Hinweise
select private.patch('private.state_json(uuid)', 'jsonb_build_array(u.sticker_id, u.count, u.pasted, u.gold_page)', 'jsonb_build_array(u.sticker_id, u.count, u.pasted, u.gold_page, u.tier)');
select private.patch('private.state_json(uuid)', '''today'', private.today(),', '''today'', private.today(), ''week'', private.week_json(uid), ''showcase'', to_jsonb(s.showcase),
    ''up'', jsonb_build_array(private.num(''up_silver''), private.num(''up_diamond'')),
    ''tipsOpen'', (select count(*) from public.matches m where m.us is null and m.kickoff > now() and not exists (select 1 from public.tips t where t.match = m.id and t.user_id = uid)),
    ''invites'', (select count(*) from public.shootouts g where g.b = uid and g.status = ''einladung'' and g.created_at > now() - interval ''3 minutes''),
    ''boss'', (select jsonb_build_object(''name'', b.name, ''hp'', b.hp, ''max'', b.hp_max, ''look'', b.look) from public.bosses b where b.week = private.week_start()),');
select private.patch('public.get_state()', 'perform private.week_make();', 'perform private.week_make(); if private.flag(''boss_on'') then perform private.boss_make(); end if;');
select private.patch('public.admin_reset_all(text)', 'delete from public.trades;', 'delete from public.shootouts; delete from public.boss_runs; delete from public.bosses; delete from public.tips; delete from public.showcase_likes; delete from public.trades;');
select private.patch('public.admin_set(text,text)', '(''market_on'', ''fusion_on'', ''shop_on'')', '(''market_on'', ''fusion_on'', ''shop_on'', ''shoot_on'', ''tips_on'', ''boss_on'', ''upgrade_on'')');
select private.patch('public.admin_set(text,text)', '(''dup_chance'', 0, 80)', '(''dup_chance'', 0, 80), (''up_silver'', 1, 20), (''up_diamond'', 1, 40), (''week_chance'', 0, 100), (''week_price'', 1, 20000), (''shoot_win'', 0, 500), (''shoot_lose'', 0, 500), (''shoot_max'', 0, 50), (''boss_hp'', 10, 1000), (''tip_exact'', 0, 1000), (''tip_diff'', 0, 1000), (''tip_trend'', 0, 1000)');

-- ================================================================ Admin: Matches, Boss, Sticker der Woche
create or replace function public.admin_play() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  perform private.week_make();
  return jsonb_build_object('matches', coalesce((select jsonb_agg(private.match_json(m, null) order by m.kickoff desc) from (select * from public.matches order by kickoff desc limit 60) m), '[]'::jsonb), 'boss', private.boss_json(private.boss_make(), me), 'week', private.week_json(me),
    'weekOwners', (select count(*) from public.user_stickers u join public.week_stickers w on w.sticker = u.sticker_id and w.week = private.week_start() where u.count > 0),
    'duels7', (select count(*) from public.shootouts where status = 'fertig' and ended_at > now() - interval '7 days'), 'upgrades', (select jsonb_build_array(count(*) filter (where tier = 1), count(*) filter (where tier = 2)) from public.user_stickers));
end $$;
create or replace function public.admin_match_save(p_id bigint, p_team text, p_opponent text, p_home boolean, p_place text, p_kickoff timestamptz, p_push boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); u record; i bigint; o text := left(btrim(coalesce(p_opponent, '')), 60);
begin
  if not private.valid_team(p_team) or length(o) < 2 or p_kickoff is null or p_kickoff > now() + interval '400 days' then raise exception 'match_ungueltig'; end if;
  if p_id is null then insert into public.matches(team, opponent, home, place, kickoff) values (p_team, o, coalesce(p_home, true), left(btrim(coalesce(p_place, '')), 60), p_kickoff) returning id into i;
  else update public.matches set team = p_team, opponent = o, home = coalesce(p_home, true), place = left(btrim(coalesce(p_place, '')), 60), kickoff = p_kickoff where id = p_id and us is null returning id into i; end if;
  if i is null then raise exception 'nicht_gefunden'; end if;
  if coalesce(p_push, false) then for u in select id from public.profiles where status = 'approved' and id <> me loop perform private.push_user(u.id, 'events', 'Neuer Match zum Tippen', p_team || ' gegen ' || o, 'tips'); end loop; end if;
  perform private.log('match', null, jsonb_build_object('nr', i, 'team', p_team, 'gegner', o)); return public.admin_play();
end $$;
create or replace function public.admin_match_result(p_id bigint, p_us int, p_them int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); m public.matches; t public.tips; c int; d int; have int;
begin
  if p_us is null or p_them is null or p_us not between 0 and 60 or p_them not between 0 and 60 then raise exception 'tipp_ungueltig'; end if;
  select * into m from public.matches where id = p_id for update; if m.id is null then raise exception 'nicht_gefunden'; end if;
  if m.kickoff > now() then raise exception 'match_nicht_gespielt'; end if;
  update public.matches set us = p_us, them = p_them where id = p_id;
  for t in select * from public.tips where match = p_id for update loop
    c := case when t.us = p_us and t.them = p_them then private.num('tip_exact') when t.us - t.them = p_us - p_them then private.num('tip_diff') when sign(t.us - t.them) = sign(p_us - p_them) then private.num('tip_trend') else 0 end;
    d := c - coalesce(t.coins, 0); select coins into have from public.user_state where user_id = t.user_id;                 -- Korrektur: nur der Unterschied wird gebucht, nie unter 0
    if d < 0 then d := -least(-d, coalesce(have, 0)); end if;
    if d <> 0 then perform private.move_coins(t.user_id, d, 'tipp', p_id::text); end if;
    if t.coins is null then perform private.push_user(t.user_id, 'events', 'Tipp ausgewertet', m.team || ' ' || p_us || ':' || p_them || ' ' || m.opponent || case when c > 0 then ' – +' || c || ' Coins' else '' end, 'tips'); end if;
    update public.tips set coins = c where match = p_id and user_id = t.user_id;
  end loop;
  perform private.log('match_resultat', null, jsonb_build_object('nr', p_id, 'resultat', p_us || ':' || p_them)); return public.admin_play();
end $$;
create or replace function public.admin_match_delete(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); begin delete from public.matches where id = p_id; if not found then raise exception 'nicht_gefunden'; end if; perform private.log('match_geloescht', null, jsonb_build_object('nr', p_id)); return public.admin_play(); end $$;
create or replace function public.admin_boss_hp(p_hp int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); b bigint := private.boss_make(); n int;
begin
  if p_hp is null or p_hp not between 1 and 200000 then raise exception 'ungueltig'; end if;
  update public.bosses set hp = p_hp, hp_max = greatest(hp_max, p_hp) where id = b and hp > 0; get diagnostics n = row_count; if n = 0 then raise exception 'boss_besiegt'; end if;
  perform private.log('boss', null, jsonb_build_object('leben', p_hp)); return public.admin_play();
end $$;
create or replace function public.admin_week_base(p_base int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); w public.week_stickers;
begin
  perform private.week_make(); select * into w from public.week_stickers where week = private.week_start() for update;
  if w.week is null or not exists (select 1 from public.stickers where id = p_base and private.is_album(id) and has_image and not landscape and kind in ('player', 'coaches')) then raise exception 'sticker_ungueltig'; end if;
  update public.week_stickers set base = p_base where week = w.week; update public.stickers s set base_id = b.id, caption = b.caption, full_name = b.full_name from public.stickers b where s.id = w.sticker and b.id = p_base;
  perform private.log('woche', null, jsonb_build_object('sticker', p_base)); return public.admin_play();
end $$;

-- ================================================================ Rechte
do $$ declare t text; begin
  foreach t in array array['showcase_likes', 'week_stickers', 'presence', 'shootouts', 'matches', 'tips', 'bosses', 'boss_runs'] loop
    execute 'alter table public.' || t || ' enable row level security'; execute 'revoke all on public.' || t || ' from public, anon, authenticated';
  end loop;
end $$;
revoke all on all sequences in schema public from anon, authenticated;
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
do $$ declare f text; begin
  foreach f in array array['get_state()', 'shop_buy(text)', 'admin_set(text,text)', 'admin_reset_all(text)', 'upgrade_sticker(int)', 'showcases()', 'showcase_set(int[])', 'showcase_like(uuid)', 'week_buy()', 'shoot_home()', 'shoot_new(uuid,boolean)', 'shoot_join(uuid)', 'shoot_get(uuid)', 'shoot_pick(uuid,int,int)', 'shoot_leave(uuid)',
    'tips_state()', 'tip_set(bigint,int,int)', 'boss_state()', 'boss_start()', 'boss_finish(uuid,int)', 'admin_play()', 'admin_match_save(bigint,text,text,boolean,text,timestamptz,boolean)', 'admin_match_result(bigint,int,int)', 'admin_match_delete(bigint)', 'admin_boss_hp(int)', 'admin_week_base(int)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
select 'ok' as status, (select count(*) from public.stickers where kind = 'event') as event_motive, (select count(*) from public.events) as events, private.active_event() as laeuft;
