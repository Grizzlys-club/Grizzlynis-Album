-- 030: Echte Vereinslogos bei den Tipps, Spielplan viel öfter abgeglichen (neue Matches, Playoffs, Verschiebungen, Absagen)
create or replace function private.patch(f regprocedure, alt text, neu text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_catalog.pg_get_functiondef(f);
begin
  if position(neu in d) > 0 then return; end if;
  if position(alt in d) = 0 then raise exception 'Stelle fehlt in %: %', f, alt; end if;
  execute replace(d, alt, neu);
end $$;
alter table public.matches add column if not exists logo text, add column if not exists gone timestamptz;
alter table private.besj_comps add column if not exists seen timestamptz not null default now();
/** Logo der Vereinsseite: «Zürich Oberland Pumas III» → zurich-oberland-pumas.webp. Fehlt das Bild, zeigt die App den Anfangsbuchstaben. */
create or replace function private.club_logo(t text) returns text language sql immutable set search_path = '' as $$
  select 'https://www.grizzlys.club/vereinslogos/' || nullif(btrim(regexp_replace(regexp_replace(translate(lower(btrim(t)), 'äöüàáâéèêëîïôóûùúç', 'aouaaaeeeeiioouuuc'), '\s+(i|ii|iii|iv|v|vi)$', ''), '[^a-z0-9]+', '-', 'g'), '-'), '') || '.webp' $$;
revoke execute on function private.club_logo(text) from public, anon, authenticated;

-- U18/Herren: Match wieder da → sichtbar; aus dem Spielplan verschwunden → ausgeblendet (Tipps bleiben erhalten)
select private.patch('private.import_su(jsonb)', 'do update set opponent = excluded.opponent', 'do update set gone = null, opponent = excluded.opponent');
select private.patch('private.import_su(jsonb)', E'    end loop;\n  end loop;\n  return n;', E'    end loop;\n    update public.matches m set gone = now() where m.src = ''su'' and m.team = tm and m.us is null and m.gone is null and m.kickoff > now() and not exists (select 1 from jsonb_array_elements(coalesce(a->''naechste'', ''[]'') || coalesce(a->''letzte'', ''[]'')) x where ''su:'' || (x->>''id'') = m.ext)\n      and m.kickoff < (select max(y.kickoff) from public.matches y join jsonb_array_elements(coalesce(a->''naechste'', ''[]'')) x on y.ext = ''su:'' || (x->>''id''));\n  end loop;\n  return n;');
-- BESJ: Logo des Gegners mitnehmen, gleiche Regel für verschwundene Spiele
select private.patch('private.import_besj(int, jsonb)', 'opponent, home, place, kickoff) values', 'opponent, home, place, kickoff, logo) values');
select private.patch('private.import_besj(int, jsonb)', 'h, '''', k)', 'h, '''', k, case when (g->(case when h then ''gast'' else ''heim'' end)->>''logo'') ~ ''^/vereinslogos/[A-Za-z0-9._-]{1,120}$'' then ''https://besjliga.ch'' || (g->(case when h then ''gast'' else ''heim'' end)->>''logo'') end)');
select private.patch('private.import_besj(int, jsonb)', 'do update set team = excluded.team', 'do update set gone = null, logo = coalesce(excluded.logo, public.matches.logo), team = excluded.team');
select private.patch('private.import_besj(int, jsonb)', 'end loop; return n;', 'end loop;
  update public.matches m set gone = now() where m.src = ''besj'' and m.comp = cid and m.us is null and m.gone is null and m.kickoff > now() and not exists (select 1 from jsonb_array_elements(coalesce(j->''naechste'', ''[]'') || coalesce(j->''ergebnisse'', ''[]'')) x where ''besj:'' || (x->>''id'') = m.ext)
    and m.kickoff < (select max(y.kickoff) from public.matches y join jsonb_array_elements(coalesce(j->''naechste'', ''[]'')) x on y.ext = ''besj:'' || (x->>''id''));
  return n;');
-- Neue Wettbewerbe (Playoffs, Finalrunden) gelten, sobald die Liga sie aufführt, egal wie sie heissen
select private.patch('private.import_besj_comps(jsonb)', 'do update set name = excluded.name', 'do update set seen = now(), name = excluded.name');
select private.patch('private.match_tick()', 'where b.name like saison || ''%'' and (', 'where b.seen > now() - interval ''3 days'' and (');
-- Takt: U18/Herren alle 15 Min. (nach einem Match alle 5), Wettbewerbe alle 2 Std., BESJ-Spielpläne alle 2 Std. (am Spieltag alle 10 Min.)
select private.patch('private.match_tick()', 'case when wait then interval ''10 minutes'' else interval ''60 minutes'' end', 'case when wait then interval ''4 minutes'' else interval ''14 minutes'' end');
select private.patch('private.match_tick()', 'last_try < now() - interval ''12 hours'' from', 'last_try < now() - interval ''2 hours'' from');
select private.patch('private.match_tick()', 'then interval ''2 hours'' else interval ''10 hours'' end', 'then interval ''1 hour'' else interval ''2 hours'' end');

-- Anzeige
select private.patch('private.match_json(public.matches, uuid)', '''opponent'', m.opponent,', '''opponent'', m.opponent, ''logo'', coalesce(m.logo, case when m.src <> ''besj'' then private.club_logo(m.opponent) end),');
select private.patch('public.tips_state()', 'where src <> ''besj'' and us is null and kickoff', 'where src <> ''besj'' and gone is null and us is null and kickoff');
select private.patch('public.tips_state()', 'where src = ''besj'' and us is null and kickoff > now()', 'where src = ''besj'' and gone is null and us is null and kickoff > now()');
select private.patch('public.tips_state()', 'where m.src = ''besj'' and (m.kickoff', 'where m.src = ''besj'' and m.gone is null and (m.kickoff');
select private.patch('private.tip_reminder()', 'where src <> ''besj'' and us is null', 'where src <> ''besj'' and gone is null and us is null');
select private.patch('private.state_json(uuid)', 'where m.src <> ''besj'' and m.us is null and m.kickoff between', 'where m.src <> ''besj'' and m.gone is null and m.us is null and m.kickoff between');
drop function private.patch(regprocedure, text, text);
update private.besj_comps set last_try = null; update private.sync_state set last_try = null;                              -- Logos gleich beim nächsten Durchlauf holen
select 'ok' as status, (select count(*) from public.matches) as matches, private.club_logo('Zürich Oberland Pumas III') as beispiel;
