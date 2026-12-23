-- 022: Version 2.0 – Pflichtprofil, Duell-Unentschieden, Kalender nur heute, Coins mit Protokoll, Shop mit 60 Artikeln,
--      Marktplatz (Festpreis + Auktion mit Reservierung), Münz-Spiele, Event-Motive, Admin-Steuerung.
-- Baut auf 020 und 021 auf. Löscht keine Spielstände. Mehrfach ausführbar.

-- ================================================================ 1) Einstellungen
insert into private.app_settings(key, value) values
  ('coin_rate', '0.5'), ('market_fee', '5'), ('market_max', '8'), ('market_min_price', '10'), ('market_max_price', '3000'),
  ('market_on', 'true'), ('fusion_on', 'true'), ('shop_on', 'true'), ('game_rounds', '3'), ('game_coins', '40'), ('deal_percent', '25'), ('fusion_coins', '10')
on conflict (key) do nothing;
create or replace function private.num(k text) returns numeric language sql stable security definer set search_path = '' as $$
  select (value #>> '{}')::numeric from private.app_settings where key = k $$;
create or replace function private.flag(k text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select value = 'true'::jsonb from private.app_settings where key = k), false) $$;

-- ================================================================ 2) Name und Team sind Pflicht
create or replace function private.valid_team(t text) returns boolean language sql immutable set search_path = '' as $$
  select btrim(coalesce(t, '')) in ('U9 Fällandä', 'U9 Schwerzi', 'U9 Volki', 'U11 Fällandä', 'U11 Schwerzi', 'U13 Fällandä', 'U13 Schwerzi',
    'U16 Fällandä', 'U16 Schwerzi', 'U18', 'Herren', 'Anderes') $$;

create or replace function public.request_access(p_name text, p_team text, p_relation text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'nicht_angemeldet' using errcode = '42501'; end if;
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) < 2 or char_length(p_name) > 40 then raise exception 'name_ungueltig'; end if;
  if not private.valid_team(p_team) then raise exception 'team_fehlt'; end if;
  update public.profiles set
    display_name = p_name,
    team = left(btrim(coalesce(p_team, '')), 40),
    relation = case when p_relation in ('spieler','eltern','trainer','andere') then p_relation else 'andere' end,
    note = left(btrim(coalesce(p_note, '')), 300),
    requested_at = now()
  where id = uid and status = 'pending';
  if not found then raise exception 'nicht_moeglich'; end if;
end $$;

-- Bestehende Mitglieder tragen fehlende Angaben nach (nur solange etwas fehlt)
create or replace function public.complete_profile(p_name text, p_team text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); p public.profiles;
begin
  p_name := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  select * into p from public.profiles where id = uid for update;
  if char_length(btrim(coalesce(p.display_name, ''))) >= 2 and private.valid_team(p.team) then raise exception 'schon_vollstaendig'; end if;
  if char_length(p_name) < 2 or char_length(p_name) > 40 then raise exception 'name_ungueltig'; end if;
  if not private.valid_team(p_team) then raise exception 'team_fehlt'; end if;
  update public.profiles set display_name = p_name, team = p_team where id = uid;
  perform private.log('profil', uid, jsonb_build_object('team', p_team));
  return jsonb_build_object('name', p_name, 'team', p_team);
end $$;

create or replace function public.admin_set_status(p_user uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); old public.access_status;
begin
  if p_user = me then raise exception 'nicht_dich_selbst'; end if;
  if p_status not in ('pending','approved','blocked') then raise exception 'status_ungueltig'; end if;
  select status into old from public.profiles where id = p_user and not is_admin for update;
  if not found then raise exception 'nicht_gefunden'; end if;
  update public.profiles set status = p_status::public.access_status, decided_at = now(), decided_by = me
   where id = p_user;
  if p_status = 'approved' and old <> 'approved' then
    perform private.push_user(p_user, 'news', 'Dein Zugang ist freigeschaltet!', 'Willkommen im Grizzlys-Stickeralbum – dein erstes Päckli wartet.', 'home');
  end if;
  perform private.log('status', p_user, jsonb_build_object('von', old, 'nach', p_status));
  return public.admin_users();
end $$;

-- Mitteilungen auch für Wartende: damit «Zugang freigeschaltet» ankommt
create or replace function public.push_subscribe_waiting(p_sub jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from public.profiles where id = uid and status in ('pending', 'approved')) then raise exception 'nicht_moeglich'; end if;
  if coalesce(p_sub->>'endpoint', '') !~ '^https://' or char_length(p_sub::text) > 2000 then raise exception 'ungueltig'; end if;
  insert into public.push_subs(endpoint, user_id, p256dh, auth, prefs) values (p_sub->>'endpoint', uid, p_sub->'keys'->>'p256dh', p_sub->'keys'->>'auth', '{"trade":true,"packs":true,"news":true,"events":true}')
  on conflict (endpoint) do update set user_id = uid, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.push_subs where endpoint in (select endpoint from public.push_subs where user_id = uid order by created_at desc offset 5);
  return jsonb_build_object('ok', true);
end $$;

