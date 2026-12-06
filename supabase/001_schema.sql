-- =====================================================================
--  Grizzlys Stickeralbum – Datenbank und Sicherheitsregeln
--  Im Supabase «SQL Editor» einmal komplett ausfuehren.
--
--  Grundsaetze:
--  * Niemand sieht Bilder oder Namen, bevor der Admin ihn freigibt.
--  * Clients duerfen KEINE Tabelle direkt aendern. Alles laeuft ueber
--    gepruefte Funktionen (RPC), die zuerst den Status pruefen.
--  * Admin-Aktionen gehen nur mit Zwei-Faktor-Anmeldung (aal2).
--  * Jede Admin-Aktion wird protokolliert.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  Privates Schema: nicht ueber die API erreichbar
-- ---------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;   -- nur fuer die Policies

create table if not exists private.admin_emails (email text primary key);
insert into private.admin_emails values ('barutti52@outlook.com') on conflict do nothing;

-- ---------------------------------------------------------------------
--  Tabellen
-- ---------------------------------------------------------------------
do $$ begin
  create type public.access_status as enum ('pending', 'approved', 'blocked');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text not null default '',
  display_name text not null default '' check (char_length(display_name) <= 40),
  team         text not null default '' check (char_length(team) <= 40),
  relation     text not null default '' check (relation in ('', 'spieler', 'eltern', 'trainer', 'andere')),
  note         text not null default '' check (char_length(note) <= 300),
  status       public.access_status not null default 'pending',
  is_admin     boolean not null default false,
  requested_at timestamptz,
  decided_at   timestamptz,
  decided_by   uuid,
  created_at   timestamptz not null default now()
);

-- Album-Bereiche (Teams). Keine Personendaten.
create table if not exists public.sections (
  idx      int primary key,
  id       text unique not null,
  title    text not null,
  first_no int not null,
  last_no  int not null
);

-- Sticker-Katalog. Die Beschriftungen (Namen) kommen aus der separaten,
-- privaten Datei 002_stickers_PRIVAT.sql und liegen NIE im Repo.
create table if not exists public.stickers (
  id        int primary key check (id between 1 and 159),
  kind      text not null check (kind in ('logo','category','teamLogo','teamPhoto','coaches','player','club','gold','fizzy')),
  caption   text not null default '',
  landscape boolean not null default false,
  has_image boolean not null default true
);

create table if not exists public.user_state (
  user_id      uuid primary key references public.profiles(id) on delete cascade,
  packs        int not null default 0 check (packs between 0 and 99),
  last_day     date,
  streak       int not null default 0,
  opened       int not null default 0,
  team         int not null default 0 check (team between 0 and 10),
  quiz_day     date,
  wheel_day    date,
  bonus_xp     int not null default 0,
  dream_team   int[] not null default '{0,0,0,0,0,0}',
  claimed      text[] not null default '{}',
  redeemed     text[] not null default '{}',
  message      text,
  updated_at   timestamptz not null default now()
);

create table if not exists public.user_stickers (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  sticker_id int not null references public.stickers(id),
  count      int not null default 0 check (count >= 0),
  pasted     boolean not null default false,
  primary key (user_id, sticker_id)
);

