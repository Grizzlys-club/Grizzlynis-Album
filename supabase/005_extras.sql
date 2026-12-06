-- =====================================================================
--  005: Extras
--   * Holo-Teamfotos (165-175): werden UEBER das echte Teamfoto geklebt
--   * 1-von-1-Karte (176): nur EINE Person im ganzen Club kann sie je ziehen
--   * Legenden (190-198): Trainer und Ehemalige als Ikonen-Karten
--   * Event-Sticker (180-188): nur waehrend des Events (Weihnachten, Ostern, Saisonfinale)
--   * Tagesbelohnung: alle 7 Tage in Folge ein Spezial-Paeckli (garantiert Spezial-Sticker)
--   * Skill-Challenge im Browser: 1x pro Tag +1 Paeckli
--   * Live-Tauschboerse und Club-News
--  Namen stehen NICHT hier (nur in 005_extras_PRIVAT.sql).
-- =====================================================================

alter table public.stickers drop constraint if exists stickers_id_check;
alter table public.stickers add constraint stickers_id_check check (id between 1 and 299);
alter table public.stickers drop constraint if exists stickers_kind_check;
alter table public.stickers add constraint stickers_kind_check check (kind in
  ('logo','category','teamLogo','teamPhoto','coaches','player','club','gold','fizzy','holo','oneofone','event','legend'));
alter table public.stickers add column if not exists base_id int;      -- Holo: welches echte Feld es ueberklebt
alter table public.stickers add column if not exists event_id text;    -- Event-Sticker: zu welchem Event

create table if not exists public.events (
  id     text primary key,
  title  text not null,
  starts date not null,
  ends   date not null
);
alter table public.events enable row level security;
drop policy if exists "Events nur freigegeben" on public.events;
create policy "Events nur freigegeben" on public.events for select to authenticated using (private.is_approved());
grant select on public.events to authenticated;

insert into public.events (id, title, starts, ends) values
  ('weihnachten', 'Weihnachten', '2026-12-01', '2026-12-31'),
  ('ostern',      'Ostern',      '2027-03-22', '2027-04-05'),
  ('finale',      'Saisonfinale','2027-05-20', '2027-06-15')
on conflict (id) do update set title = excluded.title, starts = excluded.starts, ends = excluded.ends;

-- Holo- und Event-Sticker enthalten keine Namen und duerfen hier stehen
insert into public.stickers (id, kind, caption, landscape, has_image, base_id, event_id) values
  (165, 'holo', 'Holo U9 Fällandä', true, true, 7, null),
  (166, 'holo', 'Holo U9 Schwerzi', true, true, 21, null),
  (167, 'holo', 'Holo U9 Volki', true, true, 35, null),
  (168, 'holo', 'Holo U11 Fällandä', true, true, 48, null),
  (169, 'holo', 'Holo U11 Schwerzi', true, true, 64, null),
  (170, 'holo', 'Holo U13 Fällandä', true, true, 79, null),
  (171, 'holo', 'Holo U13 Schwerzi', true, true, 93, null),
  (172, 'holo', 'Holo U16 Fällandä', true, true, 110, null),
  (173, 'holo', 'Holo U16 Schwerzi', true, true, 125, null),
  (174, 'holo', 'Holo Team U18', true, true, 150, null),
  (175, 'holo', 'Holo Team Herren', true, true, 151, null),
  (180, 'event', 'Weihnachts-Grizzly', false, true, null, 'weihnachten'),
  (181, 'event', 'Winter-Team', false, true, null, 'weihnachten'),
  (182, 'event', 'Frohe Festtage', false, true, null, 'weihnachten'),
  (183, 'event', 'Oster-Grizzly', false, true, null, 'ostern'),
  (184, 'event', 'Oster-Team', false, true, null, 'ostern'),
  (185, 'event', 'Goldenes Ei', false, true, null, 'ostern'),
  (186, 'event', 'Finale-Grizzly', false, true, null, 'finale'),
  (187, 'event', 'Final-Team', false, true, null, 'finale'),
  (188, 'event', 'Meister-Pokal', false, true, null, 'finale')
on conflict (id) do update set kind = excluded.kind, caption = excluded.caption, landscape = excluded.landscape,
  has_image = excluded.has_image, base_id = excluded.base_id, event_id = excluded.event_id;

-- Wer hat die 1-von-1-Karte?  (genau eine Zeile pro Karte, nie zwei Besitzer)
create table if not exists public.one_of_one (
  sticker_id int primary key references public.stickers(id),
  owner      uuid not null references public.profiles(id) on delete cascade,
  found_at   timestamptz not null default now()
);
alter table public.one_of_one enable row level security;   -- nur ueber Funktionen lesbar