-- ================================================================ 3) Duell: unentschieden = beide ein Päckli
create or replace function public.duel_answer(p_id uuid, p_index int, p_choice int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d public.duels; me_c boolean; ans int[]; sol int; ok boolean; total int; w uuid;
begin
  select * into d from public.duels where id = p_id and (challenger = uid or opponent = uid) for update;
  if d.id is null or d.status <> 'offen' then raise exception 'kein_duell'; end if;
  me_c := d.challenger = uid;
  ans := case when me_c then d.c_answers else d.o_answers end;
  if p_index <> coalesce(array_length(ans, 1), 0) then raise exception 'falsche_reihenfolge'; end if;
  total := jsonb_array_length(d.questions);
  sol := (d.questions -> p_index ->> 'answer')::int; ok := p_choice = sol;
  if (case when me_c then d.c_start else d.o_start end) is null
     or now() - (case when me_c then d.c_start else d.o_start end) > make_interval(secs => 20 * (p_index + 1) + 5) then ok := false; end if;
  if me_c then
    update public.duels set c_answers = c_answers || p_choice, c_correct = c_correct + ok::int,
      c_end = case when p_index + 1 >= total then now() end where id = p_id returning * into d;
  else
    update public.duels set o_answers = o_answers || p_choice, o_correct = o_correct + ok::int,
      o_end = case when p_index + 1 >= total then now() end where id = p_id returning * into d;
  end if;
  if d.c_end is not null and d.o_end is not null then
    w := case when d.c_correct > d.o_correct then d.challenger when d.o_correct > d.c_correct then d.opponent end;
    update public.duels set status = 'fertig', winner = w, rewarded = true where id = p_id;
    if w is not null then
      insert into public.user_state(user_id) values (w) on conflict do nothing;
      update public.user_state set bonus_xp = bonus_xp + 50 where user_id = w;
    else                                                                   -- unentschieden: beide bekommen ein Päckli
      insert into public.user_state(user_id) values (d.challenger), (d.opponent) on conflict do nothing;
      update public.user_state set packs = least(packs + 1, 50) where user_id in (d.challenger, d.opponent);
    end if;
    perform private.push_user(case when me_c then d.opponent else d.challenger end, 'trade', '⚔️ Duell fertig!', 'Schau, wer gewonnen hat.', 'duel');
  end if;
  return jsonb_build_object('right', ok, 'solution', sol, 'done', p_index + 1 >= total, 'state', private.state_json(uid));
end $$;

-- ================================================================ 4) Kalender: nur das Türchen von heute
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
  if p_day < today_i then raise exception 'tuer_verpasst'; end if;   -- nur das Türchen von heute
  insert into public.cal_opens (user_id, event_id, day) values (uid, e.id, p_day) on conflict do nothing;
  if not found then raise exception 'schon_offen'; end if;
  r := private.grant_plan(uid, private.cal_plan(p_day, n)) || jsonb_build_object('level', p_day, 'door', true);
  ids := array(select jsonb_array_elements_text(r->'cards')::int);
  return private.state_json(uid) || jsonb_build_object('rewards', jsonb_build_array(r),
    'cards', coalesce((select jsonb_agg(jsonb_build_object('id', c, 'isNew',
       (select u.count from public.user_stickers u where u.user_id = uid and u.sticker_id = c) = 1) order by o)
       from unnest(ids) with ordinality as z(c, o)), '[]'::jsonb));
end $$;

-- ================================================================ 5) Event-Motive statt Personen
-- 52 gestaltete Motive (13 pro Event: Logo, Bären-Team, Vereinsfoto). Die alten Personen-Eventkarten gehen in Coins zurück (40 pro Stück).
do $$ begin
  if not exists (select 1 from private.app_settings where key = 'eventmotive_done') then
    create temp table _ev(id int, ev text, name text) on commit drop;
    insert into _ev values (180, 'weihnachten', 'Logo mit Samichlausmütze'),
  (181, 'weihnachten', 'Samichlaus-Teamfoto'),
  (182, 'weihnachten', 'Grizzlys-Christbaumkugel'),
  (210, 'weihnachten', 'Lebkuchen-Logo'),
  (211, 'weihnachten', 'Bären-Schneekugel'),
  (212, 'weihnachten', 'Samichlaus-Grizzly'),
  (214, 'weihnachten', 'Ball-Christbaum'),
  (215, 'weihnachten', 'Päckli-Überraschung'),
  (216, 'weihnachten', 'Eis-Logo'),
  (217, 'weihnachten', 'Winter-Goalie'),
  (218, 'weihnachten', 'Advents-Logo'),
  (219, 'weihnachten', 'Schneebär'),
  (213, 'weihnachten', 'Vereinsfoto im Schnee'),
  (200, 'fasnacht', 'Maskenbär-Logo'),
  (201, 'fasnacht', 'Fasnachts-Teamfoto'),
  (202, 'fasnacht', 'Guggen-Grizzly'),
  (234, 'fasnacht', 'Goldene Plakette'),
  (235, 'fasnacht', 'Neon-Logo'),
  (236, 'fasnacht', 'Clown-Grizzly'),
  (238, 'fasnacht', 'Piraten-Grizzly'),
  (239, 'fasnacht', 'König Grizzly'),
  (240, 'fasnacht', 'Zauber-Grizzly'),
  (241, 'fasnacht', 'Konfetti-Kanone'),
  (242, 'fasnacht', 'Disco-Logo'),
  (243, 'fasnacht', 'Super-Grizzly'),
  (237, 'fasnacht', 'Vereinsfoto im Konfetti'),
  (183, 'ostern', 'Logo mit Hasenohren'),
  (184, 'ostern', 'Osterhasen-Teamfoto'),
  (185, 'ostern', 'Schoggi-Logo'),
  (222, 'ostern', 'Grizzlys-Osterei'),
  (223, 'ostern', 'Frisch geschlüpft'),
  (224, 'ostern', 'Osterkorb-Grizzly'),
  (226, 'ostern', 'Drei im Ei'),
  (227, 'ostern', 'Goldenes Osterei'),
  (244, 'ostern', 'Blumen-Grizzly'),
  (245, 'ostern', 'Wiesen-Logo'),
  (156, 'ostern', 'Eierlauf'),
  (157, 'ostern', 'Rüebli-Grizzly'),
  (225, 'ostern', 'Vereinsfoto im Grünen'),
  (206, 'sommer', 'Logo mit Sonnenbrille'),
  (207, 'sommer', 'Strand-Teamfoto'),
  (208, 'sommer', 'Logo-Glacé'),
  (246, 'sommer', 'Sandburg-Logo'),
  (247, 'sommer', 'Sommer-Pokal'),
  (248, 'sommer', 'Badespass'),
  (250, 'sommer', 'Surfer-Grizzly'),
  (251, 'sommer', 'Glacé-Grizzly'),
  (158, 'sommer', 'Wasserball'),
  (159, 'sommer', 'Beach-Goalie'),
  (203, 'sommer', 'Sonnenuntergang'),
  (204, 'sommer', 'Taucher-Grizzly'),
  (249, 'sommer', 'Vereinsfoto am Strand');
    perform set_config('grz.reason', 'eventkarten-umtausch', true);
    update public.user_state s set coins = s.coins + z.c from (select u.user_id, 40 * sum(u.count)::int as c from public.user_stickers u
      join public.stickers k on k.id = u.sticker_id where k.event_id is not null and k.id not in (select id from _ev) and u.count > 0 group by 1) z where z.user_id = s.user_id;
    update public.trades set status = 'ungueltig', decided_at = now() where status = 'offen'
      and exists (select 1 from unnest(give_ids || want_ids) x join public.stickers k on k.id = x where k.event_id is not null);
    update public.profiles p set avatar = null from public.stickers k where k.id = p.avatar and k.event_id is not null;
    delete from public.user_stickers u using public.stickers k where k.id = u.sticker_id and k.event_id is not null and k.id not in (select id from _ev);
    update public.stickers set kind = 'retired', has_image = false, caption = 'Entfernt', full_name = null where event_id is not null and id not in (select id from _ev);
    update public.stickers k set kind = 'event', has_image = true, event_id = e.ev, caption = e.name, full_name = e.name, landscape = e.id in (213, 237, 225, 249) from _ev e where e.id = k.id;
    insert into private.app_settings(key, value) values ('eventmotive_done', 'true');
  end if;
