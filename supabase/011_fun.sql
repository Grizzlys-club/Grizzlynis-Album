-- =====================================================================
--  011: Glückssticker des Tages, Mini-Spiele, Level-Belohnungen
--  - Jeden Tag ist ein Sticker «heiss»: wer ihn zieht, bekommt +150 XP (1x pro Tag)
--  - Mini-Spiele Penalty und Memory: je 1x pro Tag XP (Server begrenzt)
--  - XP bringen jetzt etwas: alle 3 Level 1 Päckli (vom Server nachgerechnet)
-- =====================================================================
alter table public.user_state add column if not exists lucky_day date;
alter table public.user_state add column if not exists level_claimed int not null default 0;

create table if not exists public.game_plays (
  user_id uuid not null references public.profiles(id) on delete cascade,
  game    text not null check (game in ('penalty', 'memory')),
  day     date not null,
  score   int  not null,
  xp      int  not null,
  primary key (user_id, game, day)
);
alter table public.game_plays enable row level security;   -- nur über die Funktionen unten

-- gleicher Sticker für alle am gleichen Tag, nur normale Sticker (jeder kann ihn ziehen)
create or replace function private.lucky_id(d date) returns int
language sql immutable set search_path = '' as $$
  select 1 + (abs(pg_catalog.hashtext('grizzlys-gluecksticker-' || d::text)) % 151)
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

create or replace function private.state_json(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'packs', s.packs, 'specialPacks', s.special_packs, 'streak', s.streak, 'opened', s.opened, 'team', s.team,
    'quizDone', s.quiz_day = private.today(),
    'wheelDone', s.wheel_day = private.today(),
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
    'games', coalesce((select jsonb_object_agg(g.game, g.score) from public.game_plays g where g.user_id = uid and g.day = private.today()), '{}'::jsonb)
  )
  from public.user_state s where s.user_id = uid
$$;

-- XP wie in der App: 10 pro eingeklebtem Sticker, 100 pro Spezial, 5 pro Päckli, 25 pro Challenge, 10 pro Tag Serie, Bonus
create or replace function private.xp(uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select count(*) from public.user_stickers u where u.user_id = uid and u.pasted and u.count > 0 and u.sticker_id <= 151), 0)::int * 10
       + coalesce((select count(*) from public.user_stickers u where u.user_id = uid and u.pasted and u.count > 0 and u.sticker_id > 151), 0)::int * 100
       + s.opened * 5 + coalesce(cardinality(s.claimed), 0) * 25 + s.streak * 10 + s.bonus_xp
  from public.user_state s where s.user_id = uid
$$;

-- Bestehende Mitglieder: Belohnungen zählen ab dem heutigen Level (keine Päckli-Flut beim Update)
update public.user_state u set level_claimed = (least(50, 1 + floor(sqrt(greatest(private.xp(u.user_id), 0) / 40.0))::int) / 3) * 3
where u.level_claimed = 0;

create or replace function public.claim_level_reward() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; lvl int; reach int; n int;
begin
  s := private.daily(uid);
  select * into s from public.user_state where user_id = uid for update;
  lvl := least(50, 1 + floor(sqrt(greatest(private.xp(uid), 0) / 40.0))::int);
  reach := (lvl / 3) * 3;
  n := (reach - s.level_claimed) / 3;
  if n <= 0 then return private.state_json(uid) || jsonb_build_object('reward', 0); end if;
  update public.user_state set packs = least(packs + n, 20), level_claimed = reach where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('reward', n, 'level', reach);
end $$;

create or replace function public.game_finish(p_game text, p_score int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); sc int; gain int;
begin
  if p_game = 'penalty' then sc := greatest(0, least(coalesce(p_score, 0), 5)); gain := sc * 20;
  elsif p_game = 'memory' then sc := greatest(1, least(coalesce(p_score, 1), 3)); gain := case sc when 3 then 100 when 2 then 70 else 40 end;
  else raise exception 'unbekannt'; end if;
  perform private.daily(uid);
  insert into public.game_plays(user_id, game, day, score, xp) values (uid, p_game, private.today(), sc, gain)
  on conflict (user_id, game, day) do nothing;
  if not found then
    return private.state_json(uid) || jsonb_build_object('xp', 0, 'again', true);
  end if;
  update public.user_state set bonus_xp = bonus_xp + gain where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('xp', gain, 'again', false);
end $$;

-- Beim Zurücksetzen auch die Spiel-Einträge löschen
create or replace function private.game_plays_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin delete from public.game_plays where user_id = old.user_id; return old; end $$;
drop trigger if exists user_state_games_cleanup on public.user_state;
create trigger user_state_games_cleanup after delete on public.user_state for each row execute function private.game_plays_cleanup();

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.claim_level_reward(), public.game_finish(text, int) from public, anon;
grant execute on function public.claim_level_reward(), public.game_finish(text, int) to authenticated;