-- Club-News (wer hat etwas Seltenes gezogen)
create table if not exists public.feed (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind    text not null,
  sticker int
);
alter table public.feed enable row level security;         -- nur ueber Funktionen lesbar
create index if not exists feed_at_idx on public.feed(at desc);

alter table public.user_state add column if not exists special_packs int not null default 0;
alter table public.user_state add column if not exists skill_day date;
alter table public.user_state drop constraint if exists user_state_special_packs_check;
alter table public.user_state add constraint user_state_special_packs_check check (special_packs between 0 and 20);

-- ---------------------------------------------------------------------
create or replace function private.active_event() returns text
language sql stable security definer set search_path = '' as $$
  select id from public.events where private.today() between starts and ends order by starts limit 1
$$;

-- Spezial-Pool: Gold/Fizzy je 4, Holo je 3, Fizzy Trio 1
create or replace function private.random_special() returns int
language sql volatile set search_path = '' as $$
  select id from (
    select k.id, case when k.id = 159 then 1 when k.kind in ('holo', 'legend') then 2 else 4 end as w
    from public.stickers k where k.kind in ('gold', 'fizzy', 'holo', 'legend') and k.has_image
  ) s
  order by -ln(1 - random()) / s.w
  limit 1
$$;

-- 1-von-1: nur wenn noch niemand sie hat. Gibt die Nummer zurueck, wenn der Glueckstreffer klappt.
create or replace function private.try_one_of_one(uid uuid, chance float8) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare k int;
begin
  select s.id into k from public.stickers s
   where s.kind = 'oneofone' and s.has_image and not exists (select 1 from public.one_of_one o where o.sticker_id = s.id)
   order by random() limit 1;
  if k is null or random() >= chance then return null; end if;
  begin
    insert into public.one_of_one(sticker_id, owner) values (k, uid);
  exception when unique_violation then return null;   -- gleichzeitig jemand anderes: Pech
  end;
  insert into public.feed(user_id, kind, sticker) values (uid, 'oneofone', k);
  return k;
end $$;

create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare special int; ev int; ev_id text := private.active_event(); sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int;
begin
  special := private.try_one_of_one(uid, case when guaranteed then 1.0 / 150 else 1.0 / 400 end);
  if special is null and (guaranteed or random() < 1.0 / 25) then special := private.random_special(); end if;
  if ev_id is not null and random() < (case when guaranteed then 0.5 else 1.0 / 8 end) then
    select id into ev from public.stickers where event_id = ev_id order by random() limit 1;
  end if;
  if special is not null and special <> 176 and exists (select 1 from public.stickers where id = special and kind in ('gold','fizzy','legend')) then
    insert into public.feed(user_id, kind, sticker) values (uid, 'special', special);
  end if;
  for i in 0..4 loop
    sid := case when i = 4 and special is not null then special
                when i = 3 and ev is not null then ev
                else 1 + floor(random() * 151)::int end;
    select count into was from public.user_stickers where user_id = uid and sticker_id = sid;
    cards := cards || jsonb_build_object('id', sid, 'isNew', coalesce(was, 0) = 0 and not (sid = any(seen)));
    seen := seen || sid;
    insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end loop;
  return cards;
end $$;

create or replace function public.open_pack() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; cards jsonb;
begin
  s := private.daily(uid);
  if s.packs < 1 then raise exception 'keine_paeckli'; end if;
  update public.user_state set packs = packs - 1, opened = opened + 1, updated_at = now() where user_id = uid;
  cards := private.deal(uid, false);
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
  return jsonb_build_object('cards', cards, 'state', private.state_json(uid));
end $$;

-- Tagesbelohnung: wie bisher 3 Paeckli pro Tag; jeder 7. Tag in Folge zusaetzlich ein Spezial-Paeckli
create or replace function private.daily(uid uuid) returns public.user_state
language plpgsql security definer set search_path = '' as $$
declare s public.user_state; d date := private.today(); first boolean; msg text; st int; pk int; sp int;
begin
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  select * into s from public.user_state where user_id = uid for update;
  if s.last_day is distinct from d then
    first := s.last_day is null;
    st := case when s.last_day = d - 1 then s.streak + 1 else 1 end;
    pk := greatest(s.packs, least(s.packs + 3, 9));
    sp := s.special_packs;
    msg := format('Tag %s in Folge: 3 neue Gratis-Päckli!', st);
    if st % 7 = 0 then
      sp := least(sp + 1, 20);
      msg := msg || ' 7 Tage in Folge: du bekommst ein SPEZIAL-PÄCKLI!';
    end if;
    update public.user_state set packs = pk, special_packs = sp, streak = st, last_day = d,
      message = case when first then null else msg end, updated_at = now()
    where user_id = uid returning * into s;
  end if;
  return s;