end $$;

-- ================================================================ 6) Coins: jede Bewegung wird protokolliert
create table if not exists public.coin_log (
  id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  delta int not null, balance int not null, reason text not null, ref text, at timestamptz not null default now());
alter table public.coin_log enable row level security;
create index if not exists coin_log_user on public.coin_log(user_id, at desc);
alter table public.user_state drop constraint if exists user_state_coins_check;
alter table public.user_state add constraint user_state_coins_check check (coins >= 0);
create or replace function private.coin_logger() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.coin_log(user_id, delta, balance, reason, ref)
  values (new.user_id, new.coins - old.coins, new.coins, coalesce(nullif(current_setting('grz.reason', true), ''), case when new.bonus_xp > old.bonus_xp then 'xp' else 'sonstiges' end), nullif(current_setting('grz.ref', true), ''));
  return null;
end $$;
drop trigger if exists user_state_coinlog on public.user_state;
create trigger user_state_coinlog after update on public.user_state for each row when (old.coins is distinct from new.coins) execute function private.coin_logger();
create or replace function private.coins_from_xp() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.bonus_xp > old.bonus_xp then new.coins := new.coins + floor((new.bonus_xp - old.bonus_xp) * private.num('coin_rate'))::int; end if;
  return new;
end $$;
-- Einzige Stelle, die Coins verschiebt: sperrt die Zeile, prüft das Guthaben, schreibt den Grund ins Protokoll.
create or replace function private.move_coins(uid uuid, d int, why text, r text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare b int;
begin
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  perform set_config('grz.reason', why, true); perform set_config('grz.ref', coalesce(r, ''), true);
  update public.user_state set coins = coins + d where user_id = uid and coins + d >= 0 returning coins into b;
  perform set_config('grz.reason', '', true); perform set_config('grz.ref', '', true);
  if b is null then raise exception 'zu_wenig_coins'; end if;
  return b;
end $$;

-- ================================================================ 7) Shop: 60 kosmetische Artikel + 3 Extras
create table if not exists public.shop_items (
  id text primary key, cat text not null, name text not null, price int not null check (price between 1 and 100000), sort int not null default 0,
  active boolean not null default true, until timestamptz, stock int check (stock is null or stock >= 0));
alter table public.shop_items enable row level security;
insert into public.shop_items(id, cat, name, price, sort) values
  ('theme:classic', 'theme', 'Grizzlys Classic', 150, 0),
  ('theme:wald', 'theme', 'Grizzly Forest', 400, 1),
  ('theme:eis', 'theme', 'Ice Arena', 450, 2),
  ('theme:nacht', 'theme', 'Midnight', 500, 3),
  ('theme:sturm', 'theme', 'Orange Storm', 600, 4),
  ('theme:neon', 'theme', 'Neon', 700, 5),
  ('theme:black', 'theme', 'Black Edition', 750, 6),
  ('theme:lava', 'theme', 'Fire Edition', 800, 7),
  ('theme:platin', 'theme', 'Platinum', 900, 8),
  ('theme:gold', 'theme', 'Champions Gold', 1200, 9),
  ('homebg:schnee', 'homebg', 'Schneefall', 300, 0),
  ('homebg:garderobe', 'homebg', 'Garderobe', 350, 1),
  ('homebg:sterne', 'homebg', 'Sternenhimmel', 450, 2),
  ('homebg:stadion', 'homebg', 'Flutlicht', 500, 3),
  ('homebg:parkett', 'homebg', 'Hallenparkett', 500, 4),
  ('homebg:feuer', 'homebg', 'Fire Edition', 600, 5),
  ('homebg:wald', 'homebg', 'Grizzly Forest', 600, 6),
  ('homebg:aurora', 'homebg', 'Polarlicht', 750, 7),
  ('homebg:playoff', 'homebg', 'Playoff-Nacht', 900, 8),
  ('homebg:konfetti', 'homebg', 'Meisterfeier', 1000, 9),
  ('cover:retro', 'cover', 'Retro', 450, 0),
  ('cover:winter', 'cover', 'Winter Edition', 500, 1),
  ('cover:leder', 'cover', 'Leder', 550, 2),
  ('cover:carbon', 'cover', 'Carbon', 600, 3),
  ('cover:parkett', 'cover', 'Hallenparkett', 650, 4),
  ('cover:nacht', 'cover', 'Midnight', 700, 5),
  ('cover:sturm', 'cover', 'Orange Storm', 800, 6),
  ('cover:gold', 'cover', 'Champions Gold', 1000, 7),
  ('cover:holo', 'cover', 'Holo', 1200, 8),
  ('cover:diamant', 'cover', 'Diamond', 1500, 9),
  ('packfx:konfetti', 'packfx', 'Konfetti', 300, 0),
  ('packfx:blitz', 'packfx', 'Blitz', 350, 1),
  ('packfx:schnee', 'packfx', 'Schneesturm', 400, 2),
  ('packfx:funken', 'packfx', 'Funkenregen', 450, 3),
  ('packfx:feuer', 'packfx', 'Fire Edition', 500, 4),
  ('packfx:kralle', 'packfx', 'Grizzly-Kralle', 600, 5),
  ('packfx:tor', 'packfx', 'Torjubel', 650, 6),
  ('packfx:rauch', 'packfx', 'Pyro-Rauch', 700, 7),
  ('packfx:galaxie', 'packfx', 'Galaxie', 900, 8),
  ('packfx:gold', 'packfx', 'Goldrausch', 1100, 9),
  ('wrap:carbon', 'wrap', 'Carbon', 500, 0),
  ('wrap:eis', 'wrap', 'Ice Arena', 550, 1),
  ('wrap:retro', 'wrap', 'Retro', 600, 2),
  ('wrap:gold', 'wrap', 'Champions Gold', 1000, 3),
  ('wrap:diamant', 'wrap', 'Diamond', 1400, 4),
  ('frame2:kralle', 'frame2', 'Krallenspur', 300, 0),
  ('frame2:eis', 'frame2', 'Eiskristall', 400, 1),
  ('frame2:feuer', 'frame2', 'Flammen', 500, 2),
  ('frame2:gold', 'frame2', 'Gold', 800, 3),
  ('frame2:diamant', 'frame2', 'Diamond', 1200, 4),
  ('sound:halle', 'sound', 'Halle', 300, 0),
  ('sound:retro', 'sound', 'Retro-Konsole', 350, 1),
  ('sound:stadion', 'sound', 'Stadion', 500, 2),
  ('sound:magie', 'sound', 'Kristall', 500, 3),
  ('sound:kino', 'sound', 'Kino', 700, 4),
  ('effect:puls', 'effect', 'Pulsierender Rand', 400, 0),
  ('effect:schweif', 'effect', 'Lichtschweif', 450, 1),
  ('effect:ball', 'effect', 'Unihockeybälle', 500, 2),
  ('effect:spur', 'effect', 'Bärentatzen', 550, 3),
  ('effect:glanz', 'effect', 'Diamantstaub', 800, 4),
  ('item:paeckli', 'item', '1 Päckli', 250, 0),
  ('item:rad', 'item', 'Glücksrad-Dreh', 400, 1),
  ('item:spezial', 'item', 'Spezial-Päckli', 1500, 2)
