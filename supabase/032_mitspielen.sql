-- 032 · Mitspielen: Team der Woche, Serie, Matchtag, Wochenend-Turnier, volle Seiten, Saison-Rückblick, Titel, Bär anziehen, Sets, Geschenke
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;
alter table public.user_state add column if not exists freeze_week date, add column if not exists streak_best int not null default 0, add column if not exists title text, add column if not exists jersey_no int not null default 10 check (jersey_no between 1 and 99);
alter table public.shootouts add column if not exists say_a text, add column if not exists say_b text, add column if not exists say_a_at timestamptz, add column if not exists say_b_at timestamptz;
update public.user_state set streak_best = greatest(streak_best, streak);
alter table public.gifts add column if not exists item text;
alter table public.gifts drop constraint if exists gifts_kind_check;
alter table public.gifts add constraint gifts_kind_check check (kind in ('stickers', 'gold', 'holo', 'legend', 'camp', 'packs', 'special', 'coins', 'wheel', 'mega', 'item'));
alter table public.shop_items add column if not exists parts text[];
insert into private.app_settings(key, value) values ('page_coins', '15'), ('win_coins', '10'), ('gift_week', '2'), ('set_percent', '20'), ('team_best', '5') on conflict (key) do nothing;

create table if not exists private.team_wins (week date primary key, team text not null, pts int not null, at timestamptz not null default now());
create table if not exists private.match_wins (day date primary key, match bigint not null);
create table if not exists private.tours (id bigint generated always as identity primary key, sat date not null, grp int not null, round int not null default 1, done boolean not null default false, unique (sat, grp));
create table if not exists private.tour_signups (sat date not null, user_id uuid not null references public.profiles(id) on delete cascade, at timestamptz not null default now(), primary key (sat, user_id));
create table if not exists private.tour_matches (id bigint generated always as identity primary key, tour bigint not null references private.tours(id) on delete cascade, round int not null, slot int not null,
  a uuid references public.profiles(id) on delete set null, b uuid references public.profiles(id) on delete set null, bot_a text, bot_b text, pa int[], pb int[], log jsonb not null default '[]', sa int not null default 0, sb int not null default 0,
  winner text check (winner in ('a', 'b')), walkover boolean not null default false, ends timestamptz not null, unique (tour, round, slot));
create table if not exists private.trophies (user_id uuid not null references public.profiles(id) on delete cascade, sat date not null, place int not null check (place in (1, 2)), primary key (user_id, sat));
create table if not exists private.title_holders (key text primary key, user_id uuid not null references public.profiles(id) on delete cascade, value int not null, since timestamptz not null default now());
do $$ declare t text; begin foreach t in array array['team_wins', 'match_wins', 'tours', 'tour_signups', 'tour_matches', 'trophies', 'title_holders'] loop execute 'alter table private.' || t || ' enable row level security'; end loop; end $$;

create or replace function private.day_at(d date, hr int) returns timestamptz language sql stable set search_path = '' as $$ select (d + make_interval(hours => hr)) at time zone 'Europe/Zurich' $$;
create or replace function private.zday(t timestamptz) returns date language sql immutable set search_path = '' as $$ select (t at time zone 'Europe/Zurich')::date $$;

-- ================================================================ Serie: ein freier Tag pro Woche, Geschenke nach 3, 7, 14 und 30 Tagen
create or replace function private.daily(uid uuid) returns public.user_state language plpgsql volatile security definer set search_path = '' as $$
declare s public.user_state; d date := private.today(); first boolean; saved boolean := false; st int; pk int; pos int;
begin
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  select * into s from public.user_state where user_id = uid for update;
  if s.last_day is distinct from d then
    first := s.last_day is null;
    saved := s.last_day = d - 2 and s.streak > 1 and s.freeze_week is distinct from private.week_start(d - 1);
    st := case when s.last_day = d - 1 or saved then s.streak + 1 else 1 end;
    pk := greatest(s.packs, least(s.packs + 1, 3)); pos := (st - 1) % 30 + 1;
    update public.user_state set packs = pk, streak = st, streak_best = greatest(streak_best, st), last_day = d, freeze_week = case when saved then private.week_start(d - 1) else freeze_week end,
      message = case when first then null when saved then format('Tag %s: Dein freier Tag hat die Serie gerettet!', st) else format('Tag %s in Folge: dein Gratis-Päckli ist da!', st) end, updated_at = now()
    where user_id = uid returning * into s;
    if pos in (3, 7, 14, 30) then
      insert into public.gifts(user_id, kind, amount, message) values (uid, case pos when 3 then 'coins' when 7 then 'packs' when 14 then 'special' else 'gold' end, case pos when 3 then 15 when 7 then 2 else 1 end, st || ' Tage in Folge dabei!');
    end if;
  end if;
  return s;
end $$;

-- ================================================================ Volle Seite
create or replace function public.page_claim(p_idx int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); x public.sections; c int := private.num('page_coins');
begin
  select * into x from public.sections where idx = p_idx; if x.idx is null then raise exception 'unbekannt'; end if;
  perform 1 from public.user_state where user_id = uid for update;
  if exists (select 1 from public.user_state where user_id = uid and ('seite-' || x.id) = any(claimed)) then raise exception 'schon_geholt'; end if;
  if not private.section_done(uid, x.first_no, x.last_no) then raise exception 'noch_nicht_erreicht'; end if;
  update public.user_state set claimed = claimed || ('seite-' || x.id) where user_id = uid; perform private.move_coins(uid, c, 'seite', x.id);
  return private.state_json(uid) || jsonb_build_object('won', c, 'page', x.title);
end $$;

