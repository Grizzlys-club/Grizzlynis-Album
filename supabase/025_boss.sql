-- 025: Boss-Bär stärker, damit ihn der Verein nicht am ersten Tag besiegt (rund 5 Tage bei halber Beteiligung). Höchstens 300 Schaden pro Versuch.
create or replace function private.boss_make() returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare w date := private.week_start(); i bigint; k int; act int; hp0 int; o record;
begin
  select id into i from public.bosses where week = w; if i is not null and not exists (select 1 from public.bosses where week < w and not settled) then return i; end if;
  perform pg_catalog.pg_advisory_xact_lock(hashtext('boss'));
  for o in select id from public.bosses where week < w and not settled loop perform private.boss_settle(o.id, false); end loop;
  select id into i from public.bosses where week = w; if i is not null then return i; end if;
  k := ((w - date '2026-12-21') / 7) % 8; if k < 0 then k := k + 8; end if;
  select count(*) into act from public.user_state s join public.profiles p on p.id = s.user_id and p.status = 'approved' where s.last_day > private.today() - 10;
  hp0 := greatest(2000, round((1500 + 1500 * act) * private.num('boss_hp') / 100))::int;                                   -- so stark, dass der Verein ihn gemeinsam schafft
  insert into public.bosses(week, look, name, hp_max, hp) values (w, k, (array['Frosti der Eisbär', 'Lava-Tatze', 'Schatten-Goalie', 'Gold-Brummer', 'Neon-Bär', 'Donner-Grizzly', 'Giftzahn', 'König Grimm'])[k + 1], hp0, hp0) returning id into i;
  return i;
end $$;
create or replace function public.boss_finish(p_run uuid, p_dmg int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); r public.boss_runs; b public.bosses; d int;
begin
  select * into b from public.bosses where id = (select boss from public.boss_runs where id = p_run and user_id = uid) for update;   -- immer zuerst der Boss, damit gleichzeitige Treffer sauber zählen
  select * into r from public.boss_runs where id = p_run and user_id = uid and finished is null for update; if r.id is null or b.id is null then raise exception 'kein_spiel'; end if;
  if (select count(*) from public.boss_runs where boss = b.id and user_id = uid and day = private.today() and finished is not null) >= 3 then raise exception 'keine_versuche'; end if;
  d := greatest(0, least(coalesce(p_dmg, 0), 300)); if now() - r.started < interval '25 seconds' then d := least(d, 40); end if; d := least(d, b.hp);
  update public.boss_runs set finished = now(), dmg = d where id = r.id;
  update public.bosses set hp = hp - d, defeated_at = case when hp - d = 0 then now() end where id = b.id and hp > 0;
  if b.hp > 0 and b.hp = d then perform private.boss_settle(b.id, true); end if;
  return private.state_json(uid) || jsonb_build_object('boss', private.boss_json(b.id, uid), 'dmg', d);
end $$;
delete from public.bosses b where week = private.week_start() and not exists (select 1 from public.boss_runs r where r.boss = b.id);   -- noch niemand hat gespielt: neu berechnen
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.boss_finish(uuid, int) from public, anon; grant execute on function public.boss_finish(uuid, int) to authenticated;
select 'ok' as status, (select value from private.app_settings where key = 'maintenance') as sperre;
