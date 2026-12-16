-- =====================================================================
-- 014: Feinschliff
--  - Sticker Nr. 11 und Nr. 332 entfernt (kein Foto): nicht mehr im Album, nicht in Päckli, zählen nicht.
--    Wer sie hatte, bekommt pro Exemplar 1 Päckli zurück.
--  - Vergangene Event-Sticker bleiben erreichbar: selten in normalen Päckli (und tauschbar)
--  - Grizzly-Pass nach Stufe 50: alle 4000 XP eine Bonus-Stufe (1 Päckli, jede 5. ein Spezial-Päckli)
--  - Neues Mini-Spiel «Wer ist das?» (bis +100 XP pro Tag)
--  - Team-Rangliste und Admin-Statistik für Pass/Gold/Spiele
-- =====================================================================

alter table public.stickers drop constraint if exists stickers_kind_check;
alter table public.stickers add constraint stickers_kind_check check (kind in
  ('logo', 'category', 'teamLogo', 'teamPhoto', 'coaches', 'player', 'club', 'gold', 'fizzy', 'holo', 'oneofone',
   'event', 'legend', 'camp', 'goldv', 'goldalt', 'retired'));

create or replace function private.is_album(i int) returns boolean
language sql immutable set search_path = '' as $$
  select (i between 1 and 151 or i between 301 and 399) and i not in (11, 332)
$$;

-- Ausgleich: 1 Päckli pro Exemplar (höchstens 20 Päckli gesamt)
update public.user_state s set packs = least(s.packs + z.n, 20)
from (select user_id, sum(count)::int n from public.user_stickers where sticker_id in (11, 332, 1011, 1332) and count > 0 group by user_id) z
where z.user_id = s.user_id and s.packs < 20;
update public.trades set status = 'ungueltig', decided_at = now()
where status = 'offen' and (give_ids && array[11, 332, 1011, 1332] or want_ids && array[11, 332, 1011, 1332]);
update public.profiles set avatar = null where avatar in (11, 332, 1011, 1332);
update public.user_state set dream_team = array_replace(array_replace(dream_team, 11, 0), 332, 0)
where 11 = any(dream_team) or 332 = any(dream_team);
delete from public.user_stickers where sticker_id in (11, 332, 1011, 1332);
update public.stickers set kind = 'retired', caption = 'Entfernt', full_name = null, has_image = false
where id in (11, 332, 1011, 1332);

-- Challenges: eine Mannschaft ist komplett, wenn alle ihre (noch vorhandenen) Sticker eingeklebt sind
create or replace function private.section_done(uid uuid, a int, b int) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.user_stickers u where u.user_id = uid and u.pasted and u.count > 0
            and u.sticker_id between a and b and private.is_album(u.sticker_id))
       = (select count(*) from public.stickers k where k.id between a and b and private.is_album(k.id))
$$;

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
      ok := exists (select 1 from public.sections x where (x.idx between 1 and 9 or x.idx in (11, 12))
                      and private.section_done(uid, x.first_no, x.last_no));
    else
      if p_id like 'badge-%' then
        select * into sec from public.sections where id = substr(p_id, 7);
        if not found then raise exception 'unbekannt'; end if;
        reward := 50;
        ok := private.section_done(uid, sec.first_no, sec.last_no);
      else
        raise exception 'unbekannt';
      end if;
  end case;
  if not ok then raise exception 'noch_nicht_erreicht'; end if;
  update public.user_state set claimed = claimed || p_id, bonus_xp = bonus_xp + reward where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('reward', reward, 'xp', true);
end $$;

-- Päckli: wie bisher + vergangene Event-Sticker selten (etwa 1 von 12 Päckli), damit niemand für immer festsitzt
create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l_id int := private.lucky_id(private.today()); lucky_open boolean; is_lucky boolean := false; special int; ev int; ev_id text := private.active_event(); sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int;
begin
  select s.lucky_day is distinct from private.today() into lucky_open from public.user_state s where s.user_id = uid;
  special := private.try_one_of_one(uid, case when guaranteed then 1.0 / 700 else 1.0 / 2000 end);
  if special is null and (guaranteed or random() < 1.0 / 25) then special := private.random_special(); end if;
  if ev_id is not null and random() < (case when guaranteed then 0.6 else 1.0 / 5 end) then
    select s.id into ev from public.stickers s where s.event_id = ev_id
      order by random() * (case when exists (select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = s.id) then 2.5 else 1 end) limit 1;
  end if;
  if ev is null and random() < 1.0 / 12 then
    -- vergangenes Event: bevorzugt Sticker, die man noch nicht hat
    select s.id into ev from public.stickers s join public.events e on e.id = s.event_id
      where e.ends < private.today() and s.has_image
      order by random() * (case when exists (select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = s.id) then 3 else 1 end) limit 1;
  end if;
  if special is not null and special <> 176 and exists (select 1 from public.stickers where id = special and kind in ('gold', 'fizzy', 'legend')) then
    insert into public.feed(user_id, kind, sticker) values (uid, 'special', special);
  end if;
  for i in 0..4 loop
    sid := case when i = 4 and special is not null then special
                when i = 3 and ev is not null then ev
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

