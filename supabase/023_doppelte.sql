-- 023: Mehr Doppelte gegen Ende – damit das Album nicht zu schnell voll ist und Tauschen wichtiger wird.
-- Je voller das Album, desto öfter wird ein fehlender Sticker durch einen ersetzt, den man schon hat.
-- dup_chance = Höchstwert in Prozent bei (fast) vollem Album; 0 = wie vorher. Im Admin-Bereich unter «Steuerung» änderbar.
insert into private.app_settings(key, value) values ('dup_chance', '35') on conflict (key) do nothing;
create or replace function private.album_for(uid uuid) returns int language plpgsql volatile security definer set search_path = '' as $$
declare sid int := private.random_album(); have int; total int; alt int;
begin
  if exists (select 1 from public.user_stickers where user_id = uid and sticker_id = sid and count > 0) then return sid; end if;
  select count(*) into have from public.user_stickers u where u.user_id = uid and u.count > 0 and private.is_album(u.sticker_id);
  select count(*) into total from public.stickers k where private.is_album(k.id) and k.has_image;
  if random() < private.num('dup_chance') / 100 * have / greatest(total, 1) then
    select u.sticker_id into alt from public.user_stickers u where u.user_id = uid and u.count > 0 and private.is_album(u.sticker_id) order by random() limit 1;
  end if;
  return coalesce(alt, sid);
end $$;
create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l_id int := private.lucky_id(private.today()); lucky_open boolean; is_lucky boolean := false; special int; sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int; ev_card int := null; forced int[];
begin
  select s.lucky_day is distinct from private.today() into lucky_open from public.user_state s where s.user_id = uid;
  special := private.try_one_of_one(uid, case when guaranteed then 1.0 / 700 else 1.0 / 2000 end);
  if special is null and (guaranteed or random() < 1.0 / 25) then special := private.random_special(); end if;
  if special is not null and special <> 176 and exists (select 1 from public.stickers where id = special and kind in ('gold', 'fizzy', 'legend')) then
    insert into public.feed(user_id, kind, sticker) values (uid, 'special', special);
  end if;
  -- vom Admin festgelegtes nächstes Päckli (einmalig)
  delete from public.next_pack n where n.user_id = uid returning n.ids into forced;
  if random() < 1.0 / 8 then ev_card := private.pick_event_card(uid); end if;
  for i in 0..4 loop
    sid := case when forced is not null and i < coalesce(cardinality(forced), 0) then forced[i + 1]
                when i = 4 and special is not null then special
                when i = 3 and ev_card is not null then ev_card
                when random() < 0.048 then 260 + floor(random() * 12)::int
                else private.album_for(uid) end;
    if not (forced is not null and i < coalesce(cardinality(forced), 0)) and private.is_album(sid) and random() < 1.0 / 60 and exists (select 1 from public.stickers k where k.id = 1000 + sid and k.kind = 'goldv') then
      sid := 1000 + sid;
    end if;
    select count into was from public.user_stickers where user_id = uid and sticker_id = sid;
    is_lucky := coalesce(lucky_open, false) and sid = l_id;
    if is_lucky then
      lucky_open := false;
      update public.user_state set bonus_xp = bonus_xp + 150, lucky_day = private.today() where user_id = uid;
    end if;
    cards := cards || jsonb_build_object('id', sid, 'isNew', coalesce(was, 0) = 0 and not (sid = any(seen)), 'lucky', is_lucky);
    seen := seen || sid;
    insert into public.user_stickers(user_id, sticker_id, count) values (uid, sid, 1)
      on conflict (user_id, sticker_id) do update set count = public.user_stickers.count + 1;
  end loop;
  return cards;
end $$;

create or replace function public.admin_set(p_key text, p_value text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.require_admin(); lo numeric; hi numeric;
begin
  if p_key in ('market_on', 'fusion_on', 'shop_on') then
    if p_value not in ('true', 'false') then raise exception 'ungueltig'; end if;
  else
    select a, b into lo, hi from (values ('coin_rate', 0, 5), ('market_fee', 0, 50), ('market_max', 1, 50), ('market_min_price', 1, 1000), ('market_max_price', 10, 20000), ('game_rounds', 0, 20), ('game_coins', 0, 500), ('deal_percent', 0, 90), ('fusion_coins', 0, 500), ('dup_chance', 0, 80)) v(k, a, b) where k = p_key;
    if lo is null or p_value !~ '^[0-9]+(\.[0-9]+)?$' or p_value::numeric < lo or p_value::numeric > hi then raise exception 'ungueltig'; end if;
  end if;
  update private.app_settings set value = p_value::jsonb, updated_at = now() where key = p_key;
  perform private.log('einstellung', me, jsonb_build_object('was', p_key, 'neu', p_value));
  return public.admin_v2();
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
revoke execute on function public.admin_set(text, text) from public, anon; grant execute on function public.admin_set(text, text) to authenticated;
select 'ok' as status, value as hoechstens_prozent from private.app_settings where key = 'dup_chance';