-- ================================================================ Team der Woche
/** Punkte pro Mitglied und Bereich. Pro Tag gedeckelt, damit niemand mit einer einzigen Sache alles gewinnt. */
create or replace function private.team_points(d0 date, d1 date) returns table (u uuid, k text, p int) language sql stable security definer set search_path = '' as $$
  select z.u, z.k, sum(z.p)::int from (
    select user_id u, 'quiz' k, correct * 2 p from public.quiz_attempts where day >= d0 and day < d1
    union all select user_id, 'dabei', 3 from public.activity where day >= d0 and day < d1
    union all select user_id, 'spiele', least(16, 4 * count(*))::int from public.arcade_runs where day >= d0 and day < d1 and coins > 0 group by user_id, day
    union all select user_id, 'boss', 5 from public.boss_runs where day >= d0 and day < d1 and dmg > 0
    union all select q.u, 'penalty', least(20, sum(q.p))::int from (
        select x.a u, private.zday(x.ended_at) d, case when x.winner = 'a' then case when x.bot then 2 else 6 end when x.bot then 0 else 2 end p from public.shootouts x where x.status = 'fertig' and jsonb_array_length(x.log) >= 4 and x.ended_at >= private.day_at(d0, 0) and x.ended_at < private.day_at(d1, 0)
        union all select x.b, private.zday(x.ended_at), case when x.winner = 'b' then 6 else 2 end from public.shootouts x where x.status = 'fertig' and not x.bot and x.b is not null and jsonb_array_length(x.log) >= 4 and x.ended_at >= private.day_at(d0, 0) and x.ended_at < private.day_at(d1, 0)) q group by q.u, q.d
    union all select q.u, 'duell', least(18, sum(q.p))::int from (
        select v.u, private.zday(x.created_at) d, case when x.winner = v.u then 6 else 2 end p from public.duels x cross join lateral (values (x.challenger), (x.opponent)) v(u) where x.status = 'fertig' and x.created_at >= private.day_at(d0, 0) and x.created_at < private.day_at(d1, 0)) q group by q.u, q.d
    union all select t.user_id, 'tipps', least(16, greatest(2, t.coins / 5))::int from public.tips t join public.matches m on m.id = t.match where t.coins > 0 and m.kickoff >= private.day_at(d0, 0) and m.kickoff < private.day_at(d1, 0)
  ) z where z.p > 0 group by z.u, z.k $$;
/** Es zählen die besten fünf jedes Teams: so haben kleine Teams die gleiche Chance wie grosse. */
create or replace function private.team_table(w date) returns table (team text, pts int, n int, pos int) language sql stable security definer set search_path = '' as $$
  with m as (select t.u, sum(t.p)::int p from private.team_points(w, w + 7) t group by t.u),
       r as (select pr.team, m.p, row_number() over (partition by pr.team order by m.p desc) rn from m join public.profiles pr on pr.id = m.u where pr.status = 'approved' and coalesce(pr.team, '') <> '')
  select r.team, (sum(r.p) filter (where r.rn <= private.num('team_best')))::int, count(*)::int, row_number() over (order by sum(r.p) filter (where r.rn <= private.num('team_best')) desc, r.team)::int from r group by r.team $$;
create or replace function public.team_week() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); w date := private.week_start(); mt text;
begin
  select team into mt from public.profiles where id = uid;
  return jsonb_build_object('week', w, 'ends', private.day_at(w + 7, 0), 'team', mt, 'best', private.num('team_best'),
    'teams', coalesce((select jsonb_agg(jsonb_build_object('team', t.team, 'pts', t.pts, 'n', t.n, 'mine', t.team = mt) order by t.pos) from private.team_table(w) t), '[]'::jsonb),
    'mine', coalesce((select jsonb_object_agg(t.k, t.p) from private.team_points(w, w + 7) t where t.u = uid), '{}'::jsonb),
    'mates', coalesce((select jsonb_agg(z order by z.pts desc, z.name) from (select p.display_name as name, p.avatar, p.id = uid as me, sum(t.p)::int as pts from private.team_points(w, w + 7) t join public.profiles p on p.id = t.u and p.team = mt and p.status = 'approved' group by p.id order by pts desc limit 12) z), '[]'::jsonb),
    'last', (select jsonb_build_object('team', x.team, 'pts', x.pts, 'week', x.week, 'mine', x.team = mt) from private.team_wins x where x.week = w - 7));
end $$;
create or replace function private.team_prize() returns int language plpgsql volatile security definer set search_path = '' as $$
declare w date := private.week_start() - 7; t record; r record; n int := 0;
begin
  select * into t from private.team_table(w) x where x.pos = 1 and x.pts > 0; if t.team is null then return 0; end if;
  insert into private.team_wins(week, team, pts) values (w, t.team, t.pts) on conflict do nothing; if not found then return 0; end if;
  for r in select p.id from public.profiles p where p.status = 'approved' and p.team = t.team and exists (select 1 from private.team_points(w, w + 7) q where q.u = p.id) loop
    n := n + 1; insert into public.gifts(user_id, kind, amount, message) values (r.id, 'packs', 1, case t.team when 'Anderes' then 'Die Fans sind' else t.team || ' ist' end || ' das Team der Woche!');
    perform private.push_user(r.id, 'news', 'Team der Woche!', 'Dein Team hat gewonnen. Ein Päckli wartet auf dich.', 'home');
  end loop; return n;
end $$;
create or replace function private.team_crown() returns text language sql stable security definer set search_path = '' as $$ select team from private.team_wins where week = private.week_start() - 7 $$;

-- ================================================================ Matchtag
create or replace function private.md_bonus(uid uuid) returns date language sql stable security definer set search_path = '' as $$
  select w.day from private.match_wins w where w.day between private.today() - 2 and private.today() and not exists (select 1 from public.daily_claims c where c.user_id = uid and c.day = w.day and c.key = 'sieg') order by w.day limit 1 $$;
create or replace function public.matchday_state() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d date := private.today(); nd date; b date := private.md_bonus(uid);
begin
  select private.zday(min(kickoff)) into nd from public.matches where gone is null and kickoff >= private.day_at(d, 0);
  return jsonb_build_object('today', d, 'day', nd, 'coins', private.num('win_coins'),
    'bonus', (select jsonb_build_object('day', b, 'team', m.team, 'opponent', m.opponent, 'us', m.us, 'them', m.them) from private.match_wins w join public.matches m on m.id = w.match where w.day = b),
    'got', exists (select 1 from public.daily_claims c where c.user_id = uid and c.day = d and c.key = 'sieg'),
    'games', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'team', m.team, 'opponent', m.opponent, 'home', m.home, 'place', m.place, 'kickoff', m.kickoff, 'us', m.us, 'them', m.them, 'src', m.src, 'logo', m.logo, 'tip', (select jsonb_build_array(t.us, t.them) from public.tips t where t.match = m.id and t.user_id = uid)) order by m.kickoff, m.id)
      from public.matches m where m.gone is null and private.zday(m.kickoff) = nd), '[]'::jsonb));
