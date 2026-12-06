-- =====================================================================
--  004: Mehr Gold-Sticker, volle Namen fuer Spezial-Sticker,
--       Admin-Knopf «Alles zuruecksetzen».
--  Die NAMEN stehen NICHT hier, sondern nur in der privaten Datei
--  004_specials_PRIVAT.sql (nie im Repo).
-- =====================================================================

-- Platz fuer weitere Spezial-Sticker (160-179)
alter table public.stickers drop constraint if exists stickers_id_check;
alter table public.stickers add constraint stickers_id_check check (id between 1 and 179);

-- Voller Name nur fuer Spezial-Sticker (steht gross auf dem Gold-/Fizzy-Sticker, wie in der App)
alter table public.stickers add column if not exists full_name text;

-- Zufaelliger Spezial-Sticker: alle Gold/Fizzy aus dem Katalog,
-- jeder Gewicht 4, das Fizzy Trio (159) Gewicht 1 (wie in der App).
create or replace function private.random_special() returns int
language sql volatile set search_path = '' as $$
  select id from (
    select k.id, case when k.id = 159 then 1 else 4 end as w
    from public.stickers k where k.kind in ('gold', 'fizzy') and k.has_image
  ) s
  order by -ln(1 - random()) / s.w
  limit 1
$$;

-- Spezial-Sticker seltener: nur noch in ca. 1 von 25 Paeckli
create or replace function public.open_pack() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_approved(); s public.user_state; special int; sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int;
begin
  s := private.daily(uid);
  if s.packs < 1 then raise exception 'keine_paeckli'; end if;
  update public.user_state set packs = packs - 1, opened = opened + 1, updated_at = now() where user_id = uid;
  special := case when random() < 1.0 / 25 then private.random_special() end;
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


-- ---------------------------------------------------------------------
--  Alles zuruecksetzen: alle Sammlungen, Paeckli, Quiz, Tausch -> 0.
--  Konten und Freigaben bleiben. Nur Admin mit 2FA, plus Sicherheitswort.
-- ---------------------------------------------------------------------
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
  update public.codes set uses = 0;
  perform private.log('alles_zurueckgesetzt', null, jsonb_build_object('konten', n));
  return jsonb_build_object('ok', true, 'konten', n);
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.admin_reset_all(text) from public, anon;
grant execute on function public.admin_reset_all(text) to authenticated;
