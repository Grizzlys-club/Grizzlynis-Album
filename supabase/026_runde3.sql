-- 026: Tipps ganz automatisch (U18/Herren über die Vereinsseite, U9–U16/Open über die BESJ-Liga), neuer Boss mit Etappen,
-- Tagesaufgaben, Schnellverkauf, Tageslimits für Spiele, Sticker der Woche abgeschafft.
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;
insert into private.app_settings(key, value) values ('tip_besj', '3'), ('tip_besj_cap', '45'), ('penalty_max', '3'), ('play_max', '5'), ('bot_max', '3'), ('duel_max', '8'), ('task_coins', '20'), ('task_bonus', '40'), ('quick_max', '30'), ('quick_on', 'true') on conflict (key) do nothing;
update private.app_settings set value = '120' where key = 'tip_exact' and value = '60'; update private.app_settings set value = '60' where key = 'tip_diff' and value = '30'; update private.app_settings set value = '30' where key = 'tip_trend' and value = '15';

-- ================================================================ Sticker der Woche: abgeschafft, bezahlte Coins zurück
do $$ declare r record; begin
  for r in select user_id, sum(-delta)::int as c from public.coin_log where reason = 'woche' group by user_id having sum(-delta) > 0 loop perform private.move_coins(r.user_id, r.c, 'woche', 'zurück'); end loop;
end $$;
update private.app_settings set value = '0' where key = 'week_chance';
create or replace function private.week_make() returns void language sql set search_path = '' as $$ select $$;
create or replace function private.week_json(uid uuid) returns jsonb language sql stable set search_path = '' as $$ select null::jsonb $$;
drop function if exists public.week_buy(); drop function if exists public.admin_week_base(int);
update public.user_state set showcase = array(select x from unnest(showcase) x where x not between 500 and 999) where showcase && array(select sticker from public.week_stickers);
delete from public.user_stickers where sticker_id between 500 and 999; delete from public.week_stickers; delete from public.stickers where id between 500 and 999;

-- ================================================================ Matches: Quelle, eindeutige Nummer, BESJ-Wettbewerb
alter table public.matches add column if not exists src text not null default 'hand', add column if not exists ext text, add column if not exists comp int, add column if not exists stage text not null default '';
create unique index if not exists matches_ext on public.matches(ext); create index if not exists matches_kick on public.matches(kickoff);
alter table public.tips add column if not exists joker boolean not null default false, add column if not exists note text;
create table if not exists private.besj_comps (id int primary key, name text not null, stage text not null, last_try timestamptz, last_ok timestamptz);
create table if not exists private.fetch_jobs (id bigserial primary key, req bigint not null, kind text not null, ref int, at timestamptz not null default now(), done boolean not null default false);
create table if not exists private.sync_state (kind text primary key, last_try timestamptz, last_ok timestamptz, info text);

/** Auswerten. U18/Herren: genau / Differenz / Sieger, dazu Mut-Bonus (×1.5) und Joker (×2). BESJ: nur Sieger, wenig Coins, Tagesdeckel. */
create or replace function private.match_settle(mid bigint, p_us int, p_them int) returns void language plpgsql volatile security definer set search_path = '' as $$
declare m public.matches; t public.tips; c int; d int; have int; n int; same int; nt text; day_sum int;
begin
  select * into m from public.matches where id = mid for update; if m.id is null or (m.us = p_us and m.them = p_them) then return; end if;
  update public.matches set us = p_us, them = p_them where id = mid; select count(*) into n from public.tips where match = mid;
  for t in select * from public.tips where match = mid for update loop
    nt := null; insert into public.user_state(user_id) values (t.user_id) on conflict do nothing;
    if m.src = 'besj' then
      c := case when sign(t.us - t.them) = sign(p_us - p_them) then private.num('tip_besj') else 0 end;
      select coalesce(sum(x.coins), 0) into day_sum from public.tips x join public.matches y on y.id = x.match where x.user_id = t.user_id and x.match <> mid and y.src = 'besj' and (y.kickoff at time zone 'Europe/Zurich')::date = (m.kickoff at time zone 'Europe/Zurich')::date;
      c := greatest(0, least(c, private.num('tip_besj_cap')::int - day_sum));
    else
      c := case when t.us = p_us and t.them = p_them then private.num('tip_exact') when t.us - t.them = p_us - p_them then private.num('tip_diff') when sign(t.us - t.them) = sign(p_us - p_them) then private.num('tip_trend') else 0 end;
      if c > 0 then
        nt := case when t.us = p_us and t.them = p_them then 'genau' when t.us - t.them = p_us - p_them then 'Differenz' else 'Sieger' end;
        select count(*) into same from public.tips x where x.match = mid and sign(x.us - x.them) = sign(t.us - t.them);
        if n >= 4 and same * 4 <= n then c := c * 3 / 2; nt := nt || ' + Mut-Bonus'; end if;
        if t.joker then c := c * 2; nt := nt || ' + Joker'; end if;
      end if;
    end if;
    d := c - coalesce(t.coins, 0); select coins into have from public.user_state where user_id = t.user_id;                 -- Korrektur: nur der Unterschied, nie unter 0
    if d < 0 then d := -least(-d, coalesce(have, 0)); end if;
    if d <> 0 then perform private.move_coins(t.user_id, d, 'tipp', mid::text); end if;
    if t.coins is null and m.src <> 'besj' then perform private.push_user(t.user_id, 'events', 'Tipp ausgewertet', m.team || ' ' || p_us || ':' || p_them || ' ' || m.opponent || case when c > 0 then ' – +' || c || ' Coins' else '' end, 'tips'); end if;
    update public.tips set coins = c, note = nt where match = mid and user_id = t.user_id;
  end loop;
