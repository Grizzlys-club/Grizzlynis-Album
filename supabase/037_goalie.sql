-- 037: Online-Penalty und Turnier: gehalten wird nur genau dort, wo der Goalie hinspringt. Alles andere ist ein Tor. Idempotent.
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;
select private.patch('private.shoot_step(uuid)', 'when z = k then ''halten'' when z % 3 = k % 3 and random() < 0.7 then ''halten'' else ''tor'' end;', 'when z = k then ''halten'' else ''tor'' end;');
select private.patch('private.tour_play(bigint)', 'when z = k then ''halten'' when z % 3 = k % 3 and random() < 0.7 then ''halten'' else ''tor'' end;', 'when z = k then ''halten'' else ''tor'' end;');
drop function private.patch(regprocedure, text, text);
revoke execute on all functions in schema private from public, anon, authenticated; grant execute on function private.is_approved(), private.is_admin() to authenticated;
select 'zz_' as k, position('0.7' in pg_get_functiondef('private.shoot_step(uuid)'::regprocedure)) + position('0.7' in pg_get_functiondef('private.tour_play(bigint)'::regprocedure)) as rest;