end $$;
create or replace function public.matchday_claim() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d date; c int := private.num('win_coins');
begin
  perform 1 from public.user_state where user_id = uid for update; d := private.md_bonus(uid); if d is null then raise exception 'noch_nicht_erreicht'; end if;
  insert into public.daily_claims(user_id, day, key) values (uid, d, 'sieg'); perform private.move_coins(uid, c, 'sieg', d::text);
  return private.state_json(uid) || jsonb_build_object('won', c);
end $$;
select private.patch('private.match_settle(bigint,int,int)', 'update public.matches set us = p_us, them = p_them where id = mid;', 'update public.matches set us = p_us, them = p_them where id = mid; if p_us > p_them and m.kickoff > now() - interval ''3 days'' then insert into private.match_wins(day, match) values (private.zday(m.kickoff), mid) on conflict do nothing; end if;');
insert into private.match_wins(day, match) select distinct on (private.zday(kickoff)) private.zday(kickoff), id from public.matches where us > them and gone is null and kickoff > now() - interval '3 days' order by private.zday(kickoff), id on conflict do nothing;

-- ================================================================ Wochenend-Turnier: Anmelden bis Samstag 12 Uhr, Viertelfinal bis So 10, Halbfinal bis So 15, Final bis So 20 Uhr
create or replace function private.tour_next() returns date language sql stable set search_path = '' as $$ select case when now() < private.day_at(private.week_start() + 5, 12) then private.week_start() + 5 else private.week_start() + 12 end $$;
create or replace function private.tour_ends(s date, r int) returns timestamptz language sql stable set search_path = '' as $$ select greatest(private.day_at(s + 1, case r when 1 then 10 when 2 then 15 else 20 end), now() + interval '2 hours') $$;
/** Eine Partie auswerten: gleiche Regeln wie im Penaltyduell. Die ersten fünf Ecken sind Schüsse, die nächsten fünf Paraden. */
create or replace function private.tour_play(mid bigint) returns void language plpgsql volatile security definer set search_path = '' as $$
declare m private.tour_matches; r int := 0; i int; z int; k int; sh text; res text; l jsonb := '[]'; va int := 0; vb int := 0; w text;
begin
  select * into m from private.tour_matches where id = mid for update; if m.winner is not null then return; end if;
  loop
    i := r / 2 + 1; sh := case when r % 2 = 0 then 'a' else 'b' end;
    if i <= 5 then z := case sh when 'a' then m.pa[i] else m.pb[i] end; k := case sh when 'a' then m.pb[5 + i] else m.pa[5 + i] end; else z := floor(random() * 6); k := floor(random() * 6); end if;
    res := case when z = k then 'halten' when z % 3 = k % 3 and random() < 0.7 then 'halten' when z / 3 = k / 3 and abs(z - k) = 1 and random() < 0.12 then 'halten' when random() < 0.05 then 'pfosten' else 'tor' end;
    if res = 'tor' then if sh = 'a' then va := va + 1; else vb := vb + 1; end if; end if;
    l := l || jsonb_build_object('s', sh, 'z', z, 'k', k, 'r', res); r := r + 1;
    if r <= 10 then if va > vb + 5 - r / 2 then w := 'a'; elsif vb > va + 5 - (r + 1) / 2 then w := 'b'; end if; end if;
    if r >= 10 and r % 2 = 0 and va <> vb then w := case when va > vb then 'a' else 'b' end; end if;
    if r >= 40 then w := coalesce(w, case when random() < 0.5 then 'a' else 'b' end); end if;
    exit when w is not null;
  end loop;
  update private.tour_matches x set log = l, sa = va, sb = vb, winner = w where x.id = mid;
end $$;
create or replace function private.tour_tick() returns void language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_variable
declare v_sat date; n int; g int; tid bigint; t private.tours; m private.tour_matches; r record; h uuid[]; bots text[] := array['Bot Tatze', 'Bot Brummi', 'Bot Pranke', 'Bot Flocke', 'Bot Kralle', 'Bot Zottel', 'Bot Honig', 'Bot Schnee']; ord int[] := array[0, 4, 2, 6, 1, 5, 3, 7]; s_u uuid[]; s_b text[]; j int; rnd int; wu uuid; wb text; lu uuid;
begin
  if not pg_catalog.pg_try_advisory_xact_lock(hashtext('tour_tick')) then return; end if;
  v_sat := private.week_start() + 5;
  if now() >= private.day_at(v_sat, 12) and not exists (select 1 from private.tours x where x.sat = v_sat) then
    select array_agg(q.user_id) into h from (select s.user_id from private.tour_signups s join public.profiles p on p.id = s.user_id and p.status = 'approved' where s.sat = v_sat order by random()) q; n := coalesce(array_length(h, 1), 0);
    g := (n + 7) / 8;
    for i in 1..g loop
      insert into private.tours(sat, grp) values (v_sat, i) returning id into tid; s_u := array_fill(null::uuid, array[8]); s_b := array_fill(null::text, array[8]); j := 0;
      for k in 1..n loop if (k - 1) % g = i - 1 then j := j + 1; s_u[ord[j] + 1] := h[k]; end if; end loop;
      for k in 1..8 loop if s_u[k] is null then s_b[k] := bots[k]; end if; end loop;
      for k in 0..3 loop insert into private.tour_matches(tour, round, slot, a, b, bot_a, bot_b, ends) values (tid, 1, k, s_u[k * 2 + 1], s_u[k * 2 + 2], s_b[k * 2 + 1], s_b[k * 2 + 2], private.tour_ends(v_sat, 1)); end loop;
      for r in select x.u from unnest(s_u) x(u) where x.u is not null loop perform private.push_user(r.u, 'events', 'Das Turnier läuft!', 'Dein Viertelfinal ist bereit. Wähle deine Ecken.', 'tour'); end loop;
    end loop;
  end if;
  for t in select * from private.tours where not done order by id for update loop
    loop
      for m in select * from private.tour_matches where tour = t.id and round = t.round and winner is null for update loop
        if m.bot_a is not null and m.pa is null then m.pa := array(select floor(random() * 6)::int from generate_series(1, 10)); end if;
        if m.bot_b is not null and m.pb is null then m.pb := array(select floor(random() * 6)::int from generate_series(1, 10)); end if;
        update private.tour_matches set pa = m.pa, pb = m.pb where id = m.id;
        if m.pa is not null and m.pb is not null then perform private.tour_play(m.id);
        elsif m.ends < now() or (m.a is null and m.bot_a is null) or (m.b is null and m.bot_b is null) then
          update private.tour_matches set walkover = true, winner = case when m.pa is not null then 'a' when m.pb is not null then 'b' when random() < 0.5 then 'a' else 'b' end where id = m.id;
        end if;
      end loop;
      exit when exists (select 1 from private.tour_matches where tour = t.id and round = t.round and winner is null);
      if t.round = 3 then
        select case winner when 'a' then a else b end, case winner when 'a' then b else a end into wu, lu from private.tour_matches where tour = t.id and round = 3;
        update private.tours set done = true where id = t.id;
        if wu is not null then
          insert into private.trophies(user_id, sat, place) values (wu, t.sat, 1) on conflict do nothing; insert into public.gifts(user_id, kind, amount, message) values (wu, 'special', 1, 'Turniersieg! Der Pokal gehört dir.');
          insert into public.feed(user_id, kind, sticker) values (wu, 'cup', null); perform private.push_user(wu, 'events', 'Du hast das Turnier gewonnen!', 'Der Pokal steht in deinem Profil.', 'tour');
        end if;
        if lu is not null then insert into private.trophies(user_id, sat, place) values (lu, t.sat, 2) on conflict do nothing; insert into public.gifts(user_id, kind, amount, message) values (lu, 'coins', 25, 'Zweiter Platz im Turnier. Stark!'); end if;
        exit;
      end if;
      rnd := t.round + 1;
      for k in 0..(case rnd when 2 then 1 else 0 end) loop
        insert into private.tour_matches(tour, round, slot, a, bot_a, b, bot_b, ends)
          select t.id, rnd, k, case x.winner when 'a' then x.a else x.b end, case x.winner when 'a' then x.bot_a else x.bot_b end, case y.winner when 'a' then y.a else y.b end, case y.winner when 'a' then y.bot_a else y.bot_b end, private.tour_ends(t.sat, rnd)
          from private.tour_matches x, private.tour_matches y where x.tour = t.id and x.round = t.round and x.slot = k * 2 and y.tour = t.id and y.round = t.round and y.slot = k * 2 + 1 returning * into m;
        foreach wu in array array[m.a, m.b] loop if wu is not null then perform private.push_user(wu, 'events', case rnd when 2 then 'Du bist im Halbfinal!' else 'Du bist im Final!' end, 'Wähle jetzt deine Ecken.', 'tour'); end if; end loop;
      end loop;
      update private.tours set round = rnd where id = t.id; t.round := rnd;
    end loop;
  end loop;
