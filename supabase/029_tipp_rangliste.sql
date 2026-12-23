-- 029: Tipps etwas grosszügiger (genaues Resultat lohnt sich klar am meisten) und Rangliste: ewig und Monat
update private.app_settings s set value = v.neu::jsonb from (values ('tip_exact', '50', '80'), ('tip_diff', '25', '30'), ('tip_trend', '12', '15'), ('tip_besj', '1', '2'), ('tip_besj_cap', '15', '25')) v(k, alt, neu) where s.key = v.k and s.value = v.alt::jsonb;
/** Punkte zählen unabhängig von Coins, Joker und Deckel: genau 10, Differenz 6, Sieger 3, Nachwuchs richtig 1. Bei Gleichstand zählen mehr genaue Tipps. */
create or replace function private.tip_rank(uid uuid, since timestamptz) returns jsonb language sql stable security definer set search_path = '' as $$
  with a as (select t.user_id, m.src <> 'besj' and t.us = m.us and t.them = m.them as exact, sign(t.us - t.them) = sign(m.us - m.them) as ok,
      case when sign(t.us - t.them) <> sign(m.us - m.them) then 0 when m.src = 'besj' then 1 when t.us = m.us and t.them = m.them then 10 when t.us - t.them = m.us - m.them then 6 else 3 end as pts
    from public.tips t join public.matches m on m.id = t.match where m.us is not null and m.kickoff >= since),
  b as (select p.id, p.display_name as name, p.avatar, sum(a.pts)::int as pts, count(*) filter (where a.exact)::int as exact, count(*) filter (where a.ok)::int as ok, count(*)::int as n from a join public.profiles p on p.id = a.user_id and p.status = 'approved' group by p.id),
  c as (select *, rank() over (order by pts desc, exact desc, ok desc) as pos from b)
  select coalesce(jsonb_agg(jsonb_build_object('pos', pos, 'name', name, 'avatar', avatar, 'me', id = uid, 'pts', pts, 'exact', exact, 'ok', ok, 'n', n) order by pos, name), '[]'::jsonb) from c where pts > 0 and (pos <= 50 or id = uid) $$;
create or replace function public.tips_rank() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_approved();
begin
  return jsonb_build_object('ever', private.tip_rank(uid, '-infinity'), 'month', private.tip_rank(uid, date_trunc('month', now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'));
end $$;
revoke execute on function private.tip_rank(uuid, timestamptz) from public, anon, authenticated; revoke execute on function public.tips_rank() from public, anon; grant execute on function public.tips_rank() to authenticated;
select 'ok' as status, (select string_agg(key || '=' || value, ' ') from private.app_settings where key like 'tip%') as tipps;
