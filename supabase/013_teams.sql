-- =====================================================================
--  013: U18- und Herren-Seite (nach der U16)
--  - neue Album-Sticker 301-316 (U18) und 321-333 (Herren), oranger Rand, ohne Dorf-Wappen
--  - «gehört zum Album» ist jetzt eine Regel (1-151 und 301-399) statt der festen Zahl 151
--  - Namen kommen NUR aus der privaten Datei 013_teams_PRIVAT.sql (nie im Repo)
-- =====================================================================
alter table public.stickers drop constraint if exists stickers_id_check;
alter table public.stickers add constraint stickers_id_check check (id between 1 and 1400);

create or replace function private.is_album(i int) returns boolean
language sql immutable set search_path = '' as $$ select i between 1 and 151 or i between 301 and 399 $$;

insert into public.stickers (id, kind, caption, landscape, has_image)
select g, 'player', 'Spieler', false, true from (select generate_series(301, 316) union all select generate_series(321, 333)) z(g)
on conflict (id) do nothing;

-- Gold-Varianten auch für die neuen Spieler
insert into public.stickers (id, kind, caption, full_name, landscape, has_image, base_id)
select 1000 + s.id, 'goldv', s.caption, s.full_name, false, true, s.id from public.stickers s where s.id between 301 and 399
on conflict (id) do nothing;

insert into public.sections (idx, id, title, first_no, last_no) values
  (11, 'u18', 'U18', 301, 316),
  (12, 'herren', 'Herren', 321, 333)
on conflict (idx) do update set id = excluded.id, title = excluded.title, first_no = excluded.first_no, last_no = excluded.last_no;

create or replace function private.album_count() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.stickers where private.is_album(id) and kind <> 'goldv'
$$;

create or replace function private.random_album() returns int
language sql volatile security definer set search_path = '' as $$
  select id from public.stickers where private.is_album(id) order by random() limit 1
$$;

-- Glückssticker: alle Album-Sticker möglich (gleich für alle am gleichen Tag)
create or replace function private.lucky_id(d date) returns int
language sql stable security definer set search_path = '' as $$
  select id from public.stickers where private.is_album(id) order by md5('grizzlys-gluecksticker-' || d::text || id::text) limit 1
$$;

create or replace function private.valid_trade_ids(ids int[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(array_length(ids, 1), 0) between 1 and 5
     and (select count(distinct x) from unnest(ids) x) = array_length(ids, 1)
     and not exists (select 1 from unnest(ids) x where x is null or x < 1 or x > 1400)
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
                else private.random_album() end;
    -- Gold-Variante: etwa 1 von 60 normalen Spieler-/Trainer-Stickern kommt in Gold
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
    when 4 then sid := private.random_album();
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

create or replace function public.claim_challenge(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; n int; ok boolean := false; reward int;
        sec public.sections;
begin
  s := private.daily(uid);
  if p_id = any(s.claimed) then raise exception 'schon_abgeholt'; end if;
  select count(*) into n from public.user_stickers where user_id = uid and pasted and private.is_album(sticker_id);
  case p_id
    when 'first-pack' then ok := s.opened >= 1; reward := 50;
    when 'paste-10'   then ok := n >= 10; reward := 100;
    when 'half'       then ok := n >= 76; reward := 300;
    when 'complete'   then ok := n >= private.album_count(); reward := 1000;
    when 'streak-7'   then ok := s.streak >= 7; reward := 150;
    when 'dream-team' then ok := 0 <> all(s.dream_team); reward := 50;
    when 'team-complete' then
      reward := 150;
      ok := exists (select 1 from public.sections x where (x.idx between 1 and 9 or x.idx in (11, 12)) and
              (select count(*) from public.user_stickers u where u.user_id = uid and u.pasted
                 and u.sticker_id between x.first_no and x.last_no) = x.last_no - x.first_no + 1);
    else
      if p_id like 'badge-%' then
        select * into sec from public.sections where id = substr(p_id, 7);
        if not found then raise exception 'unbekannt'; end if;
        reward := 50;
        ok := (select count(*) from public.user_stickers u where u.user_id = uid and u.pasted
                 and u.sticker_id between sec.first_no and sec.last_no) = sec.last_no - sec.first_no + 1;
      else
        raise exception 'unbekannt';
      end if;
  end case;
  if not ok then raise exception 'noch_nicht_erreicht'; end if;
  update public.user_state set claimed = claimed || p_id, bonus_xp = bonus_xp + reward where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('reward', reward, 'xp', true);
end $$;

create or replace function public.leaderboard() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); ws timestamptz := (private.week_start()::timestamp at time zone 'Europe/Zurich');
begin
  return jsonb_build_object(
    'all', coalesce((select jsonb_agg(row_to_json(z) order by z.pasted desc, z.name) from (
      select p.display_name as name, p.team, p.id = uid as me, p.avatar, (select us.frame from public.user_state us where us.user_id = p.id) as frame,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and private.is_album(u.sticker_id)) as pasted,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and not private.is_album(u.sticker_id)) as specials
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

create or replace function private.xp(uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select count(*) from public.user_stickers u where u.user_id = uid and u.pasted and u.count > 0 and private.is_album(u.sticker_id)), 0)::int * 10
       + coalesce((select count(*) from public.user_stickers u where u.user_id = uid and u.pasted and u.count > 0 and not private.is_album(u.sticker_id)), 0)::int * 100
       + s.opened * 5 + coalesce(cardinality(s.claimed), 0) * 25 + s.streak * 10 + s.bonus_xp
  from public.user_state s where s.user_id = uid
$$;

create or replace function public.admin_stats() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); d date := private.today();
begin
  return jsonb_build_object(
    'members', (select jsonb_object_agg(status, n) from (select status::text, count(*) n from public.profiles group by status) z),
    'activeToday', (select count(*) from public.user_state where last_day = d),
    'active7', (select count(*) from public.user_state where last_day >= d - 6),
    'packsTotal', (select coalesce(sum(opened), 0) from public.user_state),
    'packsToday', (select coalesce(sum(packs), 0) from public.activity where day = d),
    'pasted', (select count(*) from public.user_stickers where pasted and private.is_album(sticker_id)),
    'albumAvg', (select round(avg(c) * 100.0 / private.album_count(), 1) from (select count(*) c from public.user_stickers u join public.profiles p on p.id = u.user_id and p.status = 'approved'
                  where u.pasted and private.is_album(u.sticker_id) group by u.user_id) z),
    'complete', (select count(*) from (select user_id from public.user_stickers where pasted and private.is_album(sticker_id) group by user_id having count(*) = private.album_count()) z),
    'trades', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.trades group by status) z),
    'quizToday', (select count(*) from public.quiz_attempts where day = d and finished),
    'skillToday', (select jsonb_build_object('versuche', count(*), 'geschafft', count(*) filter (where approved)) from public.skill_attempts where day = d),
    'duels', (select count(*) from public.duels),
    'oneOfOne', (select jsonb_build_object('owner', p.display_name, 'at', o.found_at) from public.one_of_one o join public.profiles p on p.id = o.owner limit 1),
    'days', (select jsonb_agg(jsonb_build_object('day', g::date, 'users', (select count(*) from public.activity a where a.day = g::date),
                 'packs', (select coalesce(sum(packs), 0) from public.activity a where a.day = g::date)) order by g)
             from generate_series(d - 13, d, interval '1 day') g),
    'top', (select jsonb_agg(z) from (select p.display_name as name, count(*) filter (where private.is_album(u.sticker_id)) as pasted, count(*) filter (where not private.is_album(u.sticker_id)) as specials
             from public.user_stickers u join public.profiles p on p.id = u.user_id where u.pasted group by p.display_name order by 2 desc limit 10) z),
    'rare', (select jsonb_agg(jsonb_build_object('at', f.at, 'name', p.display_name, 'kind', f.kind, 'sticker', f.sticker) order by f.at desc)
             from (select * from public.feed order by at desc limit 20) f join public.profiles p on p.id = f.user_id));