end $$;
-- ================================================================ Titel: gehört immer nur der besten Person im Bereich, nie im Shop
create or replace function private.title_defs() returns table (key text, name text, what text, minv int, sort int) language sql immutable set search_path = '' as $$ values
  ('album', 'Album-Legende', 'Am meisten Sticker eingeklebt', 30, 1), ('cup', 'Turnier-Champion', 'Am meisten Turniere gewonnen', 1, 2), ('penalty', 'Penalty-Ass', 'Am meisten Penaltyduelle gewonnen', 3, 3),
  ('tipps', 'Tipp-Orakel', 'Am meisten Coins mit Tipps geholt', 30, 4), ('quiz', 'Quiz-Genie', 'Am meisten Quizfragen richtig', 20, 5), ('duell', 'Duell-Profi', 'Am meisten Quiz-Duelle gewonnen', 3, 6),
  ('boss', 'Bossbezwinger', 'Am meisten Schaden beim Boss-Bär', 500, 7), ('goalie', 'Eiserne Wand', 'Bestes Resultat im Goalie-Spiel', 10, 8), ('slalom', 'Dribbel-Star', 'Bestes Resultat im Slalom', 15, 9),
  ('torwand', 'Scharfschütze', 'Bestes Resultat an der Torwand', 8, 10), ('tausch', 'Tausch-Profi', 'Am meisten Sticker getauscht', 5, 11), ('serie', 'Dauerbrenner', 'Längste Serie ohne Pause', 7, 12) $$;
create or replace function private.look(u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_object_agg(e.key, e.value) from public.user_state s, jsonb_each_text(s.equip) e where s.user_id = u and e.key in ('helm', 'brille', 'trikot', 'umhang', 'jubel', 'frame2', 'nummer')), '{}'::jsonb) || coalesce((select jsonb_build_object('no', s.jersey_no, 'vor', left(split_part(coalesce(p.display_name, ''), ' ', 1), 12)) from public.user_state s join public.profiles p on p.id = s.user_id where s.user_id = u and s.equip ? 'nummer'), '{}'::jsonb) $$;
create or replace function private.title_of(u uuid) returns text language sql stable security definer set search_path = '' as $$
  select d.name from private.title_holders h join private.title_defs() d on d.key = h.key left join public.user_state s on s.user_id = h.user_id
  where h.user_id = u and coalesce(s.title, '') <> 'aus' order by (h.key = s.title) desc nulls last, d.sort limit 1 $$;
create or replace function private.tour_person(u uuid, bot text, me uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when u is null then jsonb_build_object('name', coalesce(bot, 'Mitglied'), 'bot', true) else (select jsonb_build_object('name', p.display_name, 'avatar', p.avatar, 'me', p.id = me, 'title', private.title_of(p.id), 'look', private.look(p.id)) from public.profiles p where p.id = u) end $$;
create or replace function public.tour_state() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); nx date := private.tour_next(); t private.tours;
begin
  perform private.tour_tick();
  select x.* into t from private.tours x where x.sat = (select max(sat) from private.tours) order by exists (select 1 from private.tour_matches m where m.tour = x.id and uid in (m.a, m.b)) desc, x.grp limit 1;
  return jsonb_build_object('now', now(), 'sat', nx, 'starts', private.day_at(nx, 12), 'signed', exists (select 1 from private.tour_signups where sat = nx and user_id = uid),
    'people', coalesce((select jsonb_agg(jsonb_build_object('name', p.display_name, 'avatar', p.avatar, 'me', p.id = uid) order by s.at) from private.tour_signups s join public.profiles p on p.id = s.user_id where s.sat = nx), '[]'::jsonb),
    'tour', case when t.id is null then null else jsonb_build_object('id', t.id, 'sat', t.sat, 'round', t.round, 'done', t.done, 'matches', (select jsonb_agg(jsonb_build_object('id', m.id, 'round', m.round, 'slot', m.slot, 'a', private.tour_person(m.a, m.bot_a, uid), 'b', private.tour_person(m.b, m.bot_b, uid), 'sa', m.sa, 'sb', m.sb, 'winner', m.winner, 'walkover', m.walkover, 'ends', m.ends,
        'mine', uid in (m.a, m.b), 'picked', case when m.a = uid then m.pa is not null when m.b = uid then m.pb is not null end) order by m.round, m.slot) from private.tour_matches m where m.tour = t.id)) end,
    'cups', coalesce((select jsonb_agg(z order by z.g desc, z.s desc, z.name) from (select p.display_name as name, p.avatar, p.id = uid as me, count(*) filter (where c.place = 1) as g, count(*) filter (where c.place = 2) as s from private.trophies c join public.profiles p on p.id = c.user_id and p.status = 'approved' group by p.id limit 20) z), '[]'::jsonb),
    'mine', coalesce((select jsonb_agg(jsonb_build_object('sat', c.sat, 'place', c.place) order by c.sat desc) from private.trophies c where c.user_id = uid), '[]'::jsonb));