create table if not exists public.codes (
  code      text primary key check (code = upper(code) and char_length(code) between 4 and 30),
  packs     int not null check (packs between 1 and 10),
  active    boolean not null default true,
  max_uses  int,
  uses      int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_bank (
  id      serial primary key,
  text    text not null,
  options text[] not null,
  answer  int not null
);

create table if not exists public.quiz_attempts (
  user_id   uuid not null references public.profiles(id) on delete cascade,
  day       date not null,
  questions jsonb not null,           -- mit Loesungen, verlaesst den Server nie
  answers   int[] not null default '{}',
  correct   int not null default 0,
  finished  boolean not null default false,
  primary key (user_id, day)
);

create table if not exists public.trades (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null references public.profiles(id) on delete cascade,
  to_user    uuid not null references public.profiles(id) on delete cascade,
  give       int not null references public.stickers(id),
  want       int not null references public.stickers(id),
  status     text not null default 'offen' check (status in ('offen','angenommen','abgelehnt','zurueckgezogen','ungueltig')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists trades_to_idx on public.trades(to_user, status);
create index if not exists trades_from_idx on public.trades(from_user, status);

create table if not exists public.audit_log (
  id     bigserial primary key,
  at     timestamptz not null default now(),
  actor  uuid,
  action text not null,
  target uuid,
  detail jsonb
);

-- ---------------------------------------------------------------------
--  Zugriff: zuerst ALLES sperren, dann gezielt freigeben
-- ---------------------------------------------------------------------
alter table public.profiles      enable row level security;
alter table public.sections      enable row level security;
alter table public.stickers      enable row level security;
alter table public.user_state    enable row level security;
alter table public.user_stickers enable row level security;
alter table public.codes         enable row level security;
alter table public.quiz_bank     enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.trades        enable row level security;
alter table public.audit_log     enable row level security;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------------
--  Hilfsfunktionen (privat)
-- ---------------------------------------------------------------------
create or replace function private.today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Zurich')::date
$$;

create or replace function private.is_approved() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'approved'
  )
$$;

-- Admin = als Admin markiert, freigegeben UND mit zweitem Faktor angemeldet.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin and status = 'approved'
  )
$$;

create or replace function private.require_approved() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'nicht_angemeldet' using errcode = '42501'; end if;
  if not private.is_approved() then raise exception 'nicht_freigegeben' using errcode = '42501'; end if;
  return auth.uid();
end $$;

create or replace function private.require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'nicht_angemeldet' using errcode = '42501'; end if;
  if not private.is_admin() then raise exception 'kein_admin_oder_2fa_fehlt' using errcode = '42501'; end if;
  return auth.uid();
end $$;

revoke all on all functions in schema private from public, anon;
grant execute on function private.is_approved(), private.is_admin() to authenticated;

-- ---------------------------------------------------------------------
--  Lese-Regeln (nur diese Tabellen sind ueberhaupt lesbar)
-- ---------------------------------------------------------------------
grant select on public.profiles to authenticated;
drop policy if exists "eigenes Profil lesen" on public.profiles;
create policy "eigenes Profil lesen" on public.profiles
  for select to authenticated using (id = auth.uid());

grant select on public.stickers to authenticated;
drop policy if exists "Katalog nur freigegeben" on public.stickers;
create policy "Katalog nur freigegeben" on public.stickers
  for select to authenticated using (private.is_approved());

grant select on public.sections to authenticated;
drop policy if exists "Bereiche nur freigegeben" on public.sections;
create policy "Bereiche nur freigegeben" on public.sections
  for select to authenticated using (private.is_approved());

-- ---------------------------------------------------------------------
--  Neues Konto -> Profil mit Status «pending»
-- ---------------------------------------------------------------------
create or replace function private.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare admin boolean;
begin
  admin := exists (select 1 from private.admin_emails a where lower(a.email) = lower(new.email));
  insert into public.profiles (id, email, status, is_admin, display_name, requested_at, decided_at)
  values (new.id, coalesce(new.email, ''),
          case when admin then 'approved'::public.access_status else 'pending'::public.access_status end,
          admin,
          case when admin then 'Admin' else '' end,
          case when admin then now() end,
          case when admin then now() end)
  on conflict (id) do nothing;
  insert into public.audit_log(actor, action, target, detail)
  values (new.id, 'konto_erstellt', new.id, jsonb_build_object('admin', admin));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.on_new_user();

-- E-Mail-Wechsel nur zur Anzeige nachfuehren. is_admin wird NIE geaendert.
create or replace function private.on_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_email on auth.users;
create trigger on_auth_user_email after update of email on auth.users
  for each row execute function private.on_user_email_change();

-- ---------------------------------------------------------------------
--  Zugang beantragen (nur solange «pending»)
-- ---------------------------------------------------------------------
create or replace function public.request_access(p_name text, p_team text, p_relation text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'nicht_angemeldet' using errcode = '42501'; end if;
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) < 2 or char_length(p_name) > 40 then raise exception 'name_ungueltig'; end if;
  update public.profiles set
    display_name = p_name,
    team = left(btrim(coalesce(p_team, '')), 40),
    relation = case when p_relation in ('spieler','eltern','trainer','andere') then p_relation else 'andere' end,
    note = left(btrim(coalesce(p_note, '')), 300),
    requested_at = now()
  where id = uid and status = 'pending';
  if not found then raise exception 'nicht_moeglich'; end if;
end $$;

-- ---------------------------------------------------------------------
--  Spielstand
-- ---------------------------------------------------------------------
-- Legt den Stand an und verteilt die taeglichen Gratis-Paeckli (wie in der App).
create or replace function private.daily(uid uuid) returns public.user_state
language plpgsql security definer set search_path = '' as $$
declare s public.user_state; d date := private.today(); first boolean; msg text; st int; pk int;
begin
  insert into public.user_state(user_id) values (uid) on conflict do nothing;
  select * into s from public.user_state where user_id = uid for update;
  if s.last_day is distinct from d then
    first := s.last_day is null;
    st := case when s.last_day = d - 1 then s.streak + 1 else 1 end;
    pk := greatest(s.packs, least(s.packs + 3, 9));
    msg := format('Tag %s in Folge: 3 neue Gratis-Päckli!', st);
    if st % 7 = 0 then
      pk := least(pk + 2, 20);
      msg := msg || ' Treue-Bonus für 7 Tage: +2 Päckli!';
    end if;
    update public.user_state set packs = pk, streak = st, last_day = d,
      message = case when first then null else msg end, updated_at = now()
    where user_id = uid returning * into s;
  end if;
  return s;
end $$;

create or replace function private.state_json(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'packs', s.packs, 'streak', s.streak, 'opened', s.opened, 'team', s.team,
    'quizDone', s.quiz_day = private.today(),
    'wheelDone', s.wheel_day = private.today(),
    'bonusXP', s.bonus_xp, 'dreamTeam', to_jsonb(s.dream_team), 'claimed', to_jsonb(s.claimed),
    'stickers', coalesce((select jsonb_agg(jsonb_build_array(u.sticker_id, u.count, u.pasted) order by u.sticker_id)
                          from public.user_stickers u where u.user_id = uid and u.count > 0), '[]'::jsonb),
    'incoming', (select count(*) from public.trades t where t.to_user = uid and t.status = 'offen'),
    'today', private.today()
  )
  from public.user_state s where s.user_id = uid
$$;

create or replace function public.get_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; res jsonb;
begin
  s := private.daily(uid);
  res := private.state_json(uid) || jsonb_build_object('message', s.message);
  if s.message is not null then update public.user_state set message = null where user_id = uid; end if;
  return res;
end $$;

create or replace function private.random_special() returns int
language sql volatile set search_path = '' as $$
  -- 152-158 je Gewicht 4, 159 (Fizzy Trio) Gewicht 1
  select case when r < 28 then 152 + (r / 4) else 159 end
  from (select floor(random() * 29)::int as r) x
$$;

create or replace function public.open_pack() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; special int; sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int;
begin
  s := private.daily(uid);
  if s.packs < 1 then raise exception 'keine_paeckli'; end if;
  update public.user_state set packs = packs - 1, opened = opened + 1, updated_at = now() where user_id = uid;
  special := case when random() < 1.0 / 12 then private.random_special() end;
  for i in 0..4 loop
    sid := case when i = 4 and special is not null then special else 1 + floor(random() * 151)::int end;
    select count into was from public.user_stickers where user_id = uid and sticker_id = sid;
    cards := cards || jsonb_build_object('id', sid, 'isNew', coalesce(was, 0) = 0 and not (sid = any(seen)));
    seen := seen || sid;
    insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end loop;
  return jsonb_build_object('cards', cards, 'state', private.state_json(uid));
end $$;

create or replace function public.paste_stickers(p_ids int[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if coalesce(array_length(p_ids, 1), 0) > 200 then raise exception 'zu_viele'; end if;
  update public.user_stickers set pasted = true
  where user_id = uid and sticker_id = any(p_ids) and count > 0;
  return private.state_json(uid);
end $$;

create or replace function public.set_team(p_team int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  perform private.daily(uid);
  update public.user_state set team = greatest(0, least(10, p_team)) where user_id = uid;
  return private.state_json(uid);
end $$;

create or replace function public.set_dream_team(p_pos int, p_sticker int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); dt int[];
begin
  if p_pos < 0 or p_pos > 5 then raise exception 'position_ungueltig'; end if;
  if p_sticker <> 0 and not exists (
      select 1 from public.user_stickers u join public.stickers k on k.id = u.sticker_id
      where u.user_id = uid and u.sticker_id = p_sticker and u.pasted and k.kind in ('player','gold')) then
    raise exception 'sticker_nicht_eingeklebt';
  end if;
  perform private.daily(uid);
  select dream_team into dt from public.user_state where user_id = uid for update;
  if p_sticker <> 0 then
    dt := array_replace(dt, p_sticker, 0);
  end if;
  dt[p_pos + 1] := p_sticker;
  update public.user_state set dream_team = dt where user_id = uid;
  return private.state_json(uid);
end $$;

-- ---------------------------------------------------------------------
--  Challenges: der Server prueft selbst, ob das Ziel erreicht ist
-- ---------------------------------------------------------------------
create or replace function public.claim_challenge(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; n int; ok boolean := false; reward int;
        sec public.sections;
begin
  s := private.daily(uid);
  if p_id = any(s.claimed) then raise exception 'schon_abgeholt'; end if;
  select count(*) into n from public.user_stickers where user_id = uid and pasted and sticker_id <= 151;
  case p_id
    when 'first-pack' then ok := s.opened >= 1; reward := 1;
    when 'paste-10'   then ok := n >= 10; reward := 2;
    when 'half'       then ok := n >= 76; reward := 5;
    when 'complete'   then ok := n >= 151; reward := 10;
    when 'streak-7'   then ok := s.streak >= 7; reward := 3;
    when 'dream-team' then ok := 0 <> all(s.dream_team); reward := 1;
    when 'team-complete' then
      reward := 3;
      ok := exists (select 1 from public.sections x where x.idx between 1 and 9 and
              (select count(*) from public.user_stickers u where u.user_id = uid and u.pasted
                 and u.sticker_id between x.first_no and x.last_no) = x.last_no - x.first_no + 1);
    else
      if p_id like 'badge-%' then
        select * into sec from public.sections where id = substr(p_id, 7);
        if not found then raise exception 'unbekannt'; end if;
        reward := 1;
        ok := (select count(*) from public.user_stickers u where u.user_id = uid and u.pasted
                 and u.sticker_id between sec.first_no and sec.last_no) = sec.last_no - sec.first_no + 1;
      else
        raise exception 'unbekannt';
      end if;
  end case;
  if not ok then raise exception 'noch_nicht_erreicht'; end if;
  update public.user_state set claimed = claimed || p_id, packs = least(packs + reward, 20) where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('reward', reward);
end $$;

-- ---------------------------------------------------------------------
--  Codes
-- ---------------------------------------------------------------------
create or replace function public.redeem_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); c public.codes; s public.user_state; k text;
begin
  k := upper(btrim(coalesce(p_code, '')));
  if char_length(k) > 30 then raise exception 'ungueltig'; end if;
  s := private.daily(uid);
  select * into c from public.codes where code = k and active for update;
  if not found then raise exception 'ungueltig'; end if;
  if ('code:' || k) = any(s.redeemed) then raise exception 'schon_benutzt'; end if;
  if c.max_uses is not null and c.uses >= c.max_uses then raise exception 'aufgebraucht'; end if;
  update public.codes set uses = uses + 1 where code = k;
  update public.user_state set redeemed = redeemed || ('code:' || k), packs = least(packs + c.packs, 20)
    where user_id = uid;
  return private.state_json(uid) || jsonb_build_object('reward', c.packs);
end $$;

-- ---------------------------------------------------------------------
--  Gluecksrad (einmal pro Tag, der Server zieht)
-- ---------------------------------------------------------------------
create or replace function public.spin_wheel() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; r float; idx int; sid int;
        weights int[] := '{24,18,16,10,14,9,6,3}'; acc int := 0; i int;
begin
  s := private.daily(uid);
  if s.wheel_day = private.today() then raise exception 'heute_schon_gedreht'; end if;
  r := random() * 100;
  for i in 1..8 loop
    acc := acc + weights[i];
    if r < acc then idx := i - 1; exit; end if;
  end loop;
  idx := coalesce(idx, 0);
  update public.user_state set wheel_day = private.today() where user_id = uid;
  case idx
    when 0, 4 then update public.user_state set packs = least(packs + 1, 20) where user_id = uid;
    when 2 then update public.user_state set packs = least(packs + 2, 20) where user_id = uid;
    when 6 then update public.user_state set packs = least(packs + 3, 20) where user_id = uid;
    when 1 then update public.user_state set bonus_xp = bonus_xp + 100 where user_id = uid;
    when 5 then update public.user_state set bonus_xp = bonus_xp + 250 where user_id = uid;
    when 3 then
      select id into sid from public.stickers where kind in ('logo','teamLogo','club') order by random() limit 1;
    when 7 then sid := private.random_special();
  end case;
  if sid is not null then
    insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end if;
  return private.state_json(uid) || jsonb_build_object('index', idx, 'sticker', sid);
end $$;

-- ---------------------------------------------------------------------
--  Tagesquiz: Fragen kommen ohne Loesung, jede Antwort wird sofort
--  auf dem Server geprueft und kann nicht wiederholt werden.
-- ---------------------------------------------------------------------
create or replace function private.shuffle_q(q_text text, opts text[], ans int) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare correct text := opts[ans + 1]; shuffled text[];
begin
  select array_agg(o order by random()) into shuffled from unnest(opts) o;
  return jsonb_build_object('text', q_text, 'options', to_jsonb(shuffled),
                            'answer', array_position(shuffled, correct) - 1);
end $$;

create or replace function private.make_quiz() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare d date := private.today(); qs jsonb := '[]'; b record; p record; p2 record; t public.sections;
        opts text[]; nums int[]; n int; m int;
begin
  -- 3 Wissensfragen: fuer alle am gleichen Tag gleich
  for b in select * from public.quiz_bank order by md5(d::text || id::text) limit 3 loop
    qs := qs || private.shuffle_q(b.text, b.options, b.answer);
  end loop;
  -- Album-Frage 1: In welchem Team spielt …?
  select k.id, k.caption, x.title into p
    from public.stickers k join public.sections x on k.id between x.first_no and x.last_no
   where k.kind = 'player' and x.idx between 1 and 9
     and (select count(*) from public.stickers k2 where k2.caption = k.caption) = 1
   order by random() limit 1;
  if found then
    select array_agg(title) into opts from (
      select title from public.sections where idx between 1 and 9 and title <> p.title order by random() limit 3) z;
    qs := qs || private.shuffle_q('In welchem Team spielt ' || p.caption || '?', p.title || opts, 0);
  end if;
  -- Album-Frage 2: Sticker-Nummer oder Anzahl Sticker eines Teams
  if random() < 0.5 then
    select k.id, k.caption into p2 from public.stickers k
     where k.kind = 'player' and k.id <> coalesce(p.id, 0)
       and (select count(*) from public.stickers k2 where k2.caption = k.caption) = 1
     order by random() limit 1;
    if found then
      nums := array[p2.id];
      while coalesce(array_length(nums, 1), 0) < 4 loop
        n := greatest(1, least(151, p2.id + floor(random() * 25)::int - 12));
        if not (n = any(nums)) then nums := nums || n; end if;
      end loop;
      qs := qs || private.shuffle_q('Welche Sticker-Nummer hat ' || p2.caption || ' im Album?',
                                    (select array_agg(x::text order by o) from unnest(nums) with ordinality u(x, o)), 0);
    end if;
  else
    select * into t from public.sections where idx between 1 and 9 order by random() limit 1;
    n := t.last_no - t.first_no + 1;
    nums := array[n];
    while coalesce(array_length(nums, 1), 0) < 4 loop
      m := n + floor(random() * 9)::int - 4;
      if m > 0 and not (m = any(nums)) then nums := nums || m; end if;
    end loop;
    qs := qs || private.shuffle_q('Wie viele Sticker hat die Seite ' || t.title || '?',
                                  (select array_agg(x::text order by o) from unnest(nums) with ordinality u(x, o)), 0);
  end if;
  -- Reihenfolge mischen
  return (select jsonb_agg(e order by random()) from jsonb_array_elements(qs) e);
end $$;

create or replace function private.quiz_public(a public.quiz_attempts) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'questions', (select jsonb_agg(jsonb_build_object('text', e->>'text', 'options', e->'options') order by i)
                  from jsonb_array_elements(a.questions) with ordinality as q(e, i)),
    'answers', to_jsonb(a.answers),
    'solutions', (select jsonb_agg((e->>'answer')::int order by i)
                  from jsonb_array_elements(a.questions) with ordinality as q(e, i)
                  where i <= coalesce(array_length(a.answers, 1), 0)),
    'correct', a.correct, 'finished', a.finished)
$$;

create or replace function public.get_quiz() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); a public.quiz_attempts; d date := private.today();
begin
  perform private.daily(uid);
  select * into a from public.quiz_attempts where user_id = uid and day = d;
  if not found then
    insert into public.quiz_attempts(user_id, day, questions) values (uid, d, private.make_quiz())
    returning * into a;
  end if;
  return private.quiz_public(a);
end $$;

create or replace function public.answer_quiz(p_index int, p_choice int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); a public.quiz_attempts; d date := private.today();
        sol int; right_ boolean; total int; reward int := 0;
begin
  select * into a from public.quiz_attempts where user_id = uid and day = d for update;
  if not found or a.finished then raise exception 'kein_quiz'; end if;
  if p_index <> coalesce(array_length(a.answers, 1), 0) then raise exception 'falsche_reihenfolge'; end if;
  total := jsonb_array_length(a.questions);
  sol := (a.questions -> p_index ->> 'answer')::int;
  right_ := p_choice = sol;
  update public.quiz_attempts set answers = answers || p_choice,
         correct = correct + case when right_ then 1 else 0 end,
         finished = (p_index + 1 >= total)
   where user_id = uid and day = d returning * into a;
  if a.finished then
    if a.correct >= 4 then reward := 1; end if;
    update public.user_state set quiz_day = d, packs = least(packs + reward, 20) where user_id = uid;
  end if;
  return jsonb_build_object('right', right_, 'solution', sol, 'correct', a.correct,
                            'finished', a.finished, 'reward', reward, 'state', private.state_json(uid));
end $$;

-- ---------------------------------------------------------------------
--  Tauschen mit anderen freigegebenen Mitgliedern
-- ---------------------------------------------------------------------
create or replace function public.trade_partners() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'team', p.team) order by p.display_name)
                   from public.profiles p where p.status = 'approved' and p.id <> uid), '[]'::jsonb);