-- Grizzly-Pass mit Bonus-Stufen nach 50 (level_claimed darf über 50 gehen)
create or replace function private.pass_level(uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case when x < 96040 then least(50, 1 + floor(sqrt(greatest(x, 0) / 40.0))::int)
              else 50 + floor((x - 96040) / 4000.0)::int end
  from (select private.xp(uid) as x) z
$$;

create or replace function public.claim_level_reward() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; lvl int; l int; rewards jsonb := '[]'; ids int[] := '{}'; r jsonb;
begin
  s := private.daily(uid);
  select * into s from public.user_state where user_id = uid for update;
  lvl := private.pass_level(uid);
  lvl := least(lvl, s.level_claimed + 60);   -- Schutz: höchstens 60 Stufen auf einmal
  if lvl <= s.level_claimed then return private.state_json(uid) || jsonb_build_object('rewards', rewards, 'cards', '[]'::jsonb); end if;
  for l in (s.level_claimed + 1)..lvl loop
    if l <= 50 then
      r := private.pass_reward(uid, l);
      ids := ids || array(select jsonb_array_elements_text(r->'cards')::int);
    elsif (l - 50) % 5 = 0 then
      update public.user_state set special_packs = special_packs + 1 where user_id = uid;
      r := jsonb_build_object('level', l, 'title', 'Bonus-Stufe ' || (l - 50) || ': Spezial-Päckli', 'cards', '[]'::jsonb, 'packs', 0, 'special', 1, 'plan', 'bonusspecial');
    else
      update public.user_state set packs = least(packs + 1, 20) where user_id = uid;
      r := jsonb_build_object('level', l, 'title', 'Bonus-Stufe ' || (l - 50) || ': 1 Päckli', 'cards', '[]'::jsonb, 'packs', 1, 'special', 0, 'plan', 'bonus');
    end if;
    rewards := rewards || r;
  end loop;
  update public.user_state set level_claimed = lvl where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('rewards', rewards,
    'cards', coalesce((select jsonb_agg(jsonb_build_object('id', c, 'isNew',
       (select u.count from public.user_stickers u where u.user_id = uid and u.sticker_id = c) = 1) order by o)
       from unnest(ids) with ordinality as z(c, o)), '[]'::jsonb));
end $$;

-- Mini-Spiele: neu «Wer ist das?» (5 Fragen, je +20 XP)
alter table public.game_plays drop constraint if exists game_plays_game_check;
alter table public.game_plays add constraint game_plays_game_check check (game in ('penalty', 'memory', 'guess'));

create or replace function public.game_finish(p_game text, p_score int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); sc int; gain int;
begin
  if p_game in ('penalty', 'guess') then
    sc := greatest(0, least(coalesce(p_score, 0), 5)); gain := sc * 20;
  elsif p_game = 'memory' then
    sc := greatest(1, least(coalesce(p_score, 1), 3)); gain := case sc when 3 then 100 when 2 then 70 else 40 end;
  else raise exception 'unbekannt'; end if;
  perform private.daily(uid);
  insert into public.game_plays(user_id, game, day, score, xp) values (uid, p_game, private.today(), sc, gain)
    on conflict (user_id, game, day) do nothing;
  if not found then return private.state_json(uid) || jsonb_build_object('xp', 0, 'again', true); end if;
  update public.user_state set bonus_xp = bonus_xp + gain where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('xp', gain, 'again', false);
end $$;

-- Team-Rangliste: welche Mannschaft hat zusammen am meisten eingeklebt (im Schnitt pro Mitglied)
create or replace function public.team_ranking() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); total int := private.album_count();
begin
  return coalesce((select jsonb_agg(z order by z.pct desc, z.members desc) from (
    select s.team, count(*) as members,
           round(avg(coalesce(c.n, 0)) * 100.0 / greatest(total, 1), 1) as pct,
           sum(coalesce(c.n, 0))::int as pasted,
           bool_or(p.id = uid) as mine
    from public.profiles p
    join public.user_state s on s.user_id = p.id
    left join (select user_id, count(*) n from public.user_stickers where pasted and count > 0 and private.is_album(sticker_id) group by user_id) c on c.user_id = p.id
    where p.status = 'approved' and s.team > 0
    group by s.team) z), '[]'::jsonb);
end $$;

-- Admin: Pass, Gold und Spiele im Überblick (nur Admin mit 2FA)
create or replace function public.admin_fun_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.require_admin(); d date := private.today();
begin
  return jsonb_build_object(
    'passLevels', (select jsonb_object_agg(b, n) from (
        select case when level_claimed >= 50 then '50+' else (level_claimed / 10 * 10 + 1) || '–' || (level_claimed / 10 * 10 + 10) end b, count(*) n
        from public.user_state group by 1) z),
    'kings', (select count(*) from public.user_state where frame = 'krone'),
    'wishesOpen', (select coalesce(sum(wish_tokens), 0) + coalesce(sum(goldwish_tokens), 0) from public.user_state),
    'goldOwned', (select coalesce(sum(u.count), 0) from public.user_stickers u join public.stickers k on k.id = u.sticker_id and k.kind = 'goldv'),
    'goldOnPage', (select count(*) from public.user_stickers u join public.stickers k on k.id = u.sticker_id and k.kind = 'goldv' where u.pasted and u.gold_page),
    'luckyToday', (select count(*) from public.user_state where lucky_day = d),
    'gamesToday', (select jsonb_object_agg(game, n) from (select game, count(*) n from public.game_plays where day = d group by game) z),
    'gamesTotal', (select jsonb_object_agg(game, n) from (select game, count(*) n from public.game_plays group by game) z)
  );
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.claim_challenge(text), public.claim_level_reward(), public.game_finish(text, int), public.team_ranking(), public.admin_fun_stats() from public, anon;
grant execute on function public.claim_challenge(text), public.claim_level_reward(), public.game_finish(text, int), public.team_ranking(), public.admin_fun_stats() to authenticated;
