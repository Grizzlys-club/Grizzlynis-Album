-- =====================================================================
--  008: Spieler-Event-Sticker (Weihnachten 12, alle anderen Events je 6)
--  Name und Foto kommen vom normalen Spieler-Sticker (base_id) - im Repo
--  stehen nur Nummern, keine Namen.
-- =====================================================================
insert into public.stickers (id, kind, caption, landscape, has_image, base_id, event_id, full_name)
select v.id, 'event', b.caption, false, true, v.base, v.ev, b.full_name
from (values (210, 13, 'weihnachten'), (211, 32, 'weihnachten'), (212, 40, 'weihnachten'), (213, 61, 'weihnachten'), (214, 72, 'weihnachten'), (215, 82, 'weihnachten'), (216, 97, 'weihnachten'), (217, 112, 'weihnachten'), (218, 147, 'weihnachten'), (219, 15, 'weihnachten'), (220, 25, 'weihnachten'), (221, 39, 'weihnachten'), (222, 56, 'ostern'), (223, 67, 'ostern'), (224, 91, 'ostern'), (225, 107, 'ostern'), (226, 118, 'ostern'), (227, 145, 'ostern'), (228, 9, 'finale'), (229, 28, 'finale'), (230, 43, 'finale'), (231, 52, 'finale'), (232, 70, 'finale'), (233, 81, 'finale'), (234, 101, 'fasnacht'), (235, 123, 'fasnacht'), (236, 132, 'fasnacht'), (237, 12, 'fasnacht'), (238, 27, 'fasnacht'), (239, 46, 'fasnacht'), (240, 51, 'turnier'), (241, 68, 'turnier'), (242, 83, 'turnier'), (243, 104, 'turnier'), (244, 119, 'turnier'), (245, 148, 'turnier'), (246, 10, 'sommer'), (247, 33, 'sommer'), (248, 41, 'sommer'), (249, 59, 'sommer'), (250, 76, 'sommer'), (251, 87, 'sommer')) v(id, base, ev)
join public.stickers b on b.id = v.base
on conflict (id) do update set kind = excluded.kind, caption = excluded.caption, base_id = excluded.base_id,
  event_id = excluded.event_id, full_name = excluded.full_name, has_image = true, landscape = false;

-- Event-Sticker kommen jetzt oefter (1 von 5 Paeckli, im Spezial-Paeckli 60 %),
-- und solche, die man noch nicht hat, etwas haeufiger.
create or replace function private.deal(uid uuid, guaranteed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare special int; ev int; ev_id text := private.active_event(); sid int; i int;
        seen int[] := '{}'; cards jsonb := '[]'; was int;
begin
  special := private.try_one_of_one(uid, case when guaranteed then 1.0 / 150 else 1.0 / 400 end);
  if special is null and (guaranteed or random() < 1.0 / 25) then special := private.random_special(); end if;
  if ev_id is not null and random() < (case when guaranteed then 0.6 else 1.0 / 5 end) then
    select s.id into ev from public.stickers s where s.event_id = ev_id
      order by random() * (case when exists (select 1 from public.user_stickers u where u.user_id = uid and u.sticker_id = s.id) then 2.5 else 1 end) limit 1;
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

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_approved(), private.is_admin() to authenticated;