end $$;

-- Was ein Partner doppelt hat und was ihm fehlt (nur Nummern), damit man passende Angebote machen kann.
create or replace function public.partner_overview(p_partner uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  if not exists (select 1 from public.profiles where id = p_partner and status = 'approved') then
    raise exception 'unbekannt';
  end if;
  return jsonb_build_object(
    'doubles', coalesce((select jsonb_agg(sticker_id order by sticker_id) from public.user_stickers
                         where user_id = p_partner and count >= 2 and sticker_id <= 151), '[]'::jsonb),
    'missing', coalesce((select jsonb_agg(k.id order by k.id) from public.stickers k
                         where k.id <= 151 and not exists (select 1 from public.user_stickers u
                           where u.user_id = p_partner and u.sticker_id = k.id and u.count > 0)), '[]'::jsonb));
end $$;

create or replace function public.create_trade(p_to uuid, p_give int, p_want int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); open_count int;
begin
  if p_to = uid then raise exception 'nicht_mit_dir_selbst'; end if;
  if not exists (select 1 from public.profiles where id = p_to and status = 'approved') then raise exception 'unbekannt'; end if;
  if p_give not between 1 and 151 or p_want not between 1 and 151 or p_give = p_want then raise exception 'sticker_ungueltig'; end if;
  if not exists (select 1 from public.user_stickers where user_id = uid and sticker_id = p_give and count >= 2) then
    raise exception 'kein_doppelter';
  end if;
  select count(*) into open_count from public.trades where from_user = uid and status = 'offen';
  if open_count >= 10 then raise exception 'zu_viele_angebote'; end if;
  insert into public.trades(from_user, to_user, give, want) values (uid, p_to, p_give, p_want);
  return public.my_trades();
end $$;

create or replace function public.my_trades() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', t.id, 'incoming', t.to_user = uid,
      'partner', case when t.to_user = uid then f.display_name else r.display_name end,
      'give', t.give, 'want', t.want, 'status', t.status, 'at', t.created_at) order by t.created_at desc)
    from public.trades t
    join public.profiles f on f.id = t.from_user
    join public.profiles r on r.id = t.to_user
    where (t.from_user = uid or t.to_user = uid) and t.created_at > now() - interval '30 days'), '[]'::jsonb);
