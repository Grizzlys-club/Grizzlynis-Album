-- 036: Der Update-Modus zählt mit: jedes Einschalten ist eine Version höher (2.1, 2.2, 2.3 …). Idempotent.
insert into private.app_settings(key, value) values ('version', case when private.maintenance() then '"2.1"'::jsonb else '"2.0"'::jsonb end) on conflict (key) do nothing;

create or replace function private.next_version(v text) returns text
language sql immutable set search_path = '' as $$ select split_part(v, '.', 1) || '.' || (split_part(v, '.', 2)::int + 1) $$;

create or replace function public.app_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('maintenance', private.maintenance(), 'version', v, 'next', private.next_version(v))
  from (select coalesce((select value #>> '{}' from private.app_settings where key = 'version'), '2.0') v) x
$$;

create or replace function public.admin_set_maintenance(p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); war boolean; neu boolean := coalesce(p_on, false);
begin
  insert into private.app_settings(key, value) values ('maintenance', 'false'), ('version', '"2.0"') on conflict (key) do nothing;
  select value = 'true'::jsonb into war from private.app_settings where key = 'maintenance' for update;
  if neu and not war then
    update private.app_settings set value = to_jsonb(private.next_version(value #>> '{}')), updated_at = now() where key = 'version';
  end if;
  update private.app_settings set value = to_jsonb(neu), updated_at = now() where key = 'maintenance';
  perform private.log('wartung', me, jsonb_build_object('an', neu, 'version', (select value from private.app_settings where key = 'version')));
  return public.app_status();
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.app_status(), public.admin_set_maintenance(boolean) from public, anon;
grant execute on function public.app_status() to anon, authenticated;
grant execute on function public.admin_set_maintenance(boolean) to authenticated;
select 'ok' as status, public.app_status() as stand;