end $$;
create or replace function public.tour_join(p_on boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); nx date := private.tour_next();
begin
  if p_on then insert into private.tour_signups(sat, user_id) values (nx, uid) on conflict do nothing; else delete from private.tour_signups where sat = nx and user_id = uid; end if;
  return public.tour_state();
end $$;
create or replace function public.tour_pick(p_match bigint, p_picks int[]) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); m private.tour_matches;
begin
  if array_length(p_picks, 1) is distinct from 10 or exists (select 1 from unnest(p_picks) x where x is null or x not between 0 and 5) then raise exception 'ungueltig'; end if;
  select * into m from private.tour_matches where id = p_match for update; if m.id is null or uid is distinct from m.a and uid is distinct from m.b then raise exception 'nicht_gefunden'; end if;
  if m.winner is not null or m.ends < now() then raise exception 'runde_vorbei'; end if;
  if (m.a = uid and m.pa is not null) or (m.b = uid and m.pb is not null) then raise exception 'schon_gewaehlt'; end if;
  if m.a = uid then update private.tour_matches set pa = p_picks where id = m.id; else update private.tour_matches set pb = p_picks where id = m.id; end if;
  return public.tour_state();
end $$;
create or replace function public.tour_match(p_match bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); m private.tour_matches; f boolean;
begin
  select * into m from private.tour_matches where id = p_match; if m.id is null or m.winner is null then raise exception 'nicht_gefunden'; end if; f := m.b is distinct from uid;
  return jsonb_build_object('id', m.id, 'round', m.round, 'mine', uid in (m.a, m.b), 'me', private.tour_person(case when f then m.a else m.b end, case when f then m.bot_a else m.bot_b end, uid), 'op', private.tour_person(case when f then m.b else m.a end, case when f then m.bot_b else m.bot_a end, uid),
    'won', (m.winner = 'a') = f, 'walkover', m.walkover, 'log', coalesce((select jsonb_agg(jsonb_build_object('me', (x->>'s' = 'a') = f, 'z', x->'z', 'k', x->'k', 'r', x->'r') order by o) from jsonb_array_elements(m.log) with ordinality q(x, o)), '[]'::jsonb));
end $$;

create or replace function private.title_scores() returns table (k text, u uuid, v int) language sql stable security definer set search_path = '' as $$
  select z.k, z.u, z.v::int from (
    select 'album' k, p.id u, private.album_count(p.id)::bigint v from public.profiles p where p.status = 'approved'
    union all select 'cup', user_id, count(*) from private.trophies where place = 1 group by user_id
    union all select 'penalty', case winner when 'a' then a else b end, count(*) from public.shootouts where status = 'fertig' and not bot and winner in ('a', 'b') and jsonb_array_length(log) >= 4 group by 2
    union all select 'tipps', user_id, sum(coins) from public.tips where coins > 0 group by user_id
    union all select 'quiz', user_id, sum(correct) from public.quiz_attempts group by user_id
    union all select 'duell', winner, count(*) from public.duels where status = 'fertig' and winner is not null group by winner
    union all select 'boss', user_id, sum(dmg) from public.boss_runs where dmg is not null group by user_id
    union all select game, user_id, max(score) from public.arcade_runs where game in ('goalie', 'slalom', 'torwand') and score is not null group by game, user_id
    union all select 'tausch', w.u, count(*) from public.trades t cross join lateral (values (t.from_user), (t.to_user)) w(u) where t.status = 'angenommen' group by w.u
    union all select 'serie', user_id, streak_best from public.user_state) z join public.profiles q on q.id = z.u and q.status = 'approved' $$;
create or replace function private.titles_refresh() returns void language plpgsql volatile security definer set search_path = '' as $$
declare d record; h private.title_holders; b record; old text;
begin
  if not pg_catalog.pg_try_advisory_xact_lock(hashtext('titles')) then return; end if;
  create temp table if not exists tmp_titles(k text, u uuid, v int) on commit drop; truncate pg_temp.tmp_titles; insert into pg_temp.tmp_titles select * from private.title_scores();
  for d in select * from private.title_defs() loop
    h := null; b := null; select * into h from private.title_holders where key = d.key;
    -- Gleichstand: der Titel bleibt, wo er ist. Man muss wirklich besser sein.
    select t.u, t.v into b from pg_temp.tmp_titles t join public.profiles p on p.id = t.u where t.k = d.key and t.v >= d.minv order by t.v desc, (t.u = h.user_id) desc nulls last, p.created_at limit 1;
    if b.u is null then delete from private.title_holders where key = d.key; continue; end if;
    if h.user_id = b.u then update private.title_holders set value = b.v where key = d.key and value <> b.v; continue; end if;
    insert into private.title_holders(key, user_id, value) values (d.key, b.u, b.v) on conflict (key) do update set user_id = excluded.user_id, value = excluded.value, since = now();
    insert into public.feed(user_id, kind, sticker) values (b.u, 'titel:' || d.key, null); perform private.push_user(b.u, 'news', 'Neuer Titel: ' || d.name, d.what || '. Solange du vorne bist, gehört er dir.', 'titles');
    if h.user_id is not null then select display_name into old from public.profiles where id = b.u; perform private.push_user(h.user_id, 'news', d.name || ' ist weg!', coalesce(old, 'Jemand') || ' war besser. Hol dir den Titel zurück!', 'titles'); end if;
  end loop;