on conflict (id) do nothing;
-- Zwei limitierte Artikel (Stückzahl gilt für alle zusammen; im Admin-Bereich änderbar)
update public.shop_items set stock = 30 where id in ('cover:diamant', 'wrap:diamant') and stock is null and not exists (select 1 from public.coin_log where reason = 'shop');

-- Tagesangebot: jeden Tag drei andere Artikel günstiger (für alle gleich, vom Datum bestimmt)
create or replace function private.deals() returns text[] language sql stable security definer set search_path = '' as $$
  select array(select id from public.shop_items where active and cat <> 'item' and (until is null or until > now()) order by md5(id || private.today()::text) limit 3) $$;
create or replace function private.shop_price(item text) returns int language sql stable security definer set search_path = '' as $$
  select case when item = any(private.deals()) then greatest(1, round(price * (100 - private.num('deal_percent')) / 100))::int else price end
  from public.shop_items where id = item and active and (until is null or until > now()) and (stock is null or stock > 0) $$;
create or replace function public.shop_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d text[] := private.deals();
begin
  return jsonb_build_object('on', private.flag('shop_on'), 'deals', to_jsonb(d), 'items', (select jsonb_agg(jsonb_build_object('id', id, 'cat', cat, 'name', name, 'price', private.shop_price(id), 'full', price,
    'until', until, 'stock', stock) order by cat, sort) from public.shop_items where active and (until is null or until > now())));
end $$;
create or replace function public.shop_buy(p_item text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); i public.shop_items; s public.user_state; price int;
begin
  if not private.flag('shop_on') then raise exception 'shop_zu'; end if;
  select * into i from public.shop_items where id = p_item for update;
  price := private.shop_price(p_item);
  if i.id is null or price is null then raise exception 'unbekannt'; end if;
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  select * into s from public.user_state where user_id = uid for update;
  if i.cat <> 'item' and p_item = any(s.owned) then raise exception 'schon_gekauft'; end if;
  perform private.move_coins(uid, -price, 'shop', p_item);
  if i.stock is not null then update public.shop_items set stock = stock - 1 where id = p_item; end if;
  update public.user_state set
    owned = case when i.cat = 'item' then owned else owned || p_item end,
    packs = case when p_item = 'item:paeckli' then least(packs + 1, 50) else packs end,
    special_packs = case when p_item = 'item:spezial' then least(special_packs + 1, 20) else special_packs end,
    wheel_bonus = case when p_item = 'item:rad' then wheel_bonus + 1 else wheel_bonus end
  where user_id = uid;
  return private.state_json(uid);
end $$;
create or replace function public.shop_equip(p_slot text, p_item text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if p_slot not in ('theme', 'homebg', 'cover', 'packfx', 'wrap', 'frame2', 'sound', 'effect') then raise exception 'unbekannt'; end if;
  if coalesce(p_item, '') = '' then update public.user_state set equip = equip - p_slot where user_id = uid;
  else
    if split_part(p_item, ':', 1) <> p_slot or not exists (select 1 from public.user_state where user_id = uid and p_item = any(owned)) then raise exception 'nicht_gekauft'; end if;
    update public.user_state set equip = equip || jsonb_build_object(p_slot, p_item) where user_id = uid;
  end if;
  return private.state_json(uid);
end $$;
create or replace function public.coin_history() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(z) from (select delta, balance, reason, ref, at from public.coin_log where user_id = uid order by at desc, id desc limit 80) z), '[]'::jsonb);
end $$;

-- ================================================================ 8) Marktplatz
create table if not exists public.market_listings (
  id bigserial primary key, seller uuid not null references public.profiles(id) on delete cascade, sticker int not null references public.stickers(id),
  mode text not null check (mode in ('fix', 'auktion')), price int not null check (price > 0),
  bid int, bidder uuid references public.profiles(id) on delete set null, bids int not null default 0,
  status text not null default 'offen' check (status in ('offen', 'verkauft', 'zurueck', 'abgelaufen')),
  buyer uuid references public.profiles(id) on delete set null, sold int, created_at timestamptz not null default now(), ends_at timestamptz not null, closed_at timestamptz);
