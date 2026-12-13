-- =====================================================================
--  009: Umbau nach Rückmeldung
--   - Saisonfinale gestrichen
--   - Trainingscamp-Doppelseite (12 Sticker, etwas seltener als normale)
--   - Raphael Moor: jeder kann ihn ziehen, Chance etwa 1 zu 2000 Päckli
--   - Päckli: 1 gratis pro Tag (max. 3 gespeichert), 1 Quiz, 1 Skill,
--     Glücksrad nur selten 1 Päckli, Bonus nur noch Wochen-Top-3
--   - Tauschen: mehrere Sticker auf beiden Seiten, Gegenangebot
--   - Name und Team ändern (Admin bestätigt)
--   - Weniger Push-Mitteilungen (keine «seltener Zug» mehr)
--   - Schwierigere Unihockey-Quizfragen
-- =====================================================================

-- ---------------------------------------------------------------- Saisonfinale weg
delete from public.user_stickers where sticker_id in (select id from public.stickers where event_id = 'finale');
update public.profiles set avatar = null where avatar in (select id from public.stickers where event_id = 'finale');
delete from public.feed where sticker in (select id from public.stickers where event_id = 'finale');
delete from public.trades where give in (select id from public.stickers where event_id = 'finale')
                            or want in (select id from public.stickers where event_id = 'finale');
delete from public.stickers where event_id = 'finale';
delete from public.events where id = 'finale';

-- ---------------------------------------------------------------- Trainingscamp
alter table public.stickers drop constraint if exists stickers_kind_check;
alter table public.stickers add constraint stickers_kind_check check (kind in
  ('logo', 'category', 'teamLogo', 'teamPhoto', 'coaches', 'player', 'club', 'gold', 'fizzy', 'holo', 'oneofone', 'event', 'legend', 'camp'));
insert into public.stickers (id, kind, caption, landscape, has_image) values
  (260, 'camp', 'Teambesprechung', true, true), (261, 'camp', 'Match in der Halle', true, true),
  (262, 'camp', 'Abreise mit dem Zug', true, true), (263, 'camp', 'Ballführung', true, true),
  (264, 'camp', 'Aufwärmen', true, true), (265, 'camp', 'Einlaufen', true, true),
  (266, 'camp', 'Fächer-Fans', true, true), (267, 'camp', 'Am Aletschgletscher', true, true),
  (268, 'camp', 'Camp-Shirt', true, true), (269, 'camp', 'Team-Challenge', true, true),
  (270, 'camp', 'Picknick am Berg', true, true), (271, 'camp', 'Sprint zum Ball', true, true)
on conflict (id) do update set kind = excluded.kind, caption = excluded.caption, landscape = true, has_image = true;

-- ---------------------------------------------------------------- Raphael Moor für alle (sehr selten)
alter table public.one_of_one drop constraint if exists one_of_one_pkey;
alter table public.one_of_one add constraint one_of_one_pkey primary key (sticker_id, owner);

create or replace function private.try_one_of_one(uid uuid, chance float8) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare k int;
begin
  if random() >= chance then return null; end if;
  select s.id into k from public.stickers s where s.kind = 'oneofone' and s.has_image order by random() limit 1;
  if k is null then return null; end if;
  insert into public.one_of_one(sticker_id, owner) values (k, uid) on conflict do nothing;
  insert into public.feed(user_id, kind, sticker) values (uid, 'oneofone', k);
  return k;
end $$;

-- ---------------------------------------------------------------- Päckli ziehen
create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare special int; ev int; ev_id text := private.active_event(); sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int;
begin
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
    cards := cards || jsonb_build_object('id', sid, 'isNew', coalesce(was, 0) = 0 and not (sid = any(seen)));
    seen := seen || sid;
    insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end loop;
  return cards;
end $$;

-- ---------------------------------------------------------------- 1 Gratis-Päckli pro Tag
create or replace function private.daily(uid uuid) returns public.user_state
language plpgsql security definer set search_path = '' as $$
declare s public.user_state; d date := private.today(); first boolean; st int; pk int;
begin
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  select * into s from public.user_state where user_id = uid for update;
  if s.last_day is distinct from d then
    first := s.last_day is null;
    st := case when s.last_day = d - 1 then s.streak + 1 else 1 end;
    pk := greatest(s.packs, least(s.packs + 1, 3));
    update public.user_state set packs = pk, streak = st, last_day = d,
      message = case when first then null else format('Tag %s in Folge: dein Gratis-Päckli ist da!', st) end, updated_at = now()
    where user_id = uid returning * into s;
  end if;
  return s;