end $$;
create or replace function public.titles_state() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return jsonb_build_object('pick', (select title from public.user_state where user_id = uid), 'shown', private.title_of(uid), 'list', (select jsonb_agg(jsonb_build_object('key', d.key, 'name', d.name, 'what', d.what, 'least', d.minv, 'value', h.value, 'since', h.since, 'me', h.user_id = uid,
    'holder', case when h.user_id is not null then (select jsonb_build_object('name', p.display_name, 'avatar', p.avatar) from public.profiles p where p.id = h.user_id) end, 'mine', coalesce((select s.v from private.title_scores() s where s.k = d.key and s.u = uid), 0)) order by d.sort) from private.title_defs() d left join private.title_holders h on h.key = d.key));
end $$;
create or replace function public.title_pick(p_key text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if p_key is not null and p_key <> 'aus' and not exists (select 1 from private.title_holders where key = p_key and user_id = uid) then raise exception 'nicht_dein_titel'; end if;
  update public.user_state set title = p_key where user_id = uid; return public.titles_state();
end $$;

-- ================================================================ Saison-Rückblick
create or replace function public.season_recap() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return (select jsonb_build_object('name', p.display_name, 'team', p.team, 'since', p.created_at, 'fields', private.album_count(uid), 'packs', s.opened, 'streak', s.streak_best, 'title', private.title_of(uid),
    'days', (select count(*) from public.activity where user_id = uid), 'trades', (select count(*) from public.trades where status = 'angenommen' and uid in (from_user, to_user)),
    'quiz', (select coalesce(sum(correct), 0) from public.quiz_attempts where user_id = uid),
    'tip', (select jsonb_build_object('team', m.team, 'opponent', m.opponent, 'us', t.us, 'them', t.them, 'coins', t.coins) from public.tips t join public.matches m on m.id = t.match where t.user_id = uid and t.coins > 0 order by t.coins desc, t.at limit 1),
    'tips', (select count(*) from public.tips where user_id = uid and coins > 0), 'wins', (select count(*) from public.shootouts where status = 'fertig' and ((winner = 'a' and a = uid) or (winner = 'b' and b = uid))),
    'goals', (select coalesce(sum(case when a = uid then sa else sb end), 0) from public.shootouts where status = 'fertig' and uid in (a, b)), 'boss', (select coalesce(sum(dmg), 0) from public.boss_runs where user_id = uid),
    'cups', (select count(*) from private.trophies where user_id = uid and place = 1), 'coins', (select coalesce(sum(delta), 0) from public.coin_log where user_id = uid and delta > 0 and reason not in ('gebot-zurueck', 'woche')),
    'rare', (select count(*) from public.user_stickers u join public.stickers k on k.id = u.sticker_id where u.user_id = uid and u.count > 0 and k.kind in ('goldv', 'holo', 'legend')), 'gold', (select count(*) from public.user_stickers where user_id = uid and tier > 0))
    from public.profiles p join public.user_state s on s.user_id = p.id where p.id = uid);
end $$;

-- ================================================================ Shop: Jubel, Bär anziehen, Einklebe-Effekte, Sets, Geschenke
insert into public.shop_items(id, cat, name, price, sort) values
  ('jubel:konfetti', 'jubel', 'Konfettikanone', 90, 1), ('jubel:nebelhorn', 'jubel', 'Nebelhorn', 120, 2), ('jubel:flammen', 'jubel', 'Flammenwand', 180, 3), ('jubel:laser', 'jubel', 'Laser-Show', 200, 4), ('jubel:tanz', 'jubel', 'Tanzender Bär', 220, 5), ('jubel:blitz', 'jubel', 'Gewitter', 240, 6), ('jubel:feuerwerk', 'jubel', 'Feuerwerk', 280, 7), ('jubel:gold', 'jubel', 'Goldregen', 360, 8),
  ('helm:cap', 'helm', 'Cap', 60, 1), ('helm:muetze', 'helm', 'Wintermütze', 80, 2), ('helm:goalie', 'helm', 'Goalie-Helm', 140, 3), ('helm:wikinger', 'helm', 'Wikingerhelm', 180, 4), ('helm:zylinder', 'helm', 'Zylinder', 160, 5), ('helm:krone', 'helm', 'Goldkrone', 380, 6),
  ('brille:sonne', 'brille', 'Sonnenbrille', 70, 1), ('brille:ski', 'brille', 'Skibrille', 110, 2), ('brille:pixel', 'brille', 'Pixelbrille', 130, 3), ('brille:laser', 'brille', 'Laser-Visier', 220, 4),
  ('trikot:schwarz', 'trikot', 'Trikot Schwarz', 90, 1), ('trikot:weiss', 'trikot', 'Trikot Weiss', 90, 2), ('trikot:gruen', 'trikot', 'Trikot Grün', 90, 3), ('trikot:neon', 'trikot', 'Trikot Neon', 150, 4), ('trikot:eis', 'trikot', 'Trikot Eis', 170, 5), ('trikot:gold', 'trikot', 'Trikot Gold', 320, 6),
  ('umhang:rot', 'umhang', 'Umhang Rot', 120, 1), ('umhang:nacht', 'umhang', 'Umhang Nacht', 150, 2), ('umhang:eis', 'umhang', 'Umhang Eis', 190, 3), ('umhang:gold', 'umhang', 'Umhang Gold', 340, 4),
  ('pastefx:funken', 'pastefx', 'Funken', 80, 1), ('pastefx:konfetti', 'pastefx', 'Konfetti', 100, 2), ('pastefx:eis', 'pastefx', 'Eis', 140, 3), ('pastefx:feuer', 'pastefx', 'Feuer', 160, 4), ('pastefx:blitz', 'pastefx', 'Blitz', 180, 5), ('pastefx:gold', 'pastefx', 'Goldstaub', 260, 6),
  ('nummer:weiss', 'nummer', 'Rückennummer Weiss', 100, 1), ('nummer:schwarz', 'nummer', 'Rückennummer Schwarz', 100, 2), ('nummer:gold', 'nummer', 'Rückennummer Gold', 260, 3),
  ('tor:schwarz', 'tor', 'Tor Schwarz', 120, 1), ('tor:blau', 'tor', 'Tor Blau', 120, 2), ('tor:neon', 'tor', 'Tor Neon', 190, 3), ('tor:eis', 'tor', 'Tor Eis', 210, 4), ('tor:gold', 'tor', 'Tor Gold', 380, 5),
  ('spruch:baer', 'spruch', 'Bären-Sprüche', 60, 1), ('spruch:cool', 'spruch', 'Coole Sprüche', 60, 2), ('spruch:profi', 'spruch', 'Profi-Sprüche', 60, 3) on conflict (id) do nothing;
insert into public.shop_items(id, cat, name, price, sort, parts) values
  ('set:feuer', 'set', 'Feuer-Set', 1, 1, array['intro:explosion', 'music:vollgas', 'theme:lava', 'ball:feuer', 'pastefx:feuer']), ('set:eis', 'set', 'Eis-Set', 1, 2, array['intro:blitz', 'music:chill', 'theme:eis', 'ball:eis', 'pastefx:eis']),
  ('set:neon', 'set', 'Neon-Set', 1, 3, array['intro:warp', 'music:neon', 'theme:neon', 'ball:neon', 'jubel:laser']), ('set:gold', 'set', 'Gold-Set', 1, 4, array['intro:pokal', 'music:finale', 'theme:gold', 'ball:gold', 'jubel:gold']),
  ('set:playoff', 'set', 'Playoff-Set', 1, 5, array['intro:siegtor', 'music:hymne', 'theme:rubin', 'arena:playoff', 'jubel:nebelhorn']), ('set:galaxie', 'set', 'Galaxie-Set', 1, 6, array['intro:einlauf', 'music:trap', 'theme:galaxie', 'ball:galaxie', 'arena:weltall']) on conflict (id) do nothing;
update public.shop_items s set price = (select sum(x.price) from public.shop_items x where x.id = any(s.parts)) where s.cat = 'set';
/** Set-Preis: nur was noch fehlt, mit Rabatt. Null = alles schon da (oder nur noch ein Teil offen: dann lohnt sich das Set nicht). */
create or replace function private.set_price(uid uuid, p text) returns int language sql stable security definer set search_path = '' as $$
  select case when count(*) >= 2 then greatest(1, round(sum(x.price) * (100 - private.num('set_percent')) / 100))::int end from public.shop_items s join public.shop_items x on x.id = any(s.parts) where s.id = p and s.active and not exists (select 1 from public.user_state u where u.user_id = uid and x.id = any(u.owned)) $$;
select private.patch('private.deals()', $a$cat <> 'item'$a$, $a$cat not in ('item', 'set')$a$);
select private.patch('public.shop_buy(text)', 'price := private.shop_price(p_item);', $a$price := case when i.cat = 'set' then private.set_price(uid, p_item) else private.shop_price(p_item) end; if i.cat = 'set' and price is null then raise exception 'schon_gekauft'; end if;$a$);
select private.patch('public.shop_buy(text)', $a$owned = case when i.cat = 'item' then owned else owned || p_item end$a$, $a$owned = case when i.cat = 'item' then owned when i.cat = 'set' then owned || array(select q from unnest(i.parts) q where q <> all(owned)) else owned || p_item end$a$);
select private.patch('public.shop_list()', $a$'price', private.shop_price(id)$a$, $a$'parts', to_jsonb(parts), 'price', case when cat = 'set' then private.set_price(uid, id) else private.shop_price(id) end$a$);
select private.patch('public.shop_list()', $a$'deals', to_jsonb(d)$a$, $a$'deals', to_jsonb(d), 'giftsLeft', private.gifts_left(uid)$a$);
select private.patch('public.shop_equip(text,text)', $a$'intro', 'music')$a$, $a$'intro', 'music', 'jubel', 'helm', 'brille', 'trikot', 'umhang', 'pastefx', 'nummer', 'tor', 'spruch')$a$);
create or replace function public.jersey_set(p_no int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if p_no is null or p_no not between 1 and 99 then raise exception 'ungueltig'; end if;
  if not exists (select 1 from public.user_state where user_id = uid and exists (select 1 from unnest(owned) o where o like 'nummer:%')) then raise exception 'nicht_gekauft'; end if;
  update public.user_state set jersey_no = p_no where user_id = uid; return private.state_json(uid);
end $$;
/** Duell-Sprüche: nur feste Sätze (die App kennt den Text zum Schlüssel), nie freier Text. Höchstens alle 3 Sekunden. */
create or replace function public.shoot_say(p_id uuid, p_key text) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); g public.shootouts;
begin
  if p_key is null or p_key !~ '^(frei|baer|cool|profi)[1-3]$' then raise exception 'ungueltig'; end if;
  if p_key !~ '^frei' and not exists (select 1 from public.user_state where user_id = uid and ('spruch:' || left(p_key, -1)) = any(owned)) then raise exception 'nicht_gekauft'; end if;
  select * into g from public.shootouts where id = p_id for update; if g.id is null or uid is distinct from g.a and uid is distinct from g.b then raise exception 'kein_duell'; end if;
  if g.status <> 'laeuft' or coalesce(case when g.a = uid then g.say_a_at else g.say_b_at end, now() - interval '1 hour') > now() - interval '3 seconds' then return false; end if;
  if g.a = uid then update public.shootouts set say_a = p_key, say_a_at = now() where id = p_id; else update public.shootouts set say_b = p_key, say_b_at = now() where id = p_id; end if; return true;