alter table public.market_listings enable row level security;
create index if not exists market_open on public.market_listings(status, ends_at);
create index if not exists market_sticker on public.market_listings(sticker, closed_at desc);
create table if not exists public.market_watch (user_id uuid not null references public.profiles(id) on delete cascade, listing bigint not null references public.market_listings(id) on delete cascade, primary key (user_id, listing));
alter table public.market_watch enable row level security;

-- Übergabe an genau einen Käufer: Sticker zum Käufer, Coins minus Gebühr zum Verkäufer
create or replace function private.market_deliver(l public.market_listings, who uuid, amount int) returns void language plpgsql security definer set search_path = '' as $$
declare fee int := ceil(amount * private.num('market_fee') / 100.0)::int; nm text := (select coalesce(caption, 'Sticker') from public.stickers where id = l.sticker);
begin
  update public.market_listings set status = 'verkauft', buyer = who, sold = amount, closed_at = now() where id = l.id;
  perform private.give(who, l.sticker);
  perform private.move_coins(l.seller, amount - fee, 'verkauf', l.id::text);
  perform private.push_user(l.seller, 'trade', 'Verkauft!', nm || ' für ' || amount || ' Coins.', 'market');
  if l.mode = 'auktion' then perform private.push_user(who, 'trade', 'Auktion gewonnen!', nm || ' gehört jetzt dir.', 'market'); end if;
end $$;
-- Abgelaufene Angebote abschliessen (läuft bei jedem Marktplatz-Aufruf mit; jede Zeile gesperrt, also nie doppelt)
create or replace function private.market_settle() returns void language plpgsql security definer set search_path = '' as $$
declare l public.market_listings;
begin
  for l in select * from public.market_listings where status = 'offen' and ends_at <= now() order by id for update skip locked limit 50 loop
    if l.mode = 'auktion' and l.bidder is not null then perform private.market_deliver(l, l.bidder, l.bid);
    else
      update public.market_listings set status = 'abgelaufen', closed_at = now() where id = l.id;
      perform private.give(l.seller, l.sticker);
      if l.mode = 'auktion' and l.bid is not null then null; end if;
    end if;
  end loop;
end $$;
create or replace function private.market_json(l public.market_listings, uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', l.id, 'sticker', l.sticker, 'mode', l.mode, 'price', l.price, 'bid', l.bid, 'bids', l.bids, 'status', l.status, 'ends', l.ends_at, 'at', l.created_at,
    'closed', l.closed_at, 'sold', l.sold, 'mine', l.seller = uid, 'leading', l.bidder = uid, 'bought', l.buyer = uid,
    'seller', (select display_name from public.profiles where id = l.seller), 'watch', exists (select 1 from public.market_watch w where w.listing = l.id and w.user_id = uid)) $$;
create or replace function public.market_state() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  perform private.market_settle();
  return jsonb_build_object('on', private.flag('market_on'), 'fee', private.num('market_fee'), 'min', private.num('market_min_price'), 'max', private.num('market_max_price'), 'limit', private.num('market_max'),
    'open', coalesce((select jsonb_agg(private.market_json(l, uid) order by l.ends_at) from (select * from public.market_listings where status = 'offen' order by ends_at limit 300) l), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(private.market_json(l, uid) order by l.closed_at desc) from (select * from public.market_listings where status <> 'offen' and (seller = uid or buyer = uid) order by closed_at desc limit 60) l), '[]'::jsonb),
    'state', private.state_json(uid));