end $$;

-- Glücksrad: nur noch selten ein Päckli
create or replace function public.spin_wheel() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; r float; idx int; sid int;
        weights int[] := '{18,24,16,12,14,8,6,2}'; acc int := 0; i int;
begin
  s := private.daily(uid);
  if s.wheel_day = private.today() then raise exception 'heute_schon_gedreht'; end if;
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

-- Challenges geben XP statt Päckli
create or replace function public.claim_challenge(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; n int; ok boolean := false; reward int;
        sec public.sections;
begin
  s := private.daily(uid);
  if p_id = any(s.claimed) then raise exception 'schon_abgeholt'; end if;
  select count(*) into n from public.user_stickers where user_id = uid and pasted and sticker_id <= 151;
  case p_id
    when 'first-pack' then ok := s.opened >= 1; reward := 50;
    when 'paste-10'   then ok := n >= 10; reward := 100;
    when 'half'       then ok := n >= 76; reward := 300;
    when 'complete'   then ok := n >= 151; reward := 1000;
    when 'streak-7'   then ok := s.streak >= 7; reward := 150;
    when 'dream-team' then ok := 0 <> all(s.dream_team); reward := 50;
    when 'team-complete' then
      reward := 150;
      ok := exists (select 1 from public.sections x where x.idx between 1 and 9 and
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

-- Duell: Sieger bekommt XP statt Päckli
create or replace function public.duel_answer(p_id uuid, p_index int, p_choice int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d public.duels; me_c boolean; ans int[]; sol int; ok boolean; total int;
        c_time float8; o_time float8; w uuid;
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
    c_time := extract(epoch from d.c_end - d.c_start); o_time := extract(epoch from d.o_end - d.o_start);
    w := case when d.c_correct > d.o_correct then d.challenger when d.o_correct > d.c_correct then d.opponent
              when c_time < o_time then d.challenger when o_time < c_time then d.opponent end;
    update public.duels set status = 'fertig', winner = w, rewarded = w is not null where id = p_id;
    if w is not null then
      insert into public.user_state(user_id) values (w) on conflict do nothing;
      update public.user_state set bonus_xp = bonus_xp + 50 where user_id = w;
    end if;
    perform private.push_user(case when me_c then d.opponent else d.challenger end, 'trade', '⚔️ Duell fertig!', 'Schau, wer gewonnen hat.', 'duel');
  end if;
  return jsonb_build_object('right', ok, 'solution', sol, 'done', p_index + 1 >= total, 'state', private.state_json(uid));
end $$;

-- Weniger Mitteilungen: «seltener Zug» wird nicht mehr an alle geschickt
drop trigger if exists feed_push on public.feed;

-- ---------------------------------------------------------------- Tauschen: mehrere Sticker, Gegenangebot
alter table public.trades add column if not exists give_ids int[];
alter table public.trades add column if not exists want_ids int[];
alter table public.trades add column if not exists parent uuid;
alter table public.trades alter column give drop not null;
alter table public.trades alter column want drop not null;
update public.trades set give_ids = array[give], want_ids = array[want] where give_ids is null;
alter table public.trades drop constraint if exists trades_status_check;
alter table public.trades add constraint trades_status_check check (status in ('offen', 'angenommen', 'abgelehnt', 'zurueckgezogen', 'ungueltig', 'gegenangebot'));

create or replace function private.valid_trade_ids(ids int[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(array_length(ids, 1), 0) between 1 and 5
     and (select count(distinct x) from unnest(ids) x) = array_length(ids, 1)
     and not exists (select 1 from unnest(ids) x where x is null or x < 1 or x > 299)
$$;

-- Hat der Benutzer von jedem Sticker mindestens einen doppelten?
create or replace function private.has_doubles(uid uuid, ids int[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from unnest(ids) x where not exists (
    select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = x and u.count >= 2))
$$;

create or replace function public.create_trade_multi(p_to uuid, p_give int[], p_want int[], p_parent uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); open_count int; par public.trades;
begin
  if p_to = uid then raise exception 'nicht_mit_dir_selbst'; end if;
  if not exists (select 1 from public.profiles where id = p_to and status = 'approved') then raise exception 'unbekannt'; end if;
  if not private.valid_trade_ids(p_give) or not private.valid_trade_ids(p_want) or p_give && p_want then raise exception 'sticker_ungueltig'; end if;
  if exists (select 1 from public.stickers where id = any(p_give || p_want) and kind = 'oneofone') then raise exception 'sticker_ungueltig'; end if;
  if (select count(*) from public.stickers where id = any(p_give || p_want)) <> array_length(p_give, 1) + array_length(p_want, 1) then raise exception 'sticker_ungueltig'; end if;
  if not private.has_doubles(uid, p_give) then raise exception 'kein_doppelter'; end if;
  if not private.has_doubles(p_to, p_want) then raise exception 'partner_kein_doppelter'; end if;
  if p_parent is not null then
    select * into par from public.trades where id = p_parent and to_user = uid and from_user = p_to and status = 'offen' for update;
    if not found then raise exception 'nicht_gefunden'; end if;
    update public.trades set status = 'gegenangebot', decided_at = now() where id = p_parent;
  end if;
  select count(*) into open_count from public.trades where from_user = uid and status = 'offen';
  if open_count >= 10 then raise exception 'zu_viele_angebote'; end if;
  insert into public.trades(from_user, to_user, give, want, give_ids, want_ids, parent)
  values (uid, p_to, p_give[1], p_want[1], p_give, p_want, p_parent);
  return public.my_trades();
end $$;

create or replace function public.create_trade(p_to uuid, p_give int, p_want int) returns jsonb
language sql security definer set search_path = '' as $$
  select public.create_trade_multi(p_to, array[p_give], array[p_want], null)
$$;

create or replace function public.respond_trade(p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); t public.trades; x int;
begin
  select * into t from public.trades where id = p_id and status = 'offen' for update;
  if not found then raise exception 'nicht_gefunden'; end if;
  if t.from_user = uid and not p_accept then
    update public.trades set status = 'zurueckgezogen', decided_at = now() where id = p_id;
    return public.my_trades();
  end if;
  if t.to_user <> uid then raise exception 'nicht_erlaubt' using errcode = '42501'; end if;
  if not p_accept then
    update public.trades set status = 'abgelehnt', decided_at = now() where id = p_id;
    return public.my_trades();
  end if;
  -- alle betroffenen Zeilen in fester Reihenfolge sperren
  perform 1 from public.user_stickers
    where (user_id = t.from_user and sticker_id = any(t.give_ids)) or (user_id = t.to_user and sticker_id = any(t.want_ids))
    order by user_id, sticker_id for update;
  if not (private.has_doubles(t.from_user, t.give_ids) and private.has_doubles(t.to_user, t.want_ids)) then
    update public.trades set status = 'ungueltig', decided_at = now() where id = p_id;
    raise exception 'nicht_mehr_doppelt';
  end if;
  foreach x in array t.give_ids loop
    update public.user_stickers set count = count - 1 where user_id = t.from_user and sticker_id = x;
    insert into public.user_stickers(user_id, sticker_id, count) values (t.to_user, x, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end loop;
  foreach x in array t.want_ids loop
    update public.user_stickers set count = count - 1 where user_id = t.to_user and sticker_id = x;
    insert into public.user_stickers(user_id, sticker_id, count) values (t.from_user, x, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end loop;
  update public.trades set status = 'angenommen', decided_at = now() where id = p_id;
  return public.my_trades();
end $$;

create or replace function public.my_trades() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', t.id, 'incoming', t.to_user = uid,
      'partnerId', case when t.to_user = uid then t.from_user else t.to_user end,
      'partner', case when t.to_user = uid then f.display_name else r.display_name end,
      'give', to_jsonb(coalesce(t.give_ids, array[t.give])), 'want', to_jsonb(coalesce(t.want_ids, array[t.want])),
      'counter', t.parent is not null, 'status', t.status, 'at', t.created_at) order by t.created_at desc)
    from public.trades t
    join public.profiles f on f.id = t.from_user
    join public.profiles r on r.id = t.to_user
    where (t.from_user = uid or t.to_user = uid) and t.created_at > now() - interval '30 days'), '[]'::jsonb);
end $$;

-- Übersicht eines Partners: alle doppelten (auch Spezial) und was ihm fehlt
create or replace function public.partner_overview(p_partner uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if not exists (select 1 from public.profiles where id = p_partner and status = 'approved') then raise exception 'unbekannt'; end if;
  return jsonb_build_object(
    'doubles', coalesce((select jsonb_agg(jsonb_build_array(u.sticker_id, u.count - 1) order by u.sticker_id) from public.user_stickers u
                         join public.stickers k on k.id = u.sticker_id
                         where u.user_id = p_partner and u.count >= 2 and k.kind <> 'oneofone'), '[]'::jsonb),
    'missing', coalesce((select jsonb_agg(k.id order by k.id) from public.stickers k
                         where k.kind <> 'oneofone' and not exists (select 1 from public.user_stickers u
                           where u.user_id = p_partner and u.sticker_id = k.id and u.count > 0)), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- Name und Team ändern
create table if not exists public.profile_changes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  new_name    text not null check (char_length(new_name) between 2 and 40),
  new_team    text not null check (char_length(new_team) <= 40),
  status      text not null default 'offen' check (status in ('offen', 'ok', 'abgelehnt')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);
alter table public.profile_changes enable row level security;

create or replace function public.request_profile_change(p_name text, p_team text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); n text := btrim(coalesce(p_name, '')); t text := btrim(coalesce(p_team, ''));
begin
  if char_length(n) < 2 or char_length(n) > 40 or char_length(t) > 40 or n ~ '[<>{}]' or t ~ '[<>{}]' then raise exception 'name_ungueltig'; end if;
  if (select count(*) from public.profile_changes where user_id = uid and created_at > now() - interval '1 day') >= 3 then raise exception 'zu_viele'; end if;
  update public.profile_changes set status = 'abgelehnt', decided_at = now() where user_id = uid and status = 'offen';
  insert into public.profile_changes(user_id, new_name, new_team) values (uid, n, t);
  return public.my_profile_change();
end $$;

create or replace function public.my_profile_change() returns jsonb
language sql security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('name', new_name, 'team', new_team, 'status', status, 'at', created_at)
    from public.profile_changes where user_id = auth.uid() and private.is_approved() order by created_at desc limit 1), 'null'::jsonb)
$$;

create or replace function public.admin_profile_changes() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'old_name', p.display_name, 'old_team', p.team,
      'new_name', c.new_name, 'new_team', c.new_team, 'email', p.email, 'at', c.created_at) order by c.created_at)
    from public.profile_changes c join public.profiles p on p.id = c.user_id where c.status = 'offen'), '[]'::jsonb);
end $$;

create or replace function public.admin_decide_profile_change(p_id uuid, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); c public.profile_changes;
begin
  select * into c from public.profile_changes where id = p_id and status = 'offen' for update;
  if not found then raise exception 'nicht_gefunden'; end if;
  update public.profile_changes set status = case when p_ok then 'ok' else 'abgelehnt' end, decided_at = now() where id = p_id;
  if p_ok then
    update public.profiles set display_name = c.new_name, team = c.new_team where id = c.user_id;
    perform private.log('profil_geaendert', c.user_id, jsonb_build_object('name', c.new_name, 'team', c.new_team));
    perform private.push_user(c.user_id, 'trade', '✅ Profil geändert', 'Dein neuer Name und dein Team sind freigegeben.', 'home');
  end if;
  return public.admin_profile_changes();
end $$;

-- ---------------------------------------------------------------- Quiz: 5 schwierigere Unihockey-Fragen pro Tag
delete from public.quiz_bank;
insert into public.quiz_bank(text, options, answer) values
  ('Wie gross ist ein Unihockey-Grossfeld?', array['40 x 20 m', '30 x 15 m', '44 x 22 m', '36 x 18 m'], 0),
  ('Wie viele Löcher hat ein offizieller Unihockeyball?', array['26', '24', '30', '32'], 0),
  ('Welchen Durchmesser hat ein offizieller Unihockeyball?', array['72 mm', '65 mm', '80 mm', '68 mm'], 0),
  ('Wie schwer ist ein offizieller Unihockeyball?', array['23 Gramm', '18 Gramm', '30 Gramm', '35 Gramm'], 0),
  ('Wie lang darf ein Unihockeystock höchstens sein?', array['114 cm', '100 cm', '120 cm', '105 cm'], 0),
  ('Wie hoch ist die Bande beim Grossfeld?', array['50 cm', '30 cm', '70 cm', '1 Meter'], 0),
  ('Wie viele Spieler stehen auf dem Grossfeld pro Team gleichzeitig auf dem Feld?', array['5 Feldspieler und 1 Torhüter', '4 Feldspieler und 1 Torhüter', '6 Feldspieler und 1 Torhüter', '3 Feldspieler und 1 Torhüter'], 0),
  ('Wie viele Spieler stehen auf dem Kleinfeld pro Team gleichzeitig auf dem Feld?', array['3 Feldspieler und 1 Torhüter', '4 Feldspieler und 1 Torhüter', '5 Feldspieler und 1 Torhüter', '2 Feldspieler und 1 Torhüter'], 0),
  ('Bis zu welcher Höhe darf der Ball mit dem Stock gespielt werden?', array['Kniehöhe', 'Hüfthöhe', 'Schulterhöhe', 'Knöchelhöhe'], 0),
  ('Bis wohin darf man beim Ausholen den Stock höchstens heben?', array['Hüfthöhe', 'Kniehöhe', 'Schulterhöhe', 'Kopfhöhe'], 0),
  ('Wo startet der Schütze beim Penalty?', array['Am Mittelpunkt', 'Am Bullypunkt neben dem Tor', 'An der Torraumlinie', 'An der Bande'], 0),
  ('Was ist beim Penalty NICHT erlaubt?', array['Einen Abpraller nachschiessen', 'Den Torhüter umspielen', 'Mit der Rückhand schiessen', 'Eine Finte machen'], 0),
  ('Wie lange darf der Torhüter den Ball höchstens kontrollieren, bevor er ihn auswerfen muss?', array['3 Sekunden', '5 Sekunden', '10 Sekunden', 'So lange er will'], 0),
  ('Was muss beim Auswurf des Torhüters gelten?', array['Der Ball muss vor der Mittellinie den Boden oder einen Spieler berühren', 'Der Ball muss über die Mittellinie fliegen', 'Er muss den Ball mit dem Fuss spielen', 'Er muss zu einem Verteidiger werfen'], 0),
  ('Womit spielt der Torhüter im Unihockey?', array['Ohne Stock', 'Mit einem kurzen Stock', 'Mit einem Stock mit breiter Schaufel', 'Mit zwei Stöcken'], 0),
  ('Wie viele Spieler darf ein Team beim Grossfeld höchstens auf dem Matchblatt haben?', array['20', '15', '25', '18'], 0),
  ('Womit darf ein Feldspieler beim Spielen den Boden berühren?', array['Mit den Füssen und höchstens einem Knie', 'Mit beiden Knien', 'Mit einer Hand', 'Mit Knie und Hand'], 0),
  ('Wie heisst der kleine Raum direkt vor dem Tor, den kein Feldspieler betreten darf?', array['Schutzraum', 'Torraum', 'Sturzraum', 'Wechselzone'], 0),
  ('Wie gross ist der Torraum beim Grossfeld?', array['5 x 4 m', '3 x 2 m', '6 x 6 m', '2.5 x 1 m'], 0),
  ('Wie gross ist der Schutzraum beim Grossfeld?', array['2.5 x 1 m', '5 x 4 m', '3 x 2 m', '1 x 1 m'], 0),
  ('Wie lange dauert ein Grossfeld-Spiel bei den Erwachsenen?', array['3 x 20 Minuten', '2 x 30 Minuten', '4 x 15 Minuten', '3 x 15 Minuten'], 0),
  ('Wie lange ist die Pause zwischen den Dritteln beim Grossfeld?', array['10 Minuten', '5 Minuten', '15 Minuten', '2 Minuten'], 0),
  ('Wie geht das Spiel nach einem Tor weiter?', array['Mit einem Bully am Mittelpunkt', 'Mit einem Freischlag', 'Mit einem Auswurf', 'Mit einem Einschlag an der Bande'], 0),
  ('Was passiert, wenn der Ball das Spielfeld verlässt?', array['Freischlag für den Gegner dort, wo der Ball raus ist', 'Bully am Mittelpunkt', 'Auswurf des Torhüters', 'Penalty'], 0),
  ('Wie viel Abstand müssen die Gegner beim Freischlag auf dem Grossfeld halten?', array['3 Meter', '1 Meter', '5 Meter', '50 Zentimeter'], 0),
  ('Was bekommt ein Team, wenn eine klare Torchance mit einem Foul verhindert wird?', array['Einen Penalty', 'Ein Bully', 'Einen Auswurf', 'Nichts'], 0),
  ('Welche Zeitstrafe ist die kürzeste im Unihockey?', array['2 Minuten', '1 Minute', '3 Minuten', '5 Minuten'], 0),
  ('Wie lange dauert eine persönliche Strafe?', array['10 Minuten', '5 Minuten', '2 Minuten', '20 Minuten'], 0),
  ('Was ist ein «Stockschlag»?', array['Schlagen auf den gegnerischen Stock', 'Ein besonders harter Schuss', 'Ein Pass mit der Rückhand', 'Ballannahme mit dem Stock'], 0),
  ('Was zeigt der Schiedsrichter an, wenn er den Arm hebt, das Spiel aber weiterläuft?', array['Eine verzögerte Strafe (Vorteil)', 'Ein Time-out', 'Das Spielende', 'Ein Tor'], 0),
  ('Wie viele Time-outs hat ein Team pro Spiel?', array['1', '2', '3', 'Keins'], 0),
  ('Wie lange dauert ein Team-Time-out?', array['30 Sekunden', '1 Minute', '2 Minuten', '15 Sekunden'], 0),
  ('Darf ein Feldspieler den Ball mit dem Kopf spielen?', array['Nein, das ist verboten', 'Ja, immer', 'Ja, aber nur einmal', 'Ja, aber nur im Angriff'], 0),
  ('Darf ein Feldspieler den Ball mit der Hand spielen?', array['Nein', 'Ja', 'Ja, aber nur im eigenen Torraum', 'Ja, aber nur beim Bully'], 0),
  ('Was darf der Torhüter bei einem absichtlichen Rückpass eines Mitspielers nicht?', array['Den Ball mit den Händen aufnehmen', 'Den Ball mit dem Fuss spielen', 'Den Ball abwehren', 'Im Torraum stehen'], 0),
  ('Was ist ein «Bully»?', array['Das Anspiel zwischen zwei Gegenspielern', 'Ein Foul', 'Ein Penalty', 'Ein Torhüterwechsel'], 0),
  ('Darf der Torhüter durch einen zusätzlichen Feldspieler ersetzt werden?', array['Ja, jederzeit', 'Nur im letzten Drittel', 'Nein, nie', 'Nur bei einem Penalty'], 0),
  ('Wann wurde der internationale Unihockeyverband IFF gegründet?', array['1986', '1976', '1996', '2002'], 0),
  ('Aus welchem Land kommt Unihockey ursprünglich?', array['Schweden', 'Schweiz', 'Kanada', 'USA'], 0),
  ('Wann wurde swiss unihockey gegründet?', array['1985', '1975', '1995', '2005'], 0),
  ('Wo fand die erste Unihockey-WM der Männer statt?', array['In Schweden (1996)', 'In der Schweiz (1998)', 'In Finnland (2000)', 'In Tschechien (1994)'], 0),
  ('Welches Land hat am meisten WM-Titel bei den Männern?', array['Schweden', 'Finnland', 'Schweiz', 'Tschechien'], 0),
  ('In welchem Jahr wurden die Schweizer Frauen Unihockey-Weltmeisterinnen?', array['2005', '1999', '2011', '2017'], 0),
  ('In welcher Stadt fand die Männer-WM 2022 statt?', array['Zürich', 'Stockholm', 'Helsinki', 'Prag'], 0),
  ('Wie heisst die höchste Schweizer Unihockey-Liga?', array['Unihockey Prime League', 'Super League', 'Swiss Floorball League', 'Elite League'], 0),
  ('Wie viele Drittel hat ein Grossfeld-Spiel?', array['3', '2', '4', '5'], 0);

create or replace function private.make_quiz() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare d date := private.today(); qs jsonb := '[]'; b record;
begin
  -- 5 Unihockey-Fragen: für alle am gleichen Tag gleich
  for b in select * from public.quiz_bank order by md5(d::text || id::text) limit 5 loop
    qs := qs || private.shuffle_q(b.text, b.options, b.answer);
  end loop;
  return qs;
end $$;

-- ---------------------------------------------------------------- Rechte
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
do $$ declare f text; begin
  foreach f in array array['create_trade_multi(uuid,int[],int[],uuid)', 'create_trade(uuid,int,int)', 'respond_trade(uuid,boolean)',
    'my_trades()', 'partner_overview(uuid)', 'request_profile_change(text,text)', 'my_profile_change()',
    'admin_profile_changes()', 'admin_decide_profile_change(uuid,boolean)', 'spin_wheel()', 'claim_challenge(text)', 'duel_answer(uuid,int,int)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