end $$;
create or replace function private.gifts_left(uid uuid) returns int language sql stable security definer set search_path = '' as $$ select greatest(0, private.num('gift_week') - (select count(*) from public.gifts where sent_by = uid and kind = 'item' and created_at >= private.day_at(private.week_start(), 0)))::int $$;
create or replace function public.shop_gift(p_to uuid, p_item text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); i public.shop_items; pr int; nm text;
begin
  if not private.flag('shop_on') then raise exception 'shop_zu'; end if; if p_to is null or p_to = uid then raise exception 'ungueltig'; end if;
  perform 1 from public.user_state where user_id = uid for update;
  if private.gifts_left(uid) <= 0 then raise exception 'genug_geschenkt'; end if;
  if not exists (select 1 from public.profiles where id = p_to and status = 'approved') then raise exception 'nicht_gefunden'; end if;
  select * into i from public.shop_items where id = p_item for update; pr := private.shop_price(p_item); if i.id is null or pr is null or i.cat in ('item', 'set') then raise exception 'unbekannt'; end if;
  if exists (select 1 from public.user_state where user_id = p_to and p_item = any(owned)) or exists (select 1 from public.gifts where user_id = p_to and item = p_item and opened_at is null) then raise exception 'hat_es_schon'; end if;
  if (select count(*) from public.gifts where user_id = p_to and kind = 'item' and sent_by is not null and created_at >= private.day_at(private.week_start(), 0)) >= 3 then raise exception 'empfaenger_voll'; end if;
  perform private.move_coins(uid, -pr, 'verschenkt', p_item); if i.stock is not null then update public.shop_items set stock = stock - 1 where id = p_item; end if;
  select display_name into nm from public.profiles where id = uid;
  insert into public.gifts(user_id, kind, amount, item, message, sent_by) values (p_to, 'item', 1, p_item, left(coalesce(nm, 'Ein Mitglied') || ' schenkt dir etwas!', 200), uid);
  perform private.push_user(p_to, 'news', 'Ein Geschenk für dich!', coalesce(nm, 'Ein Mitglied') || ' schenkt dir etwas aus dem Shop.', 'home');
  return private.state_json(uid) || jsonb_build_object('giftsLeft', private.gifts_left(uid));