end $$;

create or replace function public.respond_trade(p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); t public.trades; a_ok boolean; b_ok boolean;
begin
  select * into t from public.trades where id = p_id and status = 'offen' for update;
  if not found then raise exception 'nicht_gefunden'; end if;
  if t.from_user = uid and not p_accept then
    update public.trades set status = 'zurueckgezogen', decided_at = now() where id = p_id;
    return public.my_trades();
  end if;
  if t.to_user <> uid then raise exception 'nicht_erlaubt' using errcode = '42501'; end if;
  if not p_accept then
    update public.trades set status = 'abgelehnt', decided_at = now() where id = p_id;
    return public.my_trades();
  end if;
  -- beide Zeilen in fester Reihenfolge sperren
  perform 1 from public.user_stickers
    where (user_id, sticker_id) in ((t.from_user, t.give), (t.to_user, t.want))
    order by user_id, sticker_id for update;
  a_ok := exists (select 1 from public.user_stickers where user_id = t.from_user and sticker_id = t.give and count >= 2);
  b_ok := exists (select 1 from public.user_stickers where user_id = t.to_user and sticker_id = t.want and count >= 2);
  if not (a_ok and b_ok) then
    update public.trades set status = 'ungueltig', decided_at = now() where id = p_id;
    raise exception 'nicht_mehr_doppelt';
  end if;
  update public.user_stickers set count = count - 1 where user_id = t.from_user and sticker_id = t.give;
  update public.user_stickers set count = count - 1 where user_id = t.to_user and sticker_id = t.want;
  insert into public.user_stickers(user_id, sticker_id, count) values (t.from_user, t.want, 1)
    on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  insert into public.user_stickers(user_id, sticker_id, count) values (t.to_user, t.give, 1)
    on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  update public.trades set status = 'angenommen', decided_at = now() where id = p_id;
  return public.my_trades();