end $$;
create or replace function private.clean_team(t text) returns text language sql immutable set search_path = '' as $$ select left(btrim(regexp_replace(regexp_replace(coalesce(t, ''), '^Unihockey am Greifensee', 'Grizzlys'), '\s+', ' ', 'g')), 60) $$;
/** U18 und Herren aus der öffentlichen Schnittstelle der Vereinsseite (Daten von swiss unihockey) */
create or replace function private.import_su(j jsonb) returns int language plpgsql volatile security definer set search_path = '' as $$
declare a jsonb; g jsonb; k timestamptz; h boolean; opp text; tm text; i bigint; r jsonb; n int := 0;
begin
  for a in select * from jsonb_array_elements(coalesce(j->'aktive', '[]')) loop
    tm := left(btrim(a->>'name'), 20); if tm is null or tm = '' then continue; end if;
    for g in select * from jsonb_array_elements(coalesce(a->'naechste', '[]') || coalesce(a->'letzte', '[]')) loop
      begin
        k := ((g->>'datum') || ' ' || coalesce(nullif(g->>'zeit', ''), '12:00'))::timestamp at time zone 'Europe/Zurich'; h := (g->>'heimspiel')::boolean; opp := private.clean_team(case when h then g->>'gast' else g->>'heim' end); r := g->'ergebnis';
        if length(opp) < 2 or (g->>'id') !~ '^\d{1,12}$' then continue; end if;
        insert into public.matches(src, ext, stage, team, opponent, home, place, kickoff) values ('su', 'su:' || (g->>'id'), tm, tm, opp, h, left(coalesce(g->>'ort', ''), 60), k)
          on conflict (ext) do update set opponent = excluded.opponent, home = excluded.home, place = excluded.place, kickoff = case when public.matches.us is null then excluded.kickoff else public.matches.kickoff end returning id into i;
        if jsonb_typeof(r) = 'object' and (r->>'heim') ~ '^\d{1,2}$' and (r->>'gast') ~ '^\d{1,2}$' and k < now() - interval '60 minutes' then
          perform private.match_settle(i, case when h then (r->>'heim')::int else (r->>'gast')::int end, case when h then (r->>'gast')::int else (r->>'heim')::int end); end if;
        n := n + 1;
      exception when others then insert into private.sync_state(kind, info) values ('fehler', left(sqlerrm, 200)) on conflict (kind) do update set info = excluded.info, last_try = now(); end;
    end loop;
  end loop;
  return n;
end $$;
create or replace function private.import_besj_comps(j jsonb) returns int language plpgsql volatile security definer set search_path = '' as $$
declare w jsonb; n int := 0;
begin
  for w in select distinct x from jsonb_path_query(j, 'strict $.**.wettbewerb') x where jsonb_typeof(x) = 'object' and (x->>'id') ~ '^\d{1,8}$' loop
    insert into private.besj_comps(id, name, stage) values ((w->>'id')::int, left(coalesce(w->>'name', ''), 80), left(coalesce(w->>'stufe', ''), 10)) on conflict (id) do update set name = excluded.name, stage = excluded.stage; n := n + 1;
  end loop; return n;
end $$;
/** BESJ-Liga: nur Spiele mit Grizzlys-Beteiligung; alte Resultate nur, wenn das Spiel schon bei uns war */
create or replace function private.import_besj(cid int, j jsonb) returns int language plpgsql volatile security definer set search_path = '' as $$
declare g jsonb; k timestamptz; hn text; gn text; h boolean; i bigint; n int := 0; r jsonb; st text := coalesce((select stage from private.besj_comps where id = cid), '');
begin
  for g in select * from jsonb_array_elements(coalesce(j->'naechste', '[]') || coalesce(j->'ergebnisse', '[]')) loop
    begin
      hn := g->'heim'->>'name'; gn := g->'gast'->>'name'; if hn is null or gn is null or (hn || ' ' || gn) !~* '(greifensee|grizzlys)' or (g->>'id') !~ '^\d{1,12}$' then continue; end if;
      h := hn ~* '(greifensee|grizzlys)'; k := (g->>'anpfiff')::timestamp at time zone 'Europe/Zurich'; r := g->'resultat'; i := null;
      if jsonb_typeof(r) = 'object' and k < now() - interval '10 days' then select id into i from public.matches where ext = 'besj:' || (g->>'id'); if i is null then continue; end if; end if;
      insert into public.matches(src, ext, comp, stage, team, opponent, home, place, kickoff) values ('besj', 'besj:' || (g->>'id'), cid, st, private.clean_team(case when h then hn else gn end), private.clean_team(case when h then gn else hn end), h, '', k)
        on conflict (ext) do update set team = excluded.team, opponent = excluded.opponent, home = excluded.home, kickoff = case when public.matches.us is null then excluded.kickoff else public.matches.kickoff end returning id into i;
      if g->>'status' = 'beendet' and (r->>'toreHeim') ~ '^\d{1,2}$' and (r->>'toreGast') ~ '^\d{1,2}$' then
        perform private.match_settle(i, case when h then (r->>'toreHeim')::int else (r->>'toreGast')::int end, case when h then (r->>'toreGast')::int else (r->>'toreHeim')::int end); end if;
      n := n + 1;
    exception when others then insert into private.sync_state(kind, info) values ('fehler', left(sqlerrm, 200)) on conflict (kind) do update set info = excluded.info, last_try = now(); end;
  end loop; return n;