end $$;
select private.patch('public.my_gifts()', $a$'amount', g.amount$a$, $a$'amount', g.amount, 'item', g.item, 'itemName', (select i.name from public.shop_items i where i.id = g.item), 'friend', g.kind = 'item' and g.sent_by is not null$a$);
select private.patch('public.open_gift(bigint)', $a$    when 'mega' then$a$, $a$    when 'item' then
      if exists (select 1 from public.user_state where user_id = uid and g.item = any(owned)) then perform private.move_coins(uid, coalesce((select price from public.shop_items where id = g.item), 50), 'geschenk', g.item);
      else update public.user_state set owned = owned || g.item where user_id = uid; end if;
    when 'mega' then$a$);

-- ================================================================ Überall sichtbar: Titel, Krone, Pokale, Bär-Kleider
select private.patch('public.leaderboard()', 'p.id = uid as me, p.avatar, (select us.frame', 'p.id = uid as me, private.title_of(p.id) as title, p.team = private.team_crown() as crown, (select count(*) from private.trophies tr where tr.user_id = p.id and tr.place = 1) as cups, p.avatar, (select us.frame');
select private.patch('private.shoot_json(uuid,uuid)', $a$'avatar', p.avatar)$a$, $a$'avatar', p.avatar, 'title', private.title_of(p.id), 'look', private.look(p.id))$a$);
select private.patch('private.shoot_json(uuid,uuid)', $a$'shooter', (s.round$a$, $a$'say', case when s.a = u then jsonb_build_array(s.say_b, s.say_b_at) else jsonb_build_array(s.say_a, s.say_a_at) end, 'shooter', (s.round$a$);
select private.patch('public.shoot_home()', 'p.display_name as name, p.team, p.avatar', 'p.display_name as name, p.team, private.title_of(p.id) as title, p.avatar');
select private.patch('private.state_json(uuid)', $a$'levelClaimed', s.level_claimed,$a$, $a$'levelClaimed', s.level_claimed,
    'best', s.streak_best, 'no', s.jersey_no, 'freeDay', s.freeze_week is distinct from private.week_start(), 'title', private.title_of(uid), 'cups', (select count(*) from private.trophies c where c.user_id = uid and c.place = 1),
    'crown', (select p.team from public.profiles p where p.id = uid) = private.team_crown(),
    'md', (select jsonb_build_object('n', count(*), 'next', min(m.kickoff) filter (where m.us is null and m.kickoff > now()), 'live', count(*) filter (where m.us is null and m.kickoff between now() - interval '2 hours' and now()), 'team', (array_agg(m.team order by m.kickoff) filter (where m.us is null and m.kickoff > now()))[1], 'bonus', private.md_bonus(uid) is not null) from public.matches m where m.gone is null and m.kickoff >= private.day_at(private.today(), 0) and m.kickoff < private.day_at(private.today() + 1, 0)),
    'tour', (select jsonb_build_object('pick', exists (select 1 from private.tour_matches m join private.tours t on t.id = m.tour and not t.done where m.winner is null and m.ends > now() and ((m.a = uid and m.pa is null) or (m.b = uid and m.pb is null))), 'signed', exists (select 1 from private.tour_signups g where g.sat = private.tour_next() and g.user_id = uid))),$a$);

create or replace function private.extra_tick() returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  begin perform private.tour_tick(); exception when others then raise warning 'turnier: %', sqlerrm; end;
  begin perform private.team_prize(); exception when others then raise warning 'team: %', sqlerrm; end;
  begin perform private.titles_refresh(); exception when others then raise warning 'titel: %', sqlerrm; end;
end $$;
do $$ begin if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then perform cron.schedule('grz_extra', '*/10 * * * *', 'select private.extra_tick()'); end if; end $$;
-- Letzte Woche nicht rückwirkend belohnen: der Wettbewerb beginnt mit dieser Woche. Der erste Stand der Titel wird ohne Mitteilungen gesetzt.
insert into private.title_holders(key, user_id, value) select distinct on (d.key) d.key, s.u, s.v from private.title_defs() d join private.title_scores() s on s.k = d.key and s.v >= d.minv join public.profiles p on p.id = s.u order by d.key, s.v desc, p.created_at on conflict do nothing;
create or replace function private.team_first() returns date language sql immutable set search_path = '' as $$ select date '2026-12-21' $$;
select private.patch('private.team_prize()', 'select * into t from private.team_table(w)', 'if w < private.team_first() then return 0; end if; select * into t from private.team_table(w)');

revoke all on all sequences in schema private from public, anon, authenticated; revoke all on all tables in schema private from public, anon, authenticated;
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated; grant execute on function private.is_approved(), private.is_admin() to authenticated;
do $$ declare f text; begin
  foreach f in array array['page_claim(int)', 'team_week()', 'matchday_state()', 'matchday_claim()', 'tour_state()', 'tour_join(boolean)', 'tour_pick(bigint,int[])', 'tour_match(bigint)', 'titles_state()', 'title_pick(text)', 'season_recap()', 'shop_gift(uuid,text)', 'jersey_set(int)', 'shoot_say(uuid,text)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
select 'ok' as status, (select count(*) from public.shop_items where active) as artikel, (select count(*) from private.title_holders) as titel;
