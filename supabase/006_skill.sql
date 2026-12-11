-- =====================================================================
--  006: Skill-Challenge wie in der App, mit KI-Pruefung und Schutz vor Schummeln
--   * Die Aufgabe des Tages und der Tagescode (Finger) kommen vom SERVER.
--   * Pro Tag hoechstens 3 Versuche (serverseitig gezaehlt).
--   * Jeder Versuch hat einen Einmal-Schluessel; die Belohnung gibt es nur, wenn
--     die Aufnahme lang genug gedauert hat (Serverzeit) und alle Pruefpunkte stimmen.
--   * Das Video verlaesst das Geraet nie; geschickt werden nur die Messwerte.
-- =====================================================================

create table if not exists public.skill_attempts (
  token      uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  day        date not null,
  task       int not null,
  fingers    int not null check (fingers between 1 and 5),
  started_at timestamptz not null default now(),
  result     jsonb,
  approved   boolean
);
alter table public.skill_attempts enable row level security;   -- nur ueber Funktionen
create index if not exists skill_attempts_user_day on public.skill_attempts(user_id, day);

-- Aufgaben: [Art, Ziel, Mindestsekunden]  (Reihenfolge = Liste in der App)
create or replace function private.skill_task(i int) returns jsonb
language sql immutable set search_path = '' as $$
  select (array[
    '{"check":"flights","need":10,"min":5}', '{"check":"move","need":0,"min":12}', '{"check":"move","need":0,"min":15}',
    '{"check":"flights","need":5,"min":6}',  '{"check":"flights","need":10,"min":8}', '{"check":"move","need":0,"min":20}',
    '{"check":"flights","need":6,"min":8}',  '{"check":"flights","need":8,"min":8}',  '{"check":"move","need":0,"min":15}',
    '{"check":"flights","need":12,"min":8}', '{"check":"move","need":0,"min":15}',     '{"check":"move","need":0,"min":25}'
  ])[i + 1]::jsonb
$$;

create or replace function private.skill_today() returns int
language sql stable set search_path = '' as $$
  -- jede Runde von 12 Tagen neu gemischt, wie in der App
  select (array_agg(x order by md5((((private.today() - date '2020-01-01') / 12))::text || x::text)))[((private.today() - date '2020-01-01') % 12) + 1]
  from generate_series(0, 11) x
$$;

create or replace function public.skill_start() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; n int; a public.skill_attempts;
begin
  s := private.daily(uid);
  if s.skill_day = private.today() then raise exception 'heute_schon_skill'; end if;
  select count(*) into n from public.skill_attempts where user_id = uid and day = private.today();
  if n >= 3 then raise exception 'keine_versuche'; end if;
  insert into public.skill_attempts(user_id, day, task, fingers)
    values (uid, private.today(), private.skill_today(), 1 + floor(random() * 5)::int)
    returning * into a;
  return jsonb_build_object('token', a.token, 'task', a.task, 'fingers', a.fingers, 'left', 2 - n,
                            'rule', private.skill_task(a.task));
end $$;

create or replace function public.skill_info() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); n int; t int := private.skill_today();
begin
  select count(*) into n from public.skill_attempts where user_id = uid and day = private.today();
  return jsonb_build_object('task', t, 'rule', private.skill_task(t), 'left', greatest(0, 3 - n),
    'done', exists (select 1 from public.user_state where user_id = uid and skill_day = private.today()));
end $$;

-- Ergebnis abgeben. p_report: {seconds, codeHits, visible, active, movement, flights, frames}
create or replace function public.skill_finish(p_token uuid, p_report jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); a public.skill_attempts; r jsonb; secs float8; wall float8;
        ok boolean; need int; minsec int; reason text := null;
begin
  select * into a from public.skill_attempts where token = p_token and user_id = uid for update;
  if a.token is null or a.day <> private.today() then raise exception 'ungueltig'; end if;
  if a.result is not null then raise exception 'schon_geprueft'; end if;
  r := private.skill_task(a.task);
  need := (r->>'need')::int; minsec := (r->>'min')::int;
  secs := coalesce((p_report->>'seconds')::float8, 0);
  wall := extract(epoch from now() - a.started_at);
  -- Die Aufnahme kann nicht laenger gedauert haben als die Zeit seit dem Start (Serveruhr)
  if secs > wall + 3 then reason := 'zeit'; end if;
  if reason is null and (secs < minsec + 2 or secs > 95) then reason := 'laenge'; end if;
  if reason is null and coalesce((p_report->>'codeHits')::int, 0) < 2 then reason := 'code'; end if;
  if reason is null and coalesce((p_report->>'visible')::float8, 0) < 0.7 then reason := 'sichtbar'; end if;
  if reason is null and (coalesce((p_report->>'active')::float8, 0) < 0.6 or coalesce((p_report->>'movement')::float8, 0) < 0.025) then reason := 'bewegung'; end if;
  if reason is null and r->>'check' = 'flights' and coalesce((p_report->>'flights')::int, 0) < need then reason := 'ball'; end if;
  if reason is null and coalesce((p_report->>'frames')::int, 0) < secs * 3 then reason := 'bilder'; end if;
  ok := reason is null;
  update public.skill_attempts set result = p_report, approved = ok where token = p_token;
  if ok then
    update public.user_state set skill_day = private.today(), packs = least(packs + 1, 99), bonus_xp = bonus_xp + 3, updated_at = now()
     where user_id = uid and (skill_day is distinct from private.today());
  end if;
  return jsonb_build_object('approved', ok, 'reason', reason, 'state', private.state_json(uid));
end $$;

-- Die alte, einfache Belohnung gibt es nicht mehr
drop function if exists public.skill_claim(int);

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.skill_start(), public.skill_info(), public.skill_finish(uuid, jsonb) from public, anon;
grant execute on function public.skill_start(), public.skill_info(), public.skill_finish(uuid, jsonb) to authenticated;

-- Zuruecksetzen raeumt auch Versuche auf
create or replace function public.admin_reset_all(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); n int;
begin
  if p_confirm is distinct from 'ALLES ZURÜCKSETZEN' then raise exception 'bestaetigung_falsch'; end if;
  select count(*) into n from public.user_state;
  delete from public.trades;
  delete from public.quiz_attempts;
  delete from public.skill_attempts;
  delete from public.user_stickers;
  delete from public.user_state;
  delete from public.one_of_one;
  delete from public.feed;
  update public.codes set uses = 0;
  perform private.log('alles_zurueckgesetzt', null, jsonb_build_object('konten', n));
  return jsonb_build_object('ok', true, 'konten', n);
end $$;
