-- 034 · Tipps: genau 50, Tordifferenz 25, Sieger 10; drei Joker pro Monat (verdoppeln); Nachwuchs 5 pro Treffer, höchstens 50 pro Spieltag
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;

insert into private.app_settings(key, value) values ('tip_exact', '50'), ('tip_diff', '25'), ('tip_trend', '10'), ('tip_besj', '5'), ('tip_besj_cap', '50'), ('joker_month', '3') on conflict (key) do update set value = excluded.value;
create or replace function private.jokers_used(uid uuid, ref timestamptz, skip bigint default null) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.tips t join public.matches x on x.id = t.match where t.user_id = uid and t.joker and x.gone is null and t.match is distinct from skip and date_trunc('month', x.kickoff at time zone 'Europe/Zurich') = date_trunc('month', ref at time zone 'Europe/Zurich') $$;
do $$ declare d text := pg_catalog.pg_get_functiondef('public.tip_set(bigint,int,int,boolean)'::regprocedure); a int; b int; begin
  if position('jokers_used' in d) > 0 then return; end if; a := position('  if coalesce(p_joker, false) and exists' in d); b := position('  insert into public.tips(match' in d); if a = 0 or b < a then raise exception 'tip_set: Stelle fehlt'; end if;
  execute substr(d, 1, a - 1) || '  if coalesce(p_joker, false) and private.jokers_used(uid, m.kickoff, p_match) >= private.num(''joker_month'') then raise exception ''joker_weg''; end if;' || chr(10) || substr(d, b);
end $$;
select private.patch('private.match_settle(bigint,int,int)', 'if n >= 4 and same * 4 <= n then c := c * 3 / 2; nt := nt || '' + Mut-Bonus''; end if;', '/* kein Mut-Bonus mehr: genau = Höchstwert */');
select private.patch('public.tips_state()', $a$'cap', private.num('tip_besj_cap'),$a$, $a$'cap', private.num('tip_besj_cap'), 'jokers', private.num('joker_month'), 'used', (select coalesce(jsonb_object_agg(z.mo, z.c), '{}'::jsonb) from (select to_char(x.kickoff at time zone 'Europe/Zurich', 'YYYY-MM') mo, count(*) c from public.tips t join public.matches x on x.id = t.match where t.user_id = uid and t.joker and x.gone is null group by 1) z),$a$);
select private.patch('public.admin_set(text,text)', $a$('tip_exact', 0, 1000),$a$, $a$('tip_exact', 0, 1000), ('joker_month', 0, 20),$a$);
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated; grant execute on function private.is_approved(), private.is_admin() to authenticated;
select 'ok' as status, (select string_agg(key || '=' || value, ' ' order by key) from private.app_settings where key like 'tip%' or key = 'joker_month') as werte;