end $$;

-- ---------------------------------------------------------------------
--  Rangliste (nur Anzeigename und Anzahl)
-- ---------------------------------------------------------------------
create or replace function public.leaderboard() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return coalesce((select jsonb_agg(row_to_json(z) order by z.pasted desc, z.name) from (
    select p.display_name as name, p.team, p.id = uid as me,
           (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.sticker_id <= 151) as pasted,
           (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted and u.sticker_id > 151) as specials
    from public.profiles p where p.status = 'approved'
    order by pasted desc limit 50) z), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------
--  Admin (nur mit 2FA)
-- ---------------------------------------------------------------------
create or replace function private.log(p_action text, p_target uuid, p_detail jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log(actor, action, target, detail) values (auth.uid(), p_action, p_target, p_detail)
$$;

create or replace function public.admin_users() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'email', p.email, 'name', p.display_name, 'team', p.team, 'relation', p.relation,
      'note', p.note, 'status', p.status, 'admin', p.is_admin, 'requested', p.requested_at,
      'created', p.created_at, 'decided', p.decided_at,
      'pasted', (select count(*) from public.user_stickers u where u.user_id = p.id and u.pasted))
    order by (p.status = 'pending') desc, p.requested_at desc nulls last, p.created_at desc)
    from public.profiles p), '[]'::jsonb);
