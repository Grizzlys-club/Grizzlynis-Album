-- =====================================================================
--  007: Quiz-Duell, Profilbild aus Sticker, Wochenrangliste mit Preis,
--       neue Event-Sticker, Admin-Statistik, echte Push-Mitteilungen
-- =====================================================================

-- ---------------------------------------------------------------- Profilbild
alter table public.profiles add column if not exists avatar int;

create or replace function public.set_avatar(p_id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if p_id is not null and not exists (select 1 from public.user_stickers where user_id = uid and sticker_id = p_id and pasted) then
    raise exception 'nicht_eingeklebt';
  end if;
  update public.profiles set avatar = p_id where id = uid;
  return jsonb_build_object('avatar', p_id);
end $$;

-- ---------------------------------------------------------------- Wochenrangliste
alter table public.user_stickers add column if not exists pasted_at timestamptz;

create or replace function private.week_start(d date default null) returns date
language sql stable set search_path = '' as $$
  select (coalesce(d, private.today()) - ((extract(isodow from coalesce(d, private.today()))::int + 6) % 7))::date
$$;

create or replace function public.paste_stickers(p_ids int[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if coalesce(array_length(p_ids, 1), 0) > 300 then raise exception 'zu_viele'; end if;
  update public.user_stickers set pasted = true, pasted_at = coalesce(pasted_at, now())
  where user_id = uid and sticker_id = any(p_ids) and count > 0 and not pasted;
  return private.state_json(uid);
end $$;

create table if not exists public.weekly_winners (
  week    date not null,
  rank    int not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  pasted  int not null,
  primary key (week, rank)
);
alter table public.weekly_winners enable row level security;

create or replace function public.leaderboard() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); ws timestamptz := (private.week_start()::timestamp at time zone 'Europe/Zurich');
begin
  return jsonb_build_object(
    'all', coalesce((select jsonb_agg(row_to_json(z) order by z.pasted desc, z.name) from (
      select p.display_name as name, p.team, p.id = uid as me, p.avatar,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.sticker_id <= 151) as pasted,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.sticker_id > 151) as specials
      from public.profiles p where p.status = 'approved'
      order by pasted desc limit 50) z), '[]'::jsonb),
    'week', coalesce((select jsonb_agg(row_to_json(z) order by z.pasted desc, z.name) from (
      select p.display_name as name, p.team, p.id = uid as me, p.avatar,
             (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.pasted_at >= ws) as pasted
      from public.profiles p where p.status = 'approved'
      order by pasted desc limit 50) z where z.pasted > 0), '[]'::jsonb),
    'weekStart', private.week_start(),
    'lastWinners', coalesce((select jsonb_agg(jsonb_build_object('rank', w.rank, 'name', p.display_name, 'pasted', w.pasted, 'avatar', p.avatar) order by w.rank)
       from public.weekly_winners w join public.profiles p on p.id = w.user_id
       where w.week = (select max(week) from public.weekly_winners)), '[]'::jsonb));
end $$;

-- Preis: die 3 Besten der letzten Woche bekommen je ein Spezial-Paeckli (laeuft jeden Montag)
create or replace function private.weekly_prize() returns int
language plpgsql security definer set search_path = '' as $$
declare ws date := private.week_start() - 7; a timestamptz; b timestamptz; r record; n int := 0;
begin
  if exists (select 1 from public.weekly_winners where week = ws) then return 0; end if;
  a := ws::timestamp at time zone 'Europe/Zurich'; b := (ws + 7)::timestamp at time zone 'Europe/Zurich';
  for r in select u.user_id, count(*) c from public.user_stickers u join public.profiles p on p.id = u.user_id and p.status = 'approved'
            where u.pasted and u.pasted_at >= a and u.pasted_at < b group by u.user_id order by c desc, min(u.pasted_at) limit 3 loop
    n := n + 1;
    insert into public.weekly_winners(week, rank, user_id, pasted) values (ws, n, r.user_id, r.c);
    insert into public.user_state(user_id) values (r.user_id) on conflict do nothing;
    update public.user_state set special_packs = least(special_packs + 1, 20) where user_id = r.user_id;
    insert into public.feed(user_id, kind, sticker) values (r.user_id, 'weekly' || n, null);
    perform private.push_user(r.user_id, 'news', format('🏆 Platz %s in der Wochenrangliste!', n), 'Du bekommst ein Spezial-Päckli. Stark!', 'packs');
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- Aktivitaet (fuer die Admin-Statistik)
create table if not exists public.activity (
  day     date not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  packs   int not null default 0,
  primary key (day, user_id)
);
alter table public.activity enable row level security;