end $$;
create or replace function public.market_prices(p_sticker int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_approved();
  return coalesce((select jsonb_agg(jsonb_build_object('at', closed_at, 'price', sold) order by closed_at) from (select closed_at, sold from public.market_listings where sticker = p_sticker and status = 'verkauft' order by closed_at desc limit 30) z), '[]'::jsonb);
end $$;
create or replace function public.market_sell(p_sticker int, p_mode text, p_price int, p_hours int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); k text; n int;
begin
  if not private.flag('market_on') then raise exception 'markt_zu'; end if;
  if p_mode not in ('fix', 'auktion') or p_hours not in (6, 24, 72) then raise exception 'ungueltig'; end if;
  if p_price is null or p_price < private.num('market_min_price') or p_price > private.num('market_max_price') then raise exception 'preis_ungueltig'; end if;
  select kind into k from public.stickers where id = p_sticker and has_image;
  if k is null or k in ('oneofone', 'retired') then raise exception 'nicht_handelbar'; end if;
  perform pg_catalog.pg_advisory_xact_lock(hashtext('markt:' || uid::text));
  if (select count(*) from public.market_listings where seller = uid and status = 'offen') >= private.num('market_max') then raise exception 'zu_viele_angebote'; end if;
  -- Reservieren: der doppelte Sticker verlässt sofort die Sammlung, einer bleibt immer
  update public.user_stickers set count = count - 1 where user_id = uid and sticker_id = p_sticker and count >= 2 returning count into n;
  if n is null then raise exception 'keine_doppelten'; end if;
  insert into public.market_listings(seller, sticker, mode, price, ends_at) values (uid, p_sticker, p_mode, p_price, now() + make_interval(hours => p_hours));
  return public.market_state();
end $$;
create or replace function private.market_guard(uid uuid, l public.market_listings) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if l.id is null or l.status <> 'offen' or l.ends_at <= now() then raise exception 'angebot_weg'; end if;
  if l.seller = uid then raise exception 'eigenes_angebot'; end if;
  -- gegen Zweitkonten: höchstens 5 Geschäfte pro Tag zwischen denselben zwei Personen
  if (select count(*) from public.market_listings m where m.status = 'verkauft' and m.closed_at > now() - interval '1 day' and ((m.seller = l.seller and m.buyer = uid) or (m.seller = uid and m.buyer = l.seller))) >= 5 then raise exception 'zu_oft_gleiche_person'; end if;
end $$;
create or replace function public.market_buy(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); l public.market_listings;
begin
  if not private.flag('market_on') then raise exception 'markt_zu'; end if;
  select * into l from public.market_listings where id = p_id for update;
  perform private.market_guard(uid, l);
  if l.mode <> 'fix' then raise exception 'ungueltig'; end if;
  perform private.move_coins(uid, -l.price, 'kauf', l.id::text);
  perform private.market_deliver(l, uid, l.price);
  return public.market_state();
end $$;
create or replace function public.market_bid(p_id bigint, p_amount int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); l public.market_listings; need int;
begin
  if not private.flag('market_on') then raise exception 'markt_zu'; end if;
  select * into l from public.market_listings where id = p_id for update;
  perform private.market_guard(uid, l);
  if l.mode <> 'auktion' then raise exception 'ungueltig'; end if;
  if l.bidder = uid then raise exception 'schon_vorne'; end if;
  need := case when l.bid is null then l.price else l.bid + greatest(1, ceil(l.bid * 0.05))::int end;
  if p_amount is null or p_amount < need then raise exception 'gebot_zu_tief'; end if;
  if p_amount > private.num('market_max_price') * 2 then raise exception 'preis_ungueltig'; end if;
  perform private.move_coins(uid, -p_amount, 'gebot', l.id::text);                                    -- Gebot ist sofort gedeckt
  if l.bidder is not null then
    perform private.move_coins(l.bidder, l.bid, 'gebot-zurueck', l.id::text);
    perform private.push_user(l.bidder, 'trade', 'Du wurdest überboten', 'Jemand bietet ' || p_amount || ' Coins.', 'market');
  end if;
  update public.market_listings set bid = p_amount, bidder = uid, bids = bids + 1,
    ends_at = case when ends_at < now() + interval '2 minutes' then now() + interval '2 minutes' else ends_at end where id = p_id;   -- kein Wegschnappen in letzter Sekunde
  return public.market_state();
end $$;
create or replace function public.market_cancel(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); l public.market_listings;
begin
  select * into l from public.market_listings where id = p_id and seller = uid for update;
  if l.id is null or l.status <> 'offen' then raise exception 'angebot_weg'; end if;
  if l.bidder is not null then raise exception 'gebot_vorhanden'; end if;
  update public.market_listings set status = 'zurueck', closed_at = now() where id = p_id;
  perform private.give(uid, l.sticker);
  return public.market_state();
end $$;
create or replace function public.market_watch_toggle(p_id bigint) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  delete from public.market_watch where user_id = uid and listing = p_id; if found then return false; end if;
  if (select count(*) from public.market_watch where user_id = uid) >= 100 then raise exception 'zu_viele'; end if;
  insert into public.market_watch(user_id, listing) select uid, id from public.market_listings where id = p_id; return found;
end $$;

-- ================================================================ 9) Münz-Spiele (Start auf dem Server, Zeit und Punkte plausibel, Tageslimit)
create table if not exists public.arcade_runs (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, game text not null,
  day date not null default private.today(), started timestamptz not null default now(), finished timestamptz, score int, coins int);
alter table public.arcade_runs enable row level security;
create index if not exists arcade_user on public.arcade_runs(user_id, game, day);
create or replace function private.arcade_rule(g text) returns table(min_secs int, max_score int) language sql immutable set search_path = '' as $$
  select v.a, v.b from (values ('goalie', 18, 40), ('slalom', 12, 60), ('puzzle', 5, 100), ('torwand', 10, 30)) v(g, a, b) where v.g = $1 $$;
create or replace function public.arcade_state() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return jsonb_build_object('rounds', private.num('game_rounds'), 'max', private.num('game_coins'),
    'games', coalesce((select jsonb_object_agg(game, j) from (select game, jsonb_build_object('today', count(*) filter (where day = private.today() and coins > 0), 'best', max(score)) j from public.arcade_runs where user_id = uid and finished is not null group by game) z), '{}'::jsonb));
end $$;
create or replace function public.arcade_start(p_game text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); r uuid;
begin
  if not exists (select 1 from private.arcade_rule(p_game)) then raise exception 'unbekannt'; end if;
  delete from public.arcade_runs where user_id = uid and finished is null;                              -- immer nur ein offenes Spiel
  insert into public.arcade_runs(user_id, game) values (uid, p_game) returning id into r; return jsonb_build_object('id', r);
end $$;
create or replace function public.arcade_finish(p_run uuid, p_score int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); r public.arcade_runs; rule record; sc int; n int; c int := 0;
begin
  select * into r from public.arcade_runs where id = p_run and user_id = uid and finished is null for update;
  if r.id is null then raise exception 'kein_spiel'; end if;
  select * into rule from private.arcade_rule(r.game);
  sc := greatest(0, least(coalesce(p_score, 0), rule.max_score));
  if now() - r.started < make_interval(secs => rule.min_secs) then sc := least(sc, rule.max_score / 5); end if;   -- zu schnell: nur wenig Punkte
  select count(*) into n from public.arcade_runs where user_id = uid and game = r.game and day = private.today() and coins > 0;
  if n < private.num('game_rounds') then c := round(private.num('game_coins') * sc / rule.max_score)::int; end if;
  update public.arcade_runs set finished = now(), score = sc, coins = c where id = r.id;
  if c > 0 then perform private.move_coins(uid, c, 'spiel', r.game); end if;
  return private.state_json(uid) || jsonb_build_object('coinsWon', c, 'score', sc, 'left', greatest(0, private.num('game_rounds') - n - (c > 0)::int), 'best', (select max(score) from public.arcade_runs where user_id = uid and game = r.game));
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
    'market', (select count(*) from public.market_listings l where l.seller = uid and l.status = 'offen'), 'gifts', (select count(*) from public.gifts g where g.user_id = uid and g.opened_at is null),
    'games', coalesce((select jsonb_object_agg(g.game, g.score) from public.game_plays g where g.user_id = uid and g.day = private.today()), '{}'::jsonb)
  )
  from public.user_state s where s.user_id = uid
$$;