end $$;

create or replace function public.use_wish(p_kind text, p_id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; k text;
begin
  select * into s from public.user_state where user_id = uid for update;
  select kind into k from public.stickers where id = p_id and has_image;
  if p_kind = 'wish' then
    if s.wish_tokens <= 0 then raise exception 'kein_wunsch'; end if;
    if k is null or not (private.is_album(p_id) or k = 'camp') then raise exception 'sticker_ungueltig'; end if;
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


-- ---------------------------------------------------------------- Gold-Seite: freie Felder
-- Eine Gold-Variante kann über den normalen Sticker ODER auf die Gold-Seite (12 freie Felder).
alter table public.user_stickers add column if not exists gold_page boolean not null default false;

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
    'games', coalesce((select jsonb_object_agg(g.game, g.score) from public.game_plays g where g.user_id = uid and g.day = private.today()), '{}'::jsonb)
  )
  from public.user_state s where s.user_id = uid
$$;

create or replace function public.set_gold_place(p_id int, p_gold boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); u public.user_stickers;
begin
  select * into u from public.user_stickers where user_id = uid and sticker_id = p_id and count > 0 for update;
  if not found or not exists (select 1 from public.stickers where id = p_id and kind = 'goldv') then raise exception 'nicht_gefunden'; end if;
  if p_gold and not u.gold_page and (select count(*) from public.user_stickers where user_id = uid and gold_page and count > 0) >= 12 then
    raise exception 'gold_seite_voll';
  end if;
  update public.user_stickers set gold_page = p_gold where user_id = uid and sticker_id = p_id;
  return private.state_json(uid);
end $$;

-- Levin N. und Benjamin D. (Gold-Trainer-Ausschnitte): kein Platz im Album mehr, nicht mehr in Päckli.
-- Wer sie hat, behält sie in der Sammlung (gilt als eingeklebt, damit nichts im Stapel hängen bleibt).
update public.user_stickers set pasted = true where sticker_id in (154, 160) and count > 0;
create or replace function private.random_special() returns int
language sql volatile set search_path = '' as $$
  select id from (
    select k.id, case when k.id = 159 then 1 when k.kind in ('holo', 'legend') then 2 when k.kind = 'goldv' then 0.15 else 4 end as w
    from public.stickers k where k.kind in ('fizzy', 'holo', 'legend', 'goldv') and k.has_image
  ) s
  order by -ln(1 - random()) / s.w
  limit 1
$$;

revoke execute on function public.set_gold_place(int, boolean) from public, anon;
grant execute on function public.set_gold_place(int, boolean) to authenticated;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