end $$;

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
    'today', private.today()
  )
  from public.user_state s where s.user_id = uid
$$;

-- Skill-Challenge: einmal pro Tag +1 Paeckli (die Pruefung passiert auf dem Geraet, das Video verlaesst es nie)
create or replace function public.skill_claim(p_task int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state;
begin
  if p_task not between 0 and 20 then raise exception 'ungueltig'; end if;
  s := private.daily(uid);
  if s.skill_day = private.today() then raise exception 'heute_schon_skill'; end if;
  update public.user_state set skill_day = private.today(), packs = least(packs + 1, 99), bonus_xp = bonus_xp + 3, updated_at = now()
   where user_id = uid;
  return private.state_json(uid);
end $$;

-- Live-Tauschboerse: wer hat doppelt, was mir fehlt, und umgekehrt
create or replace function public.trade_market() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(z order by z.score desc, z.name) from (
    select p.id, p.display_name as name, p.team,
      coalesce((select jsonb_agg(a.sticker_id order by a.sticker_id) from public.user_stickers a
         where a.user_id = p.id and a.count >= 2 and a.sticker_id <= 151
           and not exists (select 1 from public.user_stickers m where m.user_id = uid and m.sticker_id = a.sticker_id and m.count > 0)), '[]') as they_have,
      coalesce((select jsonb_agg(b.sticker_id order by b.sticker_id) from public.user_stickers b
         where b.user_id = uid and b.count >= 2 and b.sticker_id <= 151
           and not exists (select 1 from public.user_stickers m where m.user_id = p.id and m.sticker_id = b.sticker_id and m.count > 0)), '[]') as i_have,
      least(
        (select count(*) from public.user_stickers a where a.user_id = p.id and a.count >= 2 and a.sticker_id <= 151
           and not exists (select 1 from public.user_stickers m where m.user_id = uid and m.sticker_id = a.sticker_id and m.count > 0)),
        (select count(*) from public.user_stickers b where b.user_id = uid and b.count >= 2 and b.sticker_id <= 151
           and not exists (select 1 from public.user_stickers m where m.user_id = p.id and m.sticker_id = b.sticker_id and m.count > 0))
      ) * 100 + (select count(*) from public.user_stickers a where a.user_id = p.id and a.count >= 2 and a.sticker_id <= 151
           and not exists (select 1 from public.user_stickers m where m.user_id = uid and m.sticker_id = a.sticker_id and m.count > 0)) as score
    from public.profiles p
    where p.status = 'approved' and p.id <> uid
    limit 60) z where jsonb_array_length(z.they_have) > 0 or jsonb_array_length(z.i_have) > 0), '[]'::jsonb);
end $$;

-- Club-News: die letzten seltenen Zuege
create or replace function public.club_news() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('at', f.at, 'name', p.display_name, 'kind', f.kind, 'sticker', f.sticker,
                     'me', f.user_id = uid) order by f.at desc)
    from (select * from public.feed order by at desc limit 25) f
    join public.profiles p on p.id = f.user_id and p.status = 'approved'), '[]'::jsonb);
end $$;

-- Einkleben: Holo nur, wenn man es hat; alles andere wie bisher
create or replace function public.paste_stickers(p_ids int[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if coalesce(array_length(p_ids, 1), 0) > 300 then raise exception 'zu_viele'; end if;
  update public.user_stickers set pasted = true
  where user_id = uid and sticker_id = any(p_ids) and count > 0;
  return private.state_json(uid);
end $$;

-- Alles zuruecksetzen: jetzt inkl. 1-von-1 und News
create or replace function public.admin_reset_all(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); n int;
begin
  if p_confirm is distinct from 'ALLES ZURÜCKSETZEN' then raise exception 'bestaetigung_falsch'; end if;
  select count(*) into n from public.user_state;
  delete from public.trades;
  delete from public.quiz_attempts;
  delete from public.user_stickers;
  delete from public.user_state;
  delete from public.one_of_one;
  delete from public.feed;
  update public.codes set uses = 0;
  perform private.log('alles_zurueckgesetzt', null, jsonb_build_object('konten', n));
  return jsonb_build_object('ok', true, 'konten', n);
end $$;

-- Rechte wie immer: interne Funktionen gesperrt, nur die oeffentlichen fuer angemeldete
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.open_special_pack(), public.skill_claim(int), public.trade_market(), public.club_news() from public, anon;
grant execute on function public.open_special_pack(), public.skill_claim(int), public.trade_market(), public.club_news() to authenticated;
