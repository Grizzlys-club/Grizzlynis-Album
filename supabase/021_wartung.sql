-- 021: Sicherung aller Tabellen vor Version 2.0 + Wartungsmodus (nur der Admin mit 2FA kommt rein). Idempotent.
-- Zurückrollen: select private.set_maintenance(false);  bzw. Tabellen aus dem Schema backup_v1 zurückkopieren.

-- ---------------------------------------------------------------- 1) Sicherung (einmalig, über die API nicht erreichbar)
create schema if not exists backup_v1;
revoke all on schema backup_v1 from public, anon, authenticated;
do $$
declare t record;
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'public' loop
    if to_regclass('backup_v1.' || quote_ident(t.tablename)) is null then
      execute format('create table backup_v1.%I as table public.%I', t.tablename, t.tablename);
      execute format('alter table backup_v1.%I enable row level security', t.tablename);
    end if;
  end loop;
end $$;
revoke all on all tables in schema backup_v1 from public, anon, authenticated;

-- ---------------------------------------------------------------- 2) Einstellungen + Wartungsmodus
create table if not exists private.app_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
alter table private.app_settings enable row level security;
revoke all on private.app_settings from public, anon, authenticated;
insert into private.app_settings(key, value) values ('maintenance', 'true'::jsonb) on conflict (key) do nothing;

create or replace function private.maintenance() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select value = 'true'::jsonb from private.app_settings where key = 'maintenance'), false)
$$;

-- Alle Zugriffe (Funktionen, Tabellen, Fotos) laufen über is_approved(): während der Wartung nur Admin mit 2FA.
create or replace function private.is_approved() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved')
     and (not private.maintenance() or private.is_admin())
$$;

-- Darf jeder lesen (auch ohne Anmeldung): läuft gerade ein Update?
create or replace function public.app_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('maintenance', private.maintenance(), 'version', '2.0')
$$;

create or replace function public.admin_set_maintenance(p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin();
begin
  insert into private.app_settings(key, value, updated_at) values ('maintenance', to_jsonb(coalesce(p_on, false)), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform private.log('wartung', me, jsonb_build_object('an', p_on));
  return public.app_status();
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.app_status(), public.admin_set_maintenance(boolean) from public, anon;
grant execute on function public.app_status() to anon, authenticated;
grant execute on function public.admin_set_maintenance(boolean) to authenticated;

select public.app_status() as status,
  (select count(*) from pg_catalog.pg_tables where schemaname = 'backup_v1') as gesicherte_tabellen;