end $$;
/** Läuft alle 5 Minuten: Antworten verarbeiten, dann nur das abrufen, was gerade nötig ist (nach einem Match oft, sonst selten) */
create or replace function private.match_tick() returns void language plpgsql volatile security definer set search_path = '' as $$
declare j record; code int; body text; q bigint; c record; saison text := case when extract(month from now()) >= 7 then extract(year from now())::int || '-' || (extract(year from now())::int + 1) else (extract(year from now())::int - 1) || '-' || extract(year from now())::int end; n int; wait boolean;
begin
  if not pg_catalog.pg_try_advisory_xact_lock(hashtext('match_tick')) or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return; end if;
  for j in select * from private.fetch_jobs where not done order by id loop
    code := null; execute 'select status_code, content from net._http_response where id = $1' into code, body using j.req;
    if code is null then if j.at < now() - interval '15 minutes' then update private.fetch_jobs set done = true where id = j.id; end if; continue; end if;
    begin
      if code = 200 and length(body) < 3000000 then
        n := case j.kind when 'su' then private.import_su(body::jsonb) when 'besj_plan' then private.import_besj_comps(body::jsonb) else private.import_besj(j.ref, body::jsonb) end;
        update private.sync_state set last_ok = now(), info = n || ' Einträge' where kind = j.kind; if j.ref is not null then update private.besj_comps set last_ok = now() where id = j.ref; end if;
      else update private.sync_state set info = 'Antwort ' || code where kind = j.kind; end if;
    exception when others then update private.sync_state set info = left(sqlerrm, 200) where kind = j.kind; end;
    update private.fetch_jobs set done = true where id = j.id;
  end loop;
  delete from private.fetch_jobs where at < now() - interval '2 days'; insert into private.sync_state(kind) values ('su'), ('besj_plan'), ('besj') on conflict do nothing;
  wait := exists (select 1 from public.matches where src = 'su' and us is null and kickoff between now() - interval '10 hours' and now() - interval '60 minutes');
  if (select last_try is null or last_try < now() - case when wait then interval '10 minutes' else interval '60 minutes' end from private.sync_state where kind = 'su') then
    execute 'select net.http_get(url := $1, timeout_milliseconds := 15000)' into q using 'https://rudelcheck.grizzlys.club/api/oeffentlich/v1/spiele'; insert into private.fetch_jobs(req, kind) values (q, 'su'); update private.sync_state set last_try = now() where kind = 'su'; end if;
  if (select last_try is null or last_try < now() - interval '12 hours' from private.sync_state where kind = 'besj_plan') then
    execute 'select net.http_get(url := $1, timeout_milliseconds := 15000)' into q using 'https://besjliga.ch/api/oeffentlich/v1/saisons/' || saison || '/uebersicht'; insert into private.fetch_jobs(req, kind) values (q, 'besj_plan'); update private.sync_state set last_try = now() where kind = 'besj_plan'; end if;
  for c in select b.id from private.besj_comps b where b.name like saison || '%' and (b.last_try is null or b.last_try < now() - case
      when exists (select 1 from public.matches m where m.comp = b.id and m.us is null and m.kickoff between now() - interval '9 hours' and now() - interval '15 minutes') then interval '10 minutes'
      when exists (select 1 from public.matches m where m.comp = b.id and m.us is null and m.kickoff between now() - interval '10 days' and now()) then interval '2 hours' else interval '10 hours' end) order by b.last_try nulls first limit 8 loop
    execute 'select net.http_get(url := $1, timeout_milliseconds := 15000)' into q using 'https://besjliga.ch/api/oeffentlich/v1/wettbewerbe/' || c.id || '/spiele'; insert into private.fetch_jobs(req, kind, ref) values (q, 'besj', c.id); update private.besj_comps set last_try = now() where id = c.id; update private.sync_state set last_try = now() where kind = 'besj';
  end loop;
end $$;
/** Am Abend vor einem Match von U18 oder Herren: Erinnerung an alle, die noch nicht getippt haben */
create or replace function private.tip_reminder() returns int language plpgsql volatile security definer set search_path = '' as $$
declare m record; u record; n int := 0;
begin
  select string_agg(team || ' gegen ' || opponent, ', ' order by kickoff) as t, array_agg(id) as ids into m from public.matches where src <> 'besj' and us is null and kickoff between now() and now() + interval '30 hours'; if m.ids is null then return 0; end if;
  for u in select p.id from public.profiles p where p.status = 'approved' and exists (select 1 from public.push_subs s where s.user_id = p.id) and exists (select 1 from unnest(m.ids) x where not exists (select 1 from public.tips t where t.match = x and t.user_id = p.id)) loop perform private.push_user(u.id, 'events', 'Dein Tipp fehlt noch', left(m.t, 140), 'tips'); n := n + 1; end loop; return n;
end $$;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('grz_matches', 'grz_tipps');
    perform cron.schedule('grz_matches', '*/5 * * * *', 'select private.match_tick()'); perform cron.schedule('grz_tipps', '0 16 * * *', 'select private.tip_reminder()');
  end if; end $$;