-- Fusion: Schalter und Coins aus den Einstellungen
create or replace function public.fuse(p_ids int[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); x int; n int; sid int; gold boolean := random() < 0.12;
begin
  if not private.flag('fusion_on') then raise exception 'fusion_zu'; end if;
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
  if private.num('fusion_coins') > 0 then perform private.move_coins(uid, private.num('fusion_coins')::int, 'fusion', sid::text); end if;
  return private.state_json(uid) || jsonb_build_object('sticker', sid,
    'isNew', (select count from public.user_stickers where user_id = uid and sticker_id = sid) = 1);
end $$;

-- Album zeigen: jede Person entscheidet selbst, nur freigegebene Mitglieder sehen es
alter table public.user_state add column if not exists share_album boolean not null default false;
create or replace function public.set_album_share(p_on boolean) returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  update public.user_state set share_album = coalesce(p_on, false) where user_id = uid; return coalesce(p_on, false);
end $$;
create or replace function public.member_album(p_user uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); p public.profiles;
begin
  select * into p from public.profiles where id = p_user and status = 'approved';
  if p.id is null or not (p_user = uid or exists (select 1 from public.user_state where user_id = p_user and share_album)) then raise exception 'nicht_gefunden'; end if;
  return jsonb_build_object('name', p.display_name, 'team', p.team, 'avatar', p.avatar, 'pasted', coalesce((select jsonb_agg(sticker_id order by sticker_id) from public.user_stickers where user_id = p_user and pasted and count > 0), '[]'::jsonb));
end $$;

-- Skill-Challenge: man muss nur noch die halbe Zeit zu sehen sein
create or replace function public.skill_finish(p_token uuid, p_report jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); a public.skill_attempts; r jsonb; secs float8; wall float8;
        ok boolean; need int; minsec int; reason text := null;
begin
  select * into a from public.skill_attempts where token = p_token and user_id = uid for update;
  if a.token is null or a.day <> private.today() then raise exception 'ungueltig'; end if;
  if a.result is not null then raise exception 'schon_geprueft'; end if;
  r := private.skill_task(a.task);
  need := (r->>'need')::int; minsec := (r->>'min')::int;
  secs := coalesce((p_report->>'seconds')::float8, 0);
  wall := extract(epoch from now() - a.started_at);
  -- Die Aufnahme kann nicht laenger gedauert haben als die Zeit seit dem Start (Serveruhr)
  if secs > wall + 3 then reason := 'zeit'; end if;
  if reason is null and (secs < minsec + 2 or secs > 95) then reason := 'laenge'; end if;
  if reason is null and coalesce((p_report->>'codeHits')::int, 0) < 2 then reason := 'code'; end if;
  if reason is null and coalesce((p_report->>'visible')::float8, 0) < 0.5 then reason := 'sichtbar'; end if;
  if reason is null and (coalesce((p_report->>'active')::float8, 0) < 0.6 or coalesce((p_report->>'movement')::float8, 0) < 0.025) then reason := 'bewegung'; end if;
  if reason is null and r->>'check' = 'flights' and coalesce((p_report->>'flights')::int, 0) < need then reason := 'ball'; end if;
  if reason is null and coalesce((p_report->>'frames')::int, 0) < secs * 3 then reason := 'bilder'; end if;
  ok := reason is null;
  update public.skill_attempts set result = p_report, approved = ok where token = p_token;
  if ok then
    update public.user_state set skill_day = private.today(), packs = least(packs + 1, 99), bonus_xp = bonus_xp + 3, updated_at = now()
     where user_id = uid and (skill_day is distinct from private.today());
  end if;
  return jsonb_build_object('approved', ok, 'reason', reason, 'state', private.state_json(uid));
end $$;

-- Zurücksetzen räumt auch Marktplatz, Spiele, Buchungen und Geschenke auf
create or replace function public.admin_reset_all(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); n int;
begin
  if p_confirm is distinct from 'ALLES ZURÜCKSETZEN' then raise exception 'bestaetigung_falsch'; end if;
  select count(*) into n from public.user_state;
  delete from public.market_listings; delete from public.arcade_runs; delete from public.coin_log; delete from public.gifts;
  delete from public.trades; delete from public.quiz_attempts; delete from public.skill_attempts;
  delete from public.duels; delete from public.activity; delete from public.weekly_winners;
  delete from public.user_stickers; delete from public.user_state; delete from public.one_of_one; delete from public.feed;
  update public.profiles set avatar = null;
  update public.codes set uses = 0;
  perform private.log('alles_zurueckgesetzt', null, jsonb_build_object('konten', n));
  return jsonb_build_object('ok', true, 'konten', n);
end $$;

-- Rangliste zeigt auch den gekauften Profilrahmen
create or replace function public.leaderboard() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); ws timestamptz := (private.week_start()::timestamp at time zone 'Europe/Zurich');
begin
  return jsonb_build_object('sharing', coalesce((select share_album from public.user_state where user_id = uid), false),
    'all', coalesce((select jsonb_agg(row_to_json(z) order by z.pasted desc, z.name) from (
      select p.display_name as name, p.team, p.id = uid as me, p.avatar, (select us.frame from public.user_state us where us.user_id = p.id) as frame, (select us.equip->>'frame2' from public.user_state us where us.user_id = p.id) as frame2, case when p.id <> uid and exists (select 1 from public.user_state us where us.user_id = p.id and us.share_album) then p.id end as album,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and private.is_album(u.sticker_id)) as pasted,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and not private.is_album(u.sticker_id)) as specials
      from public.profiles p where p.status = 'approved'
      order by pasted desc limit 50) z), '[]'::jsonb),
    'week', coalesce((select jsonb_agg(row_to_json(z) order by z.pasted desc, z.name) from (
      select p.display_name as name, p.team, p.id = uid as me, p.avatar, (select us.frame from public.user_state us where us.user_id = p.id) as frame, (select us.equip->>'frame2' from public.user_state us where us.user_id = p.id) as frame2, case when p.id <> uid and exists (select 1 from public.user_state us where us.user_id = p.id and us.share_album) then p.id end as album,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.pasted_at >= ws) as pasted
      from public.profiles p where p.status = 'approved'
      order by pasted desc limit 50) z where z.pasted > 0), '[]'::jsonb),
    'weekStart', private.week_start(),
    'lastWinners', coalesce((select jsonb_agg(jsonb_build_object('rank', w.rank, 'name', p.display_name, 'pasted', w.pasted, 'avatar', p.avatar) order by w.rank)
       from public.weekly_winners w join public.profiles p on p.id = w.user_id
       where w.week = (select max(week) from public.weekly_winners)), '[]'::jsonb));