end $$;

create or replace function public.admin_set_status(p_user uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); old public.access_status;
begin
  if p_user = me then raise exception 'nicht_dich_selbst'; end if;
  if p_status not in ('pending','approved','blocked') then raise exception 'status_ungueltig'; end if;
  select status into old from public.profiles where id = p_user and not is_admin for update;
  if not found then raise exception 'nicht_gefunden'; end if;
  update public.profiles set status = p_status::public.access_status, decided_at = now(), decided_by = me
   where id = p_user;
  perform private.log('status', p_user, jsonb_build_object('von', old, 'nach', p_status));
  return public.admin_users();
end $$;

create or replace function public.admin_delete_user(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_admin(); em text;
begin
  if p_user = me then raise exception 'nicht_dich_selbst'; end if;
  select email into em from public.profiles where id = p_user and not is_admin;
  if not found then raise exception 'nicht_gefunden'; end if;
  perform private.log('geloescht', p_user, jsonb_build_object('email', em));
  update public.trades set status = 'ungueltig' where (from_user = p_user or to_user = p_user) and status = 'offen';
  delete from auth.users where id = p_user;
  return public.admin_users();
end $$;

create or replace function public.admin_codes() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at desc) from public.codes c), '[]'::jsonb);
end $$;

create or replace function public.admin_save_code(p_code text, p_packs int, p_active boolean, p_max int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text := upper(btrim(coalesce(p_code, '')));
begin
  perform private.require_admin();
  if k !~ '^[A-Z0-9-]{4,30}$' then raise exception 'code_ungueltig'; end if;
  insert into public.codes(code, packs, active, max_uses) values (k, p_packs, p_active, p_max)
    on conflict (code) do update set packs = excluded.packs, active = excluded.active, max_uses = excluded.max_uses;
  perform private.log('code', null, jsonb_build_object('code', k, 'packs', p_packs, 'aktiv', p_active));
  return public.admin_codes();
end $$;

create or replace function public.admin_log() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('at', l.at, 'action', l.action, 'detail', l.detail,
           'actor', a.email, 'target', t.email) order by l.at desc)
    from (select * from public.audit_log order by at desc limit 200) l
    left join public.profiles a on a.id = l.actor
    left join public.profiles t on t.id = l.target), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------