-- ---------------------------------------------------------------- Tipps: Ansicht und Abgabe
create or replace function private.match_json(m public.matches, uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'src', m.src, 'stage', m.stage, 'team', m.team, 'opponent', m.opponent, 'home', m.home, 'place', m.place, 'kickoff', m.kickoff, 'open', m.kickoff > now() and m.us is null, 'us', m.us, 'them', m.them, 'n', (select count(*) from public.tips t where t.match = m.id),
    'tip', (select jsonb_build_object('us', t.us, 'them', t.them, 'coins', t.coins, 'joker', t.joker, 'note', t.note) from public.tips t where t.match = m.id and t.user_id = uid),
    'all', case when m.src <> 'besj' and (m.kickoff <= now() or m.us is not null) then coalesce((select jsonb_agg(jsonb_build_object('name', p.display_name, 'avatar', p.avatar, 'us', t.us, 'them', t.them, 'coins', t.coins, 'joker', t.joker, 'me', t.user_id = uid) order by t.coins desc nulls last, p.display_name) from public.tips t join public.profiles p on p.id = t.user_id where t.match = m.id), '[]'::jsonb) end) $$;
create or replace function public.tips_state() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); nd date; ld date;
begin
  select min((kickoff at time zone 'Europe/Zurich')::date) into nd from public.matches where src = 'besj' and us is null and kickoff > now(); select max((kickoff at time zone 'Europe/Zurich')::date) into ld from public.matches where src = 'besj' and kickoff <= now() and kickoff > now() - interval '60 days';
  return jsonb_build_object('on', private.flag('tips_on'), 'exact', private.num('tip_exact'), 'diff', private.num('tip_diff'), 'trend', private.num('tip_trend'), 'besj', private.num('tip_besj'), 'cap', private.num('tip_besj_cap'),
    'joker', (select t.match from public.tips t join public.matches m on m.id = t.match where t.user_id = uid and t.joker and date_trunc('week', m.kickoff at time zone 'Europe/Zurich') = date_trunc('week', now() at time zone 'Europe/Zurich') limit 1),
    'next', coalesce((select jsonb_agg(private.match_json(m, uid) order by m.kickoff) from (select * from public.matches where src <> 'besj' and us is null and kickoff > now() - interval '7 days' order by kickoff limit 12) m), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(private.match_json(m, uid) order by m.kickoff desc) from (select * from public.matches where src <> 'besj' and us is not null order by kickoff desc limit 12) m), '[]'::jsonb),
    'youth', coalesce((select jsonb_agg(private.match_json(m, uid) order by m.kickoff, m.stage, m.team) from public.matches m where m.src = 'besj' and (m.kickoff at time zone 'Europe/Zurich')::date = nd), '[]'::jsonb), 'youthDay', nd,
    'youthDone', coalesce((select jsonb_agg(private.match_json(m, uid) order by m.kickoff, m.stage, m.team) from public.matches m where m.src = 'besj' and (m.kickoff at time zone 'Europe/Zurich')::date = ld), '[]'::jsonb), 'lastDay', ld,
    'top', coalesce((select jsonb_agg(z order by z.pts desc, z.name) from (select p.display_name as name, p.avatar, p.id = uid as me, sum(coalesce(t.coins, 0)) as pts, count(*) filter (where t.note like 'genau%') as exact from public.tips t join public.profiles p on p.id = t.user_id where t.coins is not null and p.status = 'approved' group by p.id having sum(coalesce(t.coins, 0)) > 0 order by pts desc limit 20) z), '[]'::jsonb));
end $$;
drop function if exists public.tip_set(bigint, int, int);
create or replace function public.tip_set(p_match bigint, p_us int, p_them int, p_joker boolean default false) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); m public.matches;
begin
  if not private.flag('tips_on') then raise exception 'zu_geschlossen'; end if;
  if p_us is null or p_them is null or p_us not between 0 and 40 or p_them not between 0 and 40 then raise exception 'tipp_ungueltig'; end if;
  perform pg_catalog.pg_advisory_xact_lock(hashtext('tipp:' || uid::text)); select * into m from public.matches where id = p_match for share; if m.id is null or m.src = 'besj' then raise exception 'nicht_gefunden'; end if;
  if m.kickoff <= now() or m.us is not null then raise exception 'tipp_zu_spaet'; end if;
  if coalesce(p_joker, false) and exists (select 1 from public.tips t join public.matches x on x.id = t.match where t.user_id = uid and t.joker and t.match <> p_match and date_trunc('week', x.kickoff at time zone 'Europe/Zurich') = date_trunc('week', m.kickoff at time zone 'Europe/Zurich') and (x.kickoff <= now() or x.us is not null)) then raise exception 'joker_weg'; end if;
  if coalesce(p_joker, false) then update public.tips t set joker = false from public.matches x where x.id = t.match and t.user_id = uid and t.joker and t.match <> p_match and x.kickoff > now() and date_trunc('week', x.kickoff at time zone 'Europe/Zurich') = date_trunc('week', m.kickoff at time zone 'Europe/Zurich'); end if;
  insert into public.tips(match, user_id, us, them, joker) values (p_match, uid, p_us, p_them, coalesce(p_joker, false)) on conflict (match, user_id) do update set us = excluded.us, them = excluded.them, joker = excluded.joker, at = now();
  return public.tips_state();
end $$;
/** BESJ-Schnelltipp: 1 = Grizzlys, 0 = unentschieden, -1 = Gegner */
create or replace function public.tip_quick(p_match bigint, p_pick int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); m public.matches;
begin
  if not private.flag('tips_on') then raise exception 'zu_geschlossen'; end if; if p_pick is null or p_pick not in (-1, 0, 1) then raise exception 'tipp_ungueltig'; end if;
  select * into m from public.matches where id = p_match for share; if m.id is null or m.src <> 'besj' then raise exception 'nicht_gefunden'; end if; if m.kickoff <= now() or m.us is not null then raise exception 'tipp_zu_spaet'; end if;
  insert into public.tips(match, user_id, us, them) values (p_match, uid, greatest(p_pick, 0), greatest(-p_pick, 0)) on conflict (match, user_id) do update set us = excluded.us, them = excluded.them, at = now();
  return jsonb_build_object('ok', true);