create or replace function private.log_pack(uid uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.activity(day, user_id, packs) values (private.today(), uid, 1)
  on conflict (day, user_id) do update set packs = public.activity.packs + 1
$$;

create or replace function public.open_pack() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; cards jsonb;
begin
  s := private.daily(uid);
  if s.packs < 1 then raise exception 'keine_paeckli'; end if;
  update public.user_state set packs = packs - 1, opened = opened + 1, updated_at = now() where user_id = uid;
  cards := private.deal(uid, false);
  perform private.log_pack(uid);
  return jsonb_build_object('cards', cards, 'state', private.state_json(uid));
end $$;

create or replace function public.open_special_pack() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; cards jsonb;
begin
  s := private.daily(uid);
  if s.special_packs < 1 then raise exception 'keine_spezial_paeckli'; end if;
  update public.user_state set special_packs = special_packs - 1, opened = opened + 1, updated_at = now() where user_id = uid;
  cards := private.deal(uid, true);
  perform private.log_pack(uid);
  return jsonb_build_object('cards', cards, 'state', private.state_json(uid));
end $$;

-- ---------------------------------------------------------------- Neue Events
alter table public.stickers drop constraint if exists stickers_id_check;
alter table public.stickers add constraint stickers_id_check check (id between 1 and 299);
insert into public.events (id, title, starts, ends) values
  ('fasnacht', 'Fasnacht', '2027-02-04', '2027-02-23'),
  ('turnier', 'Grizzlys-Turnier', '2027-03-06', '2027-03-14'),
  ('sommer', 'Sommer', '2027-07-01', '2027-08-15')
on conflict (id) do nothing;
insert into public.stickers (id, kind, caption, landscape, has_image, event_id) values
  (200, 'event', 'Fasnachts-Grizzly', false, true, 'fasnacht'),
  (201, 'event', 'Konfetti-Team', false, true, 'fasnacht'),
  (202, 'event', 'Guggen-Maske', false, true, 'fasnacht'),
  (203, 'event', 'Turnier-Grizzly', false, true, 'turnier'),
  (204, 'event', 'Turnier-Team', false, true, 'turnier'),
  (205, 'event', 'Turnier-Medaille', false, true, 'turnier'),
  (206, 'event', 'Sommer-Grizzly', false, true, 'sommer'),
  (207, 'event', 'Sommer-Team', false, true, 'sommer'),
  (208, 'event', 'Glace-Pokal', false, true, 'sommer')
on conflict (id) do update set kind = excluded.kind, caption = excluded.caption, landscape = excluded.landscape,
  has_image = excluded.has_image, event_id = excluded.event_id;

create or replace function public.admin_events() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  return coalesce((select jsonb_agg(row_to_json(e) order by e.starts) from public.events e), '[]'::jsonb);
end $$;

create or replace function public.admin_set_event(p_id text, p_starts date, p_ends date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  if p_ends < p_starts or p_ends - p_starts > 120 then raise exception 'ungueltig'; end if;
  update public.events set starts = p_starts, ends = p_ends where id = p_id;
  if not found then raise exception 'ungueltig'; end if;
  perform private.log('event_geaendert', null, jsonb_build_object('event', p_id, 'von', p_starts, 'bis', p_ends));
  return public.admin_events();
end $$;

-- ---------------------------------------------------------------- Quiz-Duell
create table if not exists public.duels (
  id          uuid primary key default gen_random_uuid(),
  challenger  uuid not null references public.profiles(id) on delete cascade,
  opponent    uuid not null references public.profiles(id) on delete cascade,
  questions   jsonb not null,               -- mit Loesungen, verlaesst den Server nie
  c_answers   int[] not null default '{}',
  o_answers   int[] not null default '{}',
  c_correct   int not null default 0,
  o_correct   int not null default 0,
  c_start     timestamptz, c_end timestamptz,
  o_start     timestamptz, o_end timestamptz,
  status      text not null default 'offen' check (status in ('offen', 'fertig', 'abgelehnt', 'abgelaufen')),
  winner      uuid,
  rewarded    boolean not null default false,
  created_at  timestamptz not null default now(),
  check (challenger <> opponent)
);
alter table public.duels enable row level security;
create index if not exists duels_c on public.duels(challenger, created_at desc);
create index if not exists duels_o on public.duels(opponent, created_at desc);

create or replace function private.duel_questions() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare qs jsonb := '[]'; b record;
begin
  for b in select * from public.quiz_bank order by random() limit 5 loop
    qs := qs || private.shuffle_q(b.text, b.options, b.answer);
  end loop;
  return qs;
end $$;

create or replace function public.duel_create(p_opponent uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); n int; d public.duels;
begin
  if p_opponent = uid or not exists (select 1 from public.profiles where id = p_opponent and status = 'approved') then raise exception 'ungueltig'; end if;
  select count(*) into n from public.duels where challenger = uid and created_at >= (private.today()::timestamp at time zone 'Europe/Zurich');
  if n >= 5 then raise exception 'zu_viele_duelle'; end if;
  if exists (select 1 from public.duels where status = 'offen' and ((challenger = uid and opponent = p_opponent) or (challenger = p_opponent and opponent = uid))) then
    raise exception 'duell_laeuft';
  end if;
  insert into public.duels(challenger, opponent, questions) values (uid, p_opponent, private.duel_questions()) returning * into d;
  perform private.push_user(p_opponent, 'trade', '⚔️ Quiz-Duell!', (select display_name from public.profiles where id = uid) || ' fordert dich heraus.', 'duel');
  return jsonb_build_object('id', d.id);
end $$;

create or replace function private.duel_expire() returns void
language sql security definer set search_path = '' as $$
  update public.duels set status = 'abgelaufen' where status = 'offen' and created_at < now() - interval '3 days'
$$;

create or replace function public.duel_list() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  perform private.duel_expire();
  return coalesce((select jsonb_agg(z order by z.created_at desc) from (
    select d.id, d.status, d.created_at, d.challenger = uid as mine,
      (select display_name from public.profiles where id = case when d.challenger = uid then d.opponent else d.challenger end) as partner,
      case when d.challenger = uid then d.c_correct else d.o_correct end as my_score,
      case when d.status = 'fertig' then (case when d.challenger = uid then d.o_correct else d.c_correct end) end as their_score,
      (case when d.challenger = uid then d.c_end else d.o_end end) is not null as my_done,
      (case when d.challenger = uid then d.o_end else d.c_end end) is not null as their_done,
      d.winner = uid as won, d.winner is null and d.status = 'fertig' as draw
    from public.duels d where d.challenger = uid or d.opponent = uid
    order by d.created_at desc limit 30) z), '[]'::jsonb);
end $$;

create or replace function public.duel_play(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d public.duels; me_c boolean; ans int[];
begin
  select * into d from public.duels where id = p_id and (challenger = uid or opponent = uid) for update;
  if d.id is null or d.status <> 'offen' then raise exception 'kein_duell'; end if;
  me_c := d.challenger = uid;
  if me_c and d.c_start is null then update public.duels set c_start = now() where id = p_id; end if;
  if not me_c and d.o_start is null then update public.duels set o_start = now() where id = p_id; end if;
  ans := case when me_c then d.c_answers else d.o_answers end;
  return jsonb_build_object(
    'questions', (select jsonb_agg(jsonb_build_object('text', e->>'text', 'options', e->'options') order by i) from jsonb_array_elements(d.questions) with ordinality q(e, i)),
    'answers', to_jsonb(ans),
    'solutions', (select jsonb_agg((e->>'answer')::int order by i) from jsonb_array_elements(d.questions) with ordinality q(e, i) where i <= coalesce(array_length(ans, 1), 0)));
end $$;

create or replace function public.duel_answer(p_id uuid, p_index int, p_choice int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); d public.duels; me_c boolean; ans int[]; sol int; ok boolean; total int;
        c_time float8; o_time float8; w uuid; wins int;
begin
  select * into d from public.duels where id = p_id and (challenger = uid or opponent = uid) for update;
  if d.id is null or d.status <> 'offen' then raise exception 'kein_duell'; end if;
  me_c := d.challenger = uid;
  ans := case when me_c then d.c_answers else d.o_answers end;
  if p_index <> coalesce(array_length(ans, 1), 0) then raise exception 'falsche_reihenfolge'; end if;
  total := jsonb_array_length(d.questions);
  sol := (d.questions -> p_index ->> 'answer')::int; ok := p_choice = sol;
  -- pro Frage hoechstens 20 Sekunden (Serverzeit), sonst zaehlt die Antwort als falsch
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
    update public.duels set status = 'fertig', winner = w where id = p_id;
    if w is not null then
      select count(*) into wins from public.duels where winner = w and rewarded and created_at >= now() - interval '1 day';
      if wins < 2 then
        insert into public.user_state(user_id) values (w) on conflict do nothing;
        update public.user_state set packs = least(packs + 1, 99), bonus_xp = bonus_xp + 2 where user_id = w;
        update public.duels set rewarded = true where id = p_id;
      end if;
    end if;
    perform private.push_user(case when me_c then d.opponent else d.challenger end, 'trade', '⚔️ Duell fertig!',
      'Schau, wer gewonnen hat.', 'duel');
  end if;
  return jsonb_build_object('right', ok, 'solution', sol, 'done', p_index + 1 >= total, 'state', private.state_json(uid));
end $$;

create or replace function public.duel_decline(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  update public.duels set status = 'abgelehnt' where id = p_id and opponent = uid and status = 'offen' and o_start is null;
  if not found then raise exception 'kein_duell'; end if;
  return public.duel_list();
end $$;

-- ---------------------------------------------------------------- Admin-Statistik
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
    'pasted', (select count(*) from public.user_stickers where pasted and sticker_id <= 151),
    'albumAvg', (select round(avg(c) * 100.0 / 151, 1) from (select count(*) c from public.user_stickers u join public.profiles p on p.id = u.user_id and p.status = 'approved'
                  where u.pasted and u.sticker_id <= 151 group by u.user_id) z),
    'complete', (select count(*) from (select user_id from public.user_stickers where pasted and sticker_id <= 151 group by user_id having count(*) = 151) z),
    'trades', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.trades group by status) z),
    'quizToday', (select count(*) from public.quiz_attempts where day = d and finished),
    'skillToday', (select jsonb_build_object('versuche', count(*), 'geschafft', count(*) filter (where approved)) from public.skill_attempts where day = d),
    'duels', (select count(*) from public.duels),
    'oneOfOne', (select jsonb_build_object('owner', p.display_name, 'at', o.found_at) from public.one_of_one o join public.profiles p on p.id = o.owner limit 1),
    'days', (select jsonb_agg(jsonb_build_object('day', g::date, 'users', (select count(*) from public.activity a where a.day = g::date),
                 'packs', (select coalesce(sum(packs), 0) from public.activity a where a.day = g::date)) order by g)
             from generate_series(d - 13, d, interval '1 day') g),
    'top', (select jsonb_agg(z) from (select p.display_name as name, count(*) filter (where u.sticker_id <= 151) as pasted, count(*) filter (where u.sticker_id > 151) as specials
             from public.user_stickers u join public.profiles p on p.id = u.user_id where u.pasted group by p.display_name order by 2 desc limit 10) z),
    'rare', (select jsonb_agg(jsonb_build_object('at', f.at, 'name', p.display_name, 'kind', f.kind, 'sticker', f.sticker) order by f.at desc)
             from (select * from public.feed order by at desc limit 20) f join public.profiles p on p.id = f.user_id));
end $$;

-- ---------------------------------------------------------------- Push-Mitteilungen
create table if not exists public.push_subs (
  endpoint   text primary key check (char_length(endpoint) < 1000 and endpoint like 'https://%'),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  p256dh     text not null check (char_length(p256dh) < 200),
  auth       text not null check (char_length(auth) < 100),
  prefs      jsonb not null default '{"trade":true,"packs":true,"news":true,"events":true}',
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;

create table if not exists public.push_config (
  id            int primary key default 1 check (id = 1),
  vapid_public  text,
  vapid_private text,
  hook_secret   text not null default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
);
alter table public.push_config enable row level security;
revoke all on public.push_config from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then execute 'grant select on public.push_config to service_role'; end if; end $$;
insert into public.push_config(id) values (1) on conflict do nothing;

create table if not exists public.push_queue (
  id         bigserial primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null,
  title      text not null,
  body       text not null,
  route      text,
  created_at timestamptz not null default now(),
  sent       boolean not null default false
);
alter table public.push_queue enable row level security;
revoke all on public.push_queue from public, anon, authenticated;

-- Mitteilung in die Warteschlange legen und den Versand-Dienst anstossen (falls pg_net vorhanden)
create or replace function private.push_user(uid uuid, k text, t text, b text, r text) returns void
language plpgsql security definer set search_path = '' as $$
declare cfg public.push_config;
begin
  if not exists (select 1 from public.push_subs where user_id = uid) then return; end if;
  insert into public.push_queue(user_id, kind, title, body, route) values (uid, k, t, b, r);
  select * into cfg from public.push_config where id = 1;
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is not null then
    execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := $2)'
      using 'https://egiilpfhqpbjtzrskkho.supabase.co/functions/v1/push',
            jsonb_build_object('Content-Type', 'application/json', 'x-hook', cfg.hook_secret);
  end if;
exception when others then null;   -- Mitteilungen duerfen nie das Spiel stoeren
end $$;

create or replace function public.push_public_key() returns text
language sql security definer set search_path = '' as $$
  select case when private.is_approved() then (select vapid_public from public.push_config where id = 1) end
$$;

create or replace function public.push_subscribe(p_sub jsonb, p_prefs jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  insert into public.push_subs(endpoint, user_id, p256dh, auth, prefs)
  values (p_sub->>'endpoint', uid, p_sub->'keys'->>'p256dh', p_sub->'keys'->>'auth',
          jsonb_build_object('trade', coalesce((p_prefs->>'trade')::boolean, true), 'packs', coalesce((p_prefs->>'packs')::boolean, true),
                             'news', coalesce((p_prefs->>'news')::boolean, true), 'events', coalesce((p_prefs->>'events')::boolean, true)))
  on conflict (endpoint) do update set user_id = uid, p256dh = excluded.p256dh, auth = excluded.auth, prefs = excluded.prefs;
  if (select count(*) from public.push_subs where user_id = uid) > 5 then
    delete from public.push_subs where endpoint in (select endpoint from public.push_subs where user_id = uid order by created_at limit 1);
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.push_unsubscribe(p_endpoint text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  delete from public.push_subs where endpoint = p_endpoint and user_id = uid;
  return jsonb_build_object('ok', true);
end $$;

-- Nur fuer den Versand-Dienst (service_role)
create or replace function public.push_service(p_action text, p_hook text, p_data jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare cfg public.push_config; res jsonb;
begin
  select * into cfg from public.push_config where id = 1;
  if p_hook is distinct from cfg.hook_secret then raise exception 'verboten'; end if;
  if p_action = 'config' then
    return jsonb_build_object('public', cfg.vapid_public, 'private', cfg.vapid_private);
  elsif p_action = 'set_keys' then
    update public.push_config set vapid_public = coalesce(vapid_public, p_data->>'public'), vapid_private = coalesce(vapid_private, p_data->>'private') where id = 1;
    return jsonb_build_object('ok', true);
  elsif p_action = 'take' then
    with q as (update public.push_queue set sent = true where id in (select id from public.push_queue where not sent order by id limit 100 for update skip locked) returning *)
    select coalesce(jsonb_agg(jsonb_build_object('kind', q.kind, 'title', q.title, 'body', q.body, 'route', q.route,
             'subs', (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth)))
                      from public.push_subs s where s.user_id = q.user_id and coalesce((s.prefs->>q.kind)::boolean, true)))), '[]') into res from q;
    delete from public.push_queue where sent and created_at < now() - interval '2 days';
    return res;
  elsif p_action = 'gone' then
    delete from public.push_subs where endpoint = p_data->>'endpoint';
    return jsonb_build_object('ok', true);
  end if;
  raise exception 'ungueltig';
end $$;

-- Ausloeser: Tausch-Angebot, Tausch angenommen, seltener Zug
create or replace function private.on_trade() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.status = 'offen' then
    perform private.push_user(new.to_user, 'trade', '⇄ Neues Tausch-Angebot', (select display_name from public.profiles where id = new.from_user) || ' möchte mit dir tauschen.', 'trade');
  elsif tg_op = 'UPDATE' and old.status = 'offen' and new.status = 'angenommen' then
    perform private.push_user(new.from_user, 'trade', '✅ Tausch angenommen!', (select display_name from public.profiles where id = new.to_user) || ' hat getauscht.', 'stickers');
  end if;
  return new;
end $$;
drop trigger if exists trades_push on public.trades;
create trigger trades_push after insert or update on public.trades for each row execute function private.on_trade();

create or replace function private.on_feed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; who text; what text;
begin
  if new.kind not in ('oneofone', 'special') then return new; end if;
  select display_name into who from public.profiles where id = new.user_id;
  select coalesce(full_name, caption) into what from public.stickers where id = new.sticker;
  for r in select distinct s.user_id from public.push_subs s join public.profiles p on p.id = s.user_id and p.status = 'approved' where s.user_id <> new.user_id loop
    perform private.push_user(r.user_id, 'news',
      case when new.kind = 'oneofone' then '💎 Die 1-von-1-Karte ist weg!' else '✨ Seltener Zug!' end,
      who || ' hat ' || coalesce(what, 'einen Spezial-Sticker') || ' gezogen.', 'home');
  end loop;
  return new;
end $$;
drop trigger if exists feed_push on public.feed;
create trigger feed_push after insert on public.feed for each row execute function private.on_feed();

-- Jeden Morgen: wer heute noch nicht da war, bekommt einen Hinweis auf die neuen Paeckli
create or replace function private.morning_push() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0; ev text := (select title from public.events where id = private.active_event());
begin
  for r in select distinct s.user_id from public.push_subs s join public.profiles p on p.id = s.user_id and p.status = 'approved'
           left join public.user_state u on u.user_id = s.user_id where u.last_day is distinct from private.today() loop
    perform private.push_user(r.user_id, 'packs', '🎁 3 neue Gratis-Päckli!',
      case when ev is not null then 'Event ' || ev || ': Event-Sticker in den Päckli!' else 'Hol sie dir und bleib in deiner Serie.' end, 'packs');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Zeitplan (nur wenn pg_cron vorhanden ist)
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('grz_morning', 'grz_weekly');
    perform cron.schedule('grz_morning', '30 6 * * *', 'select private.morning_push()');
    perform cron.schedule('grz_weekly', '10 23 * * 0', 'select private.weekly_prize()');
  end if;
exception when others then raise notice 'Zeitplan nicht gesetzt: %', sqlerrm;
end $$;

-- Zustand: auch offene Duelle und Profilbild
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
    'today', private.today()
  )
  from public.user_state s where s.user_id = uid