end $$;

-- ================================================================ 10) Admin-Steuerung
create or replace function public.admin_v2() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.require_admin(); perform private.market_settle();
  return jsonb_build_object(
    'settings', (select jsonb_object_agg(key, value) from private.app_settings where key <> 'eventmotive_done'),
    'items', (select jsonb_agg(to_jsonb(i) || jsonb_build_object('sold', (select count(*) from public.coin_log c where c.reason = 'shop' and c.ref = i.id)) order by i.cat, i.sort) from public.shop_items i),
    'log', coalesce((select jsonb_agg(z) from (select c.at, p.display_name as name, c.delta, c.balance, c.reason, c.ref from public.coin_log c join public.profiles p on p.id = c.user_id order by c.at desc, c.id desc limit 150) z), '[]'::jsonb),
    'market', coalesce((select jsonb_agg(private.market_json(l, null) order by l.id desc) from (select * from public.market_listings order by id desc limit 80) l), '[]'::jsonb),
    'audit', coalesce((select jsonb_agg(z) from (select a.*, (select display_name from public.profiles where id = a.target) as wen from public.audit_log a order by a.id desc limit 80) z), '[]'::jsonb),
    'economy', jsonb_build_object('coins', (select coalesce(sum(coins), 0) from public.user_state), 'earned7', (select coalesce(sum(delta), 0) from public.coin_log where delta > 0 and at > now() - interval '7 days'),
      'spent7', (select coalesce(-sum(delta), 0) from public.coin_log where delta < 0 and at > now() - interval '7 days'), 'sales7', (select count(*) from public.market_listings where status = 'verkauft' and closed_at > now() - interval '7 days')));
end $$;
create or replace function public.admin_set(p_key text, p_value text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); lo numeric; hi numeric;
begin
  if p_key in ('market_on', 'fusion_on', 'shop_on') then
    if p_value not in ('true', 'false') then raise exception 'ungueltig'; end if;
  else
    select a, b into lo, hi from (values ('coin_rate', 0, 5), ('market_fee', 0, 50), ('market_max', 1, 50), ('market_min_price', 1, 1000), ('market_max_price', 10, 20000), ('game_rounds', 0, 20), ('game_coins', 0, 500), ('deal_percent', 0, 90), ('fusion_coins', 0, 500)) v(k, a, b) where k = p_key;
    if lo is null or p_value !~ '^[0-9]+(\.[0-9]+)?$' or p_value::numeric < lo or p_value::numeric > hi then raise exception 'ungueltig'; end if;
  end if;
  update private.app_settings set value = p_value::jsonb, updated_at = now() where key = p_key;
  perform private.log('einstellung', me, jsonb_build_object('was', p_key, 'neu', p_value));
  return public.admin_v2();
end $$;
create or replace function public.admin_shop_item(p_id text, p_price int, p_active boolean, p_until timestamptz, p_stock int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  update public.shop_items set price = p_price, active = coalesce(p_active, active), until = p_until, stock = p_stock where id = p_id;
  if not found then raise exception 'unbekannt'; end if;
  perform private.log('shop', me, jsonb_build_object('artikel', p_id, 'preis', p_price, 'aktiv', p_active, 'bis', p_until, 'stueck', p_stock));
  return public.admin_v2();
end $$;
create or replace function public.admin_coins(p_user uuid, p_delta int, p_note text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  if p_delta is null or p_delta = 0 or abs(p_delta) > 5000 then raise exception 'anzahl_ungueltig'; end if;
  if not exists (select 1 from public.profiles where id = p_user and status = 'approved') then raise exception 'nicht_gefunden'; end if;
  perform private.move_coins(p_user, p_delta, 'admin', left(coalesce(p_note, ''), 80));
  perform private.log('coins', p_user, jsonb_build_object('menge', p_delta, 'notiz', left(coalesce(p_note, ''), 80)));
  return public.admin_v2();
end $$;
create or replace function public.admin_market_remove(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); l public.market_listings;
begin
  select * into l from public.market_listings where id = p_id and status = 'offen' for update;
  if l.id is null then raise exception 'angebot_weg'; end if;
  if l.bidder is not null then perform private.move_coins(l.bidder, l.bid, 'gebot-zurueck', l.id::text); end if;
  update public.market_listings set status = 'zurueck', closed_at = now() where id = p_id;
  perform private.give(l.seller, l.sticker);
  perform private.log('markt', l.seller, jsonb_build_object('angebot', p_id));
  return public.admin_v2();
end $$;

-- ================================================================ Rechte
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
do $$ declare f text; begin
  foreach f in array array['set_album_share(boolean)', 'member_album(uuid)', 'fuse(int[])', 'skill_finish(uuid, jsonb)', 'leaderboard()', 'admin_reset_all(text)', 'complete_profile(text,text)', 'push_subscribe_waiting(jsonb)', 'request_access(text,text,text,text)', 'duel_answer(uuid,int,int)', 'calendar_open(int)', 'admin_set_status(uuid,text)', 'shop_list()', 'shop_buy(text)', 'shop_equip(text,text)', 'coin_history()',
    'market_state()', 'market_prices(int)', 'market_sell(int,text,int,int)', 'market_buy(bigint)', 'market_bid(bigint,int)', 'market_cancel(bigint)', 'market_watch_toggle(bigint)',
    'arcade_state()', 'arcade_start(text)', 'arcade_finish(uuid,int)', 'admin_v2()', 'admin_set(text,text)', 'admin_shop_item(text,int,boolean,timestamptz,int)', 'admin_coins(uuid,int,text)', 'admin_market_remove(bigint)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
select 'ok' as status, (select count(*) from public.shop_items where cat <> 'item') as shop_artikel, (select count(*) from public.stickers where kind = 'event') as event_motive;