--  Nur diese Funktionen duerfen angemeldete Nutzer aufrufen.
--  Anonyme Besucher duerfen gar nichts.
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.request_access(text, text, text, text),
  public.get_state(), public.open_pack(), public.paste_stickers(int[]),
  public.set_team(int), public.set_dream_team(int, int), public.claim_challenge(text),
  public.redeem_code(text), public.spin_wheel(), public.get_quiz(), public.answer_quiz(int, int),
  public.trade_partners(), public.partner_overview(uuid), public.create_trade(uuid, int, int),
  public.my_trades(), public.respond_trade(uuid, boolean), public.leaderboard(),
  public.admin_users(), public.admin_set_status(uuid, text), public.admin_delete_user(uuid),
  public.admin_codes(), public.admin_save_code(text, int, boolean, int), public.admin_log()
to authenticated;

-- ---------------------------------------------------------------------
--  Bilderspeicher: privat. Lesen nur freigegeben, schreiben nur Admin mit 2FA.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('album', 'album', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "album lesen nur freigegeben" on storage.objects;
create policy "album lesen nur freigegeben" on storage.objects
  for select to authenticated using (bucket_id = 'album' and private.is_approved());

drop policy if exists "album hochladen nur admin" on storage.objects;
create policy "album hochladen nur admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'album' and private.is_admin());

drop policy if exists "album aendern nur admin" on storage.objects;
create policy "album aendern nur admin" on storage.objects
  for update to authenticated using (bucket_id = 'album' and private.is_admin())
  with check (bucket_id = 'album' and private.is_admin());

drop policy if exists "album loeschen nur admin" on storage.objects;
create policy "album loeschen nur admin" on storage.objects
  for delete to authenticated using (bucket_id = 'album' and private.is_admin());

-- ---------------------------------------------------------------------
--  Album-Bereiche (keine Personendaten)
-- ---------------------------------------------------------------------
insert into public.sections (idx, id, title, first_no, last_no) values
  (0, 'start', 'Start', 1, 5),
  (1, 'u9-faellanda', 'U9 Fällandä', 6, 19),
  (2, 'u9-schwerzi', 'U9 Schwerzi', 20, 33),
  (3, 'u9-volki', 'U9 Volki', 34, 46),
  (4, 'u11-faellanda', 'U11 Fällandä', 47, 62),
  (5, 'u11-schwerzi', 'U11 Schwerzi', 63, 77),
  (6, 'u13-faellanda', 'U13 Fällandä', 78, 91),
  (7, 'u13-schwerzi', 'U13 Schwerzi', 92, 108),
  (8, 'u16-faellanda', 'U16 Fällandä', 109, 123),
  (9, 'u16-schwerzi', 'U16 Schwerzi', 124, 149),
  (10, 'grossfeld', 'Grossfeld', 150, 151)
on conflict (idx) do nothing;

-- ---------------------------------------------------------------------
--  Zum Schluss: interne Hilfsfunktionen fuer ALLE sperren
--  (Postgres erlaubt neue Funktionen standardmaessig jedem).
-- ---------------------------------------------------------------------
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.request_access(text, text, text, text),
  public.get_state(), public.open_pack(), public.paste_stickers(int[]),
  public.set_team(int), public.set_dream_team(int, int), public.claim_challenge(text),
  public.redeem_code(text), public.spin_wheel(), public.get_quiz(), public.answer_quiz(int, int),
  public.trade_partners(), public.partner_overview(uuid), public.create_trade(uuid, int, int),
  public.my_trades(), public.respond_trade(uuid, boolean), public.leaderboard(),
  public.admin_users(), public.admin_set_status(uuid, text), public.admin_delete_user(uuid),
  public.admin_codes(), public.admin_save_code(text, int, boolean, int), public.admin_log()
to authenticated;
