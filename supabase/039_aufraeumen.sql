-- 039: Matchtag-Tipps abgeschaltet (Coins bleiben), Event-Seiten erst ab Start, bessere Chancen auf volle Event-Seiten, nächstes Spiel für die Startseite. Idempotent.
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;

-- 1) Tippspiel aus: nichts mehr abgeben, nichts mehr auswerten, keine Erinnerungen. Alte Tipps und Coins bleiben gespeichert.
insert into private.app_settings(key, value) values ('tips_on', 'false') on conflict (key) do update set value = 'false', updated_at = now();
select private.patch('private.match_settle(bigint,int,int)', $a$for t in select * from public.tips where match = mid for update loop$a$, $a$for t in select * from public.tips where match = mid and private.flag('tips_on') for update loop$a$);
select private.patch('private.state_json(uuid)', $a$'tipsOpen', (select count(*) from public.matches m where m.src$a$, $a$'tipsOpen', (select count(*) from public.matches m where private.flag('tips_on') and m.src$a$);
do $$ declare d text := pg_catalog.pg_get_functiondef('private.title_defs()'::regprocedure); begin execute regexp_replace(d, '\(''tipps''[^)]*\), ', ''); end $$;
delete from private.title_holders where key = 'tipps';
select private.patch('public.admin_match_save(bigint,text,text,boolean,text,timestamptz,boolean)', $a$'Neuer Match zum Tippen', p_team || ' gegen ' || o, 'tips'$a$, $a$'Neuer Match', p_team || ' gegen ' || o, 'matchday'$a$);
do $$ begin if to_regclass('cron.job') is not null then perform cron.unschedule(jobid) from cron.job where jobname = 'grz_tipps'; end if; end $$;

-- 2) Events: Sehr kurze (bis 3 Tage) haben vier Sticker hinter jedem Türchen, Events bis drei Wochen jeden zweiten Tag einen, lange stecken öfter im Päckli
create or replace function private.event_chance() returns float8 language sql stable security definer set search_path = '' as $$
  select case when ends - starts < 6 then 0.5 when ends - starts < 22 then 0.28 when ends - starts < 40 then 0.2 else 0.125 end from public.events where id = private.active_event() $$;
create or replace function private.cal_plan(d int, n int) returns text language sql immutable set search_path = '' as $$
  select case
    when n < 7 then case when n < 4 then 'ev4' else 'ev3' end || case when d = n then '+special+legend' when d % 2 = 1 then '+pack1' else '+wheel' end
    when d = n then 'special+legend' || case when n < 22 then '+event1' else '' end
    when d = n / 2 then 'wheel+pack1'
    when d % 6 = 0 then 'gold1'
    when n < 22 and d % 2 = 1 then 'event1+pack1'
    when d % 5 = 0 then 'holo'
    else case d % 4 when 1 then 'pack1' when 2 then 'event1+xp60' when 3 then 'sticker' else 'pack1' end
  end $$;
select private.patch('private.grant_plan(uuid,text)', E'      when part = ''event2'' then', E'      when part = ''ev4'' then ids := ids || private.event_cards(uid, 4); t := t || ''4 Event-Sticker''::text;\n      when part = ''event2'' then');

-- 3) Für die App: welche Events schon begonnen haben und das nächste Spiel
select private.patch('private.state_json(uuid)', $a$    'md', (select jsonb_build_object('n', count(*),$a$, $a$    'eventsOn', (select coalesce(jsonb_agg(e.id), '[]'::jsonb) from public.events e where e.starts <= private.today()),
    'md', (select jsonb_build_object('soon', (select jsonb_build_object('team', x.team, 'opponent', x.opponent, 'kickoff', x.kickoff) from public.matches x where x.gone is null and x.us is null and x.kickoff > now() order by x.kickoff, x.id limit 1), 'n', count(*),$a$);
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated; grant execute on function private.is_approved(), private.is_admin() to authenticated;
select 'zz39' as k, private.flag('tips_on') as tipps, (select string_agg(private.cal_plan(d, 3), ' | ') from generate_series(1, 3) d) as silvester;