end $$;

-- ================================================================ Boss-Bär: 2 Wochen, viel mehr Leben, 1 Kampf pro Tag, Belohnung in 4 Etappen
create table if not exists public.boss_claims (boss bigint not null references public.bosses(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, stage int not null, at timestamptz not null default now(), primary key (boss, user_id, stage));
alter table public.boss_claims enable row level security; revoke all on public.boss_claims from public, anon, authenticated;
delete from public.bosses;                                                                                                 -- Testphase vor der Öffnung: frisch starten
create or replace function private.boss_start_day() returns date language sql stable set search_path = '' as $$ select date '2026-12-21' + ((private.today() - date '2026-12-21') / 14) * 14 $$;
create or replace function private.boss_stage(s int, out pct int, out coins int, out txt text) language sql immutable set search_path = '' as $$
  select v.p, v.c, v.t from (values (1, 75, 40, '40 Coins'), (2, 50, 40, '1 Päckli + 40 Coins'), (3, 25, 80, 'Glücksrad-Dreh + 80 Coins'), (4, 0, 150, 'Spezial-Päckli + 150 Coins')) v(s, p, c, t) where v.s = $1 $$;
create or replace function private.boss_give(b public.bosses, u uuid, s int) returns int language plpgsql volatile security definer set search_path = '' as $$
declare n int; c int; pos int;
begin
  if coalesce((select sum(dmg) from public.boss_runs where boss = b.id and user_id = u), 0) < 100 or b.hp > b.hp_max * (private.boss_stage(s)).pct / 100.0 then return 0; end if;
  insert into public.boss_claims(boss, user_id, stage) values (b.id, u, s) on conflict do nothing; get diagnostics n = row_count; if n = 0 then return 0; end if;
  c := (private.boss_stage(s)).coins; insert into public.user_state(user_id) values (u) on conflict do nothing;
  if s = 4 then select z.pos into pos from (select user_id, row_number() over (order by sum(dmg) desc, min(finished)) as pos from public.boss_runs where boss = b.id and finished is not null group by user_id) z where z.user_id = u; c := c + case pos when 1 then 300 when 2 then 200 when 3 then 100 else 0 end; end if;
  perform private.move_coins(u, c, 'boss', b.id || '/' || s);
  update public.user_state set packs = least(packs + (s = 2)::int, 50), wheel_bonus = wheel_bonus + (s = 3)::int, special_packs = special_packs + (s = 4)::int where user_id = u; return c;
end $$;
drop function if exists private.boss_settle(bigint, boolean);
create or replace function private.boss_settle(bid bigint) returns void language plpgsql volatile security definer set search_path = '' as $$
declare b public.bosses; r record; s int; n int;
begin
  update public.bosses set settled = true where id = bid and not settled returning * into b; if b.id is null then return; end if;    -- Vorbei: Nicht abgeholtes wird automatisch gutgeschrieben
  for r in select user_id from public.boss_runs where boss = bid and finished is not null group by user_id having sum(dmg) >= 100 loop for s in 1..4 loop perform private.boss_give(b, r.user_id, s); end loop; end loop;
end $$;
create or replace function private.boss_make() returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare w date := private.boss_start_day(); i bigint; k int; act int; hp0 int; o record;
begin
  select id into i from public.bosses where week = w; if i is not null and not exists (select 1 from public.bosses where week < w and not settled) then return i; end if;
  perform pg_catalog.pg_advisory_xact_lock(hashtext('boss')); for o in select id from public.bosses where week < w and not settled loop perform private.boss_settle(o.id); end loop;
  select id into i from public.bosses where week = w; if i is not null then return i; end if; k := (((w - date '2026-12-21') / 14) % 8 + 8) % 8;
  select count(*) into act from public.user_state s join public.profiles p on p.id = s.user_id and p.status = 'approved' where s.last_day > private.today() - 10;
  hp0 := round(greatest(80000, 40000 + 10000 * act) * private.num('boss_hp') / 100)::int;
  insert into public.bosses(week, look, name, hp_max, hp) values (w, k, (array['Frosti der Eisbär', 'Lava-Tatze', 'Schatten-Goalie', 'Gold-Brummer', 'Neon-Bär', 'Donner-Grizzly', 'Giftzahn', 'König Grimm'])[k + 1], hp0, hp0) returning id into i; return i;
end $$;
create or replace function private.boss_json(bid bigint, uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('on', private.flag('boss_on'), 'id', b.id, 'name', b.name, 'look', b.look, 'hp', b.hp, 'max', b.hp_max, 'ends', b.week + 14, 'defeated', b.defeated_at,
    'left', greatest(0, 1 - (select count(*) from public.boss_runs r where r.user_id = uid and r.day = private.today() and r.finished is not null)),
    'mine', coalesce((select sum(dmg) from public.boss_runs r where r.boss = b.id and r.user_id = uid), 0), 'best', coalesce((select max(dmg) from public.boss_runs r where r.user_id = uid), 0), 'fights', (select count(*) from public.boss_runs r where r.boss = b.id and r.user_id = uid and r.finished is not null),
    'stages', (select jsonb_agg(jsonb_build_object('s', s, 'pct', (private.boss_stage(s)).pct, 'txt', (private.boss_stage(s)).txt, 'reached', b.hp <= b.hp_max * (private.boss_stage(s)).pct / 100.0, 'got', exists (select 1 from public.boss_claims c where c.boss = b.id and c.user_id = uid and c.stage = s)) order by s) from generate_series(1, 4) s),
    'top', coalesce((select jsonb_agg(z order by z.dmg desc, z.name) from (select p.display_name as name, p.avatar, p.id = uid as me, sum(r.dmg) as dmg from public.boss_runs r join public.profiles p on p.id = r.user_id where r.boss = b.id and r.finished is not null group by p.id order by dmg desc limit 20) z), '[]'::jsonb),
    'last', (select jsonb_build_object('name', l.name, 'won', l.defeated_at is not null) from public.bosses l where l.week < b.week order by l.week desc limit 1)) from public.bosses b where b.id = bid $$;
create or replace function public.boss_start() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); b bigint; r uuid;
begin
  if not private.flag('boss_on') then raise exception 'zu_geschlossen'; end if; b := private.boss_make(); if (select hp from public.bosses where id = b) = 0 then raise exception 'boss_besiegt'; end if;
  if exists (select 1 from public.boss_runs where user_id = uid and day = private.today() and finished is not null) then raise exception 'boss_morgen'; end if;
  delete from public.boss_runs where user_id = uid and finished is null; insert into public.boss_runs(boss, user_id) values (b, uid) returning id into r; return jsonb_build_object('run', r);
end $$;
create or replace function public.boss_finish(p_run uuid, p_dmg int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); r public.boss_runs; b public.bosses; d int;
begin
  select * into b from public.bosses where id = (select boss from public.boss_runs where id = p_run and user_id = uid) for update;
  select * into r from public.boss_runs where id = p_run and user_id = uid and finished is null for update; if r.id is null or b.id is null then raise exception 'kein_spiel'; end if;
  if exists (select 1 from public.boss_runs where user_id = uid and day = private.today() and finished is not null) then raise exception 'boss_morgen'; end if;
  d := greatest(0, least(coalesce(p_dmg, 0), 4000)); if now() - r.started < interval '25 seconds' then d := least(d, 400); end if; d := least(d, b.hp);
  update public.boss_runs set finished = now(), dmg = d, day = private.today() where id = r.id;
  update public.bosses set hp = hp - d, defeated_at = case when hp - d = 0 then now() end where id = b.id and hp > 0;
  return private.state_json(uid) || jsonb_build_object('boss', private.boss_json(b.id, uid), 'dmg', d);
end $$;
create or replace function public.boss_claim(p_stage int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); b public.bosses; c int;
begin
  if p_stage is null or p_stage not between 1 and 4 then raise exception 'ungueltig'; end if; select * into b from public.bosses where id = private.boss_make() for share; c := private.boss_give(b, uid, p_stage);
  if c = 0 then raise exception 'noch_nicht_erreicht'; end if; return private.state_json(uid) || jsonb_build_object('boss', private.boss_json(b.id, uid), 'won', c);
end $$;
create or replace function public.admin_boss_hp(p_hp int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); b bigint := private.boss_make(); n int;
begin
  if p_hp is null or p_hp not between 1 and 5000000 then raise exception 'ungueltig'; end if; update public.bosses set hp = p_hp, hp_max = greatest(hp_max, p_hp) where id = b and hp > 0; get diagnostics n = row_count; if n = 0 then raise exception 'boss_besiegt'; end if;
  perform private.log('boss', null, jsonb_build_object('leben', p_hp)); return public.admin_play();
end $$;

-- ================================================================ Tageslimits
create or replace function private.arcade_rule(g text) returns table(min_secs int, max_score int) language sql immutable set search_path = '' as $$ select v.a, v.b from (values ('goalie', 18, 40), ('slalom', 12, 60), ('puzzle', 5, 100), ('torwand', 10, 30), ('penalty', 8, 5)) v(g, a, b) where v.g = $1 $$;
create or replace function private.plays_left(u uuid, g text) returns int language sql stable security definer set search_path = '' as $$ select greatest(0, private.num(case when g = 'penalty' then 'penalty_max' else 'play_max' end)::int - (select count(*)::int from public.arcade_runs where user_id = u and game = g and day = private.today() and finished is not null)) $$;
select private.patch('public.arcade_start(text)', 'delete from public.arcade_runs where user_id = uid', 'update public.arcade_runs set finished = now(), score = 0 where user_id = uid and finished is null and started < now() - interval ''8 seconds'';   -- abgebrochene Runden zählen auch
  if private.plays_left(uid, p_game) = 0 then raise exception ''genug_heute''; end if;
  delete from public.arcade_runs where user_id = uid');
select private.patch('public.arcade_state()', '''games'', coalesce(', '''left'', (select jsonb_object_agg(x, private.plays_left(uid, x)) from unnest(array[''goalie'', ''slalom'', ''torwand'', ''puzzle'', ''penalty'']) x), ''games'', coalesce(');
select private.patch('private.shoot_guard(uuid)', 'if private.shoot_active(u) is not null', 'if (select count(*) from public.shootouts x where x.status in (''fertig'', ''laeuft'') and (x.a = u or x.b = u) and x.created_at >= (private.today()::timestamp at time zone ''Europe/Zurich'')) >= private.num(''duel_max'') then raise exception ''genug_heute''; end if;
  if private.shoot_active(u) is not null');
select private.patch('public.shoot_new(uuid,boolean)', 'if coalesce(p_bot, false) then insert', 'if coalesce(p_bot, false) and (select count(*) from public.shootouts x where x.a = uid and x.bot and x.created_at >= (private.today()::timestamp at time zone ''Europe/Zurich'')) >= private.num(''bot_max'') then raise exception ''bot_genug''; end if;
  if coalesce(p_bot, false) then insert');
select private.patch('public.shoot_home()', '''invites'', coalesce(', '''plays'', greatest(0, private.num(''duel_max'') - (select count(*) from public.shootouts x where x.status in (''fertig'', ''laeuft'') and (x.a = uid or x.b = uid) and x.created_at >= d)), ''bots'', greatest(0, private.num(''bot_max'') - (select count(*) from public.shootouts x where x.a = uid and x.bot and x.created_at >= d)), ''invites'', coalesce(');

-- ================================================================ Tagesaufgaben: jeden Tag drei andere, für alle gleich
create table if not exists public.daily_claims (user_id uuid not null references public.profiles(id) on delete cascade, day date not null, key text not null, primary key (user_id, day, key));
alter table public.daily_claims enable row level security; revoke all on public.daily_claims from public, anon, authenticated;
create or replace function private.tasks_today() returns text[] language sql stable security definer set search_path = '' as $$ select array(select k from unnest(array['pack', 'paste', 'game', 'quiz', 'wheel', 'duel', 'trade', 'memory']) k order by md5(k || private.today()::text) limit 3) $$;
create or replace function private.task_count(u uuid, k text) returns int language sql stable security definer set search_path = '' as $$
  with d as (select private.today() as t, private.today()::timestamp at time zone 'Europe/Zurich' as z)
  select case k when 'pack' then coalesce((select packs from public.activity, d where day = d.t and user_id = u), 0) when 'paste' then (select count(*)::int from public.user_stickers, d where user_id = u and pasted and pasted_at >= d.z)
    when 'game' then (select count(*)::int from public.arcade_runs, d where user_id = u and day = d.t and finished is not null) when 'quiz' then (select (quiz_day = d.t)::int from public.user_state, d where user_id = u) when 'wheel' then (select (wheel_day = d.t)::int from public.user_state, d where user_id = u)
    when 'duel' then (select count(*)::int from public.shootouts s, d where (s.a = u or s.b = u) and s.status = 'fertig' and s.ended_at >= d.z and jsonb_array_length(s.log) >= 4)
    when 'trade' then (select count(*)::int from public.trades, d where from_user = u and created_at >= d.z) + (select count(*)::int from public.market_listings, d where seller = u and created_at >= d.z) when 'memory' then (select count(*)::int from public.game_plays, d where user_id = u and day = d.t) end $$;
create or replace function private.task_goal(k text) returns int language sql immutable set search_path = '' as $$ select case k when 'paste' then 3 when 'game' then 2 else 1 end $$;
create or replace function private.tasks_json(u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('coins', private.num('task_coins'), 'bonus', private.num('task_bonus'), 'list', (select jsonb_agg(jsonb_build_object('key', k, 'goal', private.task_goal(k), 'n', least(private.task_goal(k), coalesce(private.task_count(u, k), 0)), 'got', exists (select 1 from public.daily_claims c where c.user_id = u and c.day = private.today() and c.key = k)) order by o) from unnest(private.tasks_today()) with ordinality z(k, o)),
    'all', exists (select 1 from public.daily_claims c where c.user_id = u and c.day = private.today() and c.key = 'alle')) $$;
create or replace function public.tasks_state() returns jsonb language plpgsql stable security definer set search_path = '' as $$ declare uid uuid := private.require_approved(); begin return private.tasks_json(uid); end $$;
create or replace function public.task_claim(p_key text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); n int; c int;
begin
  if p_key = 'alle' then if (select count(*) from public.daily_claims where user_id = uid and day = private.today() and key <> 'alle') < 3 then raise exception 'noch_nicht_erreicht'; end if; c := private.num('task_bonus');
  else if p_key is null or not p_key = any(private.tasks_today()) or coalesce(private.task_count(uid, p_key), 0) < private.task_goal(p_key) then raise exception 'noch_nicht_erreicht'; end if; c := private.num('task_coins'); end if;
  insert into public.daily_claims(user_id, day, key) values (uid, private.today(), p_key) on conflict do nothing; get diagnostics n = row_count; if n = 0 then raise exception 'schon_abgeholt'; end if;
  if c > 0 then perform private.move_coins(uid, c, 'aufgabe', p_key); end if; return private.state_json(uid) || jsonb_build_object('tasks', private.tasks_json(uid), 'won', c);
end $$;

-- ================================================================ Schnellverkauf: Doppelte sofort an den Verein (wenig Coins, dafür ohne Warten)
alter table public.user_state add column if not exists quick_day date, add column if not exists quick_n int not null default 0;
create or replace function private.quick_price(k text) returns int language sql immutable set search_path = '' as $$ select case k when 'camp' then 10 when 'event' then 10 when 'holo' then 20 when 'goldv' then 35 when 'gold' then 50 when 'legend' then 70 when 'oneofone' then 0 when 'retired' then 0 else 4 end $$;
create or replace function public.quick_sell(p_ids int[]) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); x record; n int := coalesce(cardinality(p_ids), 0); used int; tot int := 0; pr int;
begin
  if not private.flag('quick_on') then raise exception 'zu_geschlossen'; end if; if n < 1 or n > 60 then raise exception 'anzahl_ungueltig'; end if;
  insert into public.user_state(user_id) values (uid) on conflict do nothing; select case when quick_day = private.today() then quick_n else 0 end into used from public.user_state where user_id = uid for update;
  if used + n > private.num('quick_max') then raise exception 'verkauf_limit'; end if;
  for x in select id, count(*)::int as c from unnest(p_ids) id group by id order by id loop
    pr := private.quick_price((select kind from public.stickers where id = x.id)); if coalesce(pr, 0) = 0 then raise exception 'nicht_handelbar'; end if;
    update public.user_stickers set count = count - x.c where user_id = uid and sticker_id = x.id and count > x.c; if not found then raise exception 'keine_doppelten'; end if; tot := tot + pr * x.c;
  end loop;
  update public.user_state set quick_day = private.today(), quick_n = used + n where user_id = uid; perform private.move_coins(uid, tot, 'schnellverkauf', n::text);
  return private.state_json(uid) || jsonb_build_object('won', tot);
end $$;

-- ================================================================ Spielstand
select private.patch('private.state_json(uuid)', '''week'', private.week_json(uid), ', '''tasks'', private.tasks_json(uid), ''quickLeft'', greatest(0, private.num(''quick_max'') - case when s.quick_day = private.today() then s.quick_n else 0 end), ');
select private.patch('private.state_json(uuid)', 'where m.us is null and m.kickoff > now() and not exists', 'where m.src <> ''besj'' and m.us is null and m.kickoff between now() and now() + interval ''10 days'' and not exists');
select private.patch('private.state_json(uuid)', '''look'', b.look) from public.bosses b where b.week = private.week_start())', '''look'', b.look, ''left'', not exists (select 1 from public.boss_runs r where r.user_id = uid and r.day = private.today() and r.finished is not null), ''claim'', exists (select 1 from generate_series(1, 4) q where b.hp <= b.hp_max * (private.boss_stage(q)).pct / 100.0 and not exists (select 1 from public.boss_claims c where c.boss = b.id and c.user_id = uid and c.stage = q) and coalesce((select sum(dmg) from public.boss_runs r where r.boss = b.id and r.user_id = uid), 0) >= 100)) from public.bosses b where b.week = private.boss_start_day())');
select private.patch('public.admin_reset_all(text)', 'delete from public.boss_runs;', 'delete from public.boss_runs; delete from public.daily_claims;');
select private.patch('public.admin_set(text,text)', '''upgrade_on'')', '''upgrade_on'', ''quick_on'')');
select private.patch('public.admin_set(text,text)', '(''up_silver'', 1, 20)', '(''up_silver'', 1, 20), (''tip_besj'', 0, 100), (''tip_besj_cap'', 0, 2000), (''penalty_max'', 1, 50), (''play_max'', 1, 50), (''bot_max'', 0, 50), (''duel_max'', 1, 100), (''task_coins'', 0, 500), (''task_bonus'', 0, 1000), (''quick_max'', 0, 200)');

-- ================================================================ Admin
create or replace function public.admin_play() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  return jsonb_build_object('matches', coalesce((select jsonb_agg(private.match_json(m, null) order by m.kickoff desc) from (select * from public.matches where src <> 'besj' order by kickoff desc limit 40) m), '[]'::jsonb), 'boss', private.boss_json(private.boss_make(), me),
    'sync', (select jsonb_object_agg(kind, jsonb_build_object('ok', last_ok, 'try', last_try, 'info', info)) from private.sync_state), 'besjN', (select count(*) from public.matches where src = 'besj'), 'waiting', (select count(*) from public.matches where us is null and kickoff < now() - interval '3 hours' and kickoff > now() - interval '10 days'), 'tips', (select count(*) from public.tips),
    'duels7', (select count(*) from public.shootouts where status = 'fertig' and ended_at > now() - interval '7 days'), 'upgrades', (select jsonb_build_array(count(*) filter (where tier = 1), count(*) filter (where tier = 2)) from public.user_stickers));
end $$;
create or replace function public.admin_match_result(p_id bigint, p_us int, p_them int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); m public.matches;
begin
  if p_us is null or p_them is null or p_us not between 0 and 60 or p_them not between 0 and 60 then raise exception 'tipp_ungueltig'; end if;
  select * into m from public.matches where id = p_id; if m.id is null then raise exception 'nicht_gefunden'; end if; if m.kickoff > now() then raise exception 'match_nicht_gespielt'; end if;
  perform private.match_settle(p_id, p_us, p_them); perform private.log('match_resultat', null, jsonb_build_object('nr', p_id, 'resultat', p_us || ':' || p_them)); return public.admin_play();
end $$;
create or replace function public.admin_sync_now() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  update private.sync_state set last_try = null where last_try < now() - interval '1 minute'; update private.besj_comps set last_try = null where last_try < now() - interval '1 minute'; perform private.match_tick(); return public.admin_play();
end $$;

-- ================================================================ Rechte
revoke all on all sequences in schema public from anon, authenticated; revoke all on all tables in schema private from public, anon, authenticated;
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated; grant execute on function private.is_approved(), private.is_admin() to authenticated;
do $$ declare f text; begin
  foreach f in array array['tips_state()', 'tip_set(bigint,int,int,boolean)', 'tip_quick(bigint,int)', 'boss_state()', 'boss_start()', 'boss_finish(uuid,int)', 'boss_claim(int)', 'admin_boss_hp(int)', 'arcade_start(text)', 'arcade_state()', 'shoot_new(uuid,boolean)', 'shoot_home()', 'tasks_state()', 'task_claim(text)', 'quick_sell(int[])', 'admin_reset_all(text)', 'admin_set(text,text)', 'admin_play()', 'admin_match_result(bigint,int,int)', 'admin_sync_now()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
select 'ok' as status, (select value from private.app_settings where key = 'maintenance') as sperre, private.tasks_today() as aufgaben;