$$;

-- Zuruecksetzen raeumt alles mit auf
create or replace function public.admin_reset_all(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); n int;
begin
  if p_confirm is distinct from 'ALLES ZURÜCKSETZEN' then raise exception 'bestaetigung_falsch'; end if;
  select count(*) into n from public.user_state;
  delete from public.trades; delete from public.quiz_attempts; delete from public.skill_attempts;
  delete from public.duels; delete from public.activity; delete from public.weekly_winners;
  delete from public.user_stickers; delete from public.user_state; delete from public.one_of_one; delete from public.feed;
  update public.profiles set avatar = null;
  update public.codes set uses = 0;
  perform private.log('alles_zurueckgesetzt', null, jsonb_build_object('konten', n));
  return jsonb_build_object('ok', true, 'konten', n);
end $$;

-- Rechte
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
do $$ declare f text; begin
  foreach f in array array['set_avatar(int)', 'leaderboard()', 'admin_events()', 'admin_set_event(text,date,date)', 'duel_create(uuid)',
    'duel_list()', 'duel_play(uuid)', 'duel_answer(uuid,int,int)', 'duel_decline(uuid)', 'admin_stats()', 'push_public_key()',
    'push_subscribe(jsonb,jsonb)', 'push_unsubscribe(text)', 'paste_stickers(int[])', 'open_pack()', 'open_special_pack()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke execute on function public.push_service(text, text, jsonb) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.push_service(text, text, jsonb) to service_role';
  end if;
end $$;
