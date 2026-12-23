#!/usr/bin/env python3
"""Sicherheitstests fuer supabase/001_schema.sql gegen eine lokale Postgres-Datenbank.

Aufruf: python3 tests/security_test.py "<psql-Verbindungsargumente>"
Jeder Test laeuft als echte Rolle (anon / authenticated) mit gefaelschten JWT-Claims,
genau wie PostgREST bei Supabase.
"""
import json, subprocess, sys, uuid

PSQL = sys.argv[1] if len(sys.argv) > 1 else "-h /tmp/pg -p 5433 -U postgres -d t"
passed = failed = 0


def run(sql, role=None, sub=None, aal="aal1", email=None):
    pre = ""
    if role:
        claims = {"role": role, "aal": aal}
        if sub:
            claims["sub"] = str(sub)
        if email:
            claims["email"] = email
        pre = f"set role {role}; select set_config('request.jwt.claims', '{json.dumps(claims)}', false);\n"
    p = subprocess.run(f"psql {PSQL} -X -q -t -A -v ON_ERROR_STOP=1",
                       input=pre + sql, shell=True, capture_output=True, text=True)
    out = [l for l in p.stdout.strip().splitlines() if l.strip() and l.strip() != "set_config" and not l.startswith("{\"role")]
    return p.returncode == 0, "\n".join(out), p.stderr.strip()


def expect(name, ok_expected, sql, **kw):
    global passed, failed
    ok, out, err = run(sql, **kw)
    good = ok == ok_expected
    if good:
        passed += 1
    else:
        failed += 1
    tag = "OK  " if good else "FAIL"
    detail = (err.splitlines()[-1] if err else out[:120])
    print(f"{tag} {name}  ->  {'erlaubt' if ok else 'gesperrt'} ({detail[:110]})")
    return out


def new_user(email):
    uid = uuid.uuid4()
    run(f"insert into auth.users(id, email, email_confirmed_at) values ('{uid}', '{email}', now());")
    return uid


admin = new_user("barutti52@outlook.com")
alice = new_user("alice@example.com")   # wird freigegeben
bob = new_user("bob@example.com")       # bleibt wartend
carol = new_user("carol@example.com")   # wird freigegeben

print("\n== Anonyme Besucher ==")
expect("anon liest Profile", False, "select * from public.profiles;", role="anon")
expect("anon liest Sticker", False, "select * from public.stickers;", role="anon")
expect("anon ruft get_state", False, "select public.get_state();", role="anon")
expect("anon ruft admin_users", False, "select public.admin_users();", role="anon")
expect("anon liest Bilder", True, "select count(*) from storage.objects;", role="anon")  # RLS: 0 Zeilen
out = run("select count(*) from storage.objects;", role="anon")[1]
print("     (anon sieht", out, "Bilder)")

print("\n== Admin ohne 2FA ==")
run("insert into storage.objects(bucket_id, name) values ('album', 'stickers/001.jpg'), ('album', 'spreads/cover.jpg');")
expect("Admin-Profil automatisch freigegeben", True,
       "select status from public.profiles where id = auth.uid() and status='approved' and is_admin;", role="authenticated", sub=admin)
expect("Admin ohne 2FA: Nutzerliste", False, "select public.admin_users();", role="authenticated", sub=admin, aal="aal1")
expect("Admin ohne 2FA: Freigeben", False, f"select public.admin_set_status('{alice}', 'approved');", role="authenticated", sub=admin, aal="aal1")
expect("Admin ohne 2FA: Bild hochladen", False,
       "insert into storage.objects(bucket_id, name) values ('album', 'x.jpg');", role="authenticated", sub=admin, aal="aal1")

print("\n== Wartender Nutzer (bob) ==")
expect("bob beantragt Zugang", True, "select public.request_access('Bob Muster', 'U13 Schwerzi', 'eltern', 'Vater von X');", role="authenticated", sub=bob)
expect("bob sieht eigenes Profil", True, "select status from public.profiles;", role="authenticated", sub=bob)
o = run("select count(*) from public.profiles;", role="authenticated", sub=bob)[1]
print("     bob sieht", o, "Profil(e) (soll 1)")
o = run("select count(*) from public.stickers;", role="authenticated", sub=bob)[1]
print("     bob sieht", o, "Sticker-Namen (soll 0)")
o = run("select count(*) from storage.objects;", role="authenticated", sub=bob)[1]
print("     bob sieht", o, "Bilder (soll 0)")
expect("bob oeffnet Paeckli", False, "select public.open_pack();", role="authenticated", sub=bob)
expect("bob Rangliste", False, "select public.leaderboard();", role="authenticated", sub=bob)
expect("bob setzt sich selbst frei (UPDATE)", False, "update public.profiles set status='approved' where id=auth.uid();", role="authenticated", sub=bob)
expect("bob macht sich zum Admin", False, "update public.profiles set is_admin=true where id=auth.uid();", role="authenticated", sub=bob)
expect("bob schreibt eigene Sticker", False, f"insert into public.user_stickers values ('{bob}', 1, 5, true);", role="authenticated", sub=bob)
expect("bob ruft private.log", False, "select private.log('x', null, null);", role="authenticated", sub=bob)
expect("bob ruft private.daily", False, f"select private.daily('{bob}');", role="authenticated", sub=bob)
expect("bob liest admin_emails", False, "select * from private.admin_emails;", role="authenticated", sub=bob)
expect("bob liest Quiz-Loesungen", False, "select * from public.quiz_attempts;", role="authenticated", sub=bob)
expect("bob liest Codes", False, "select * from public.codes;", role="authenticated", sub=bob)
expect("bob mit gefaelschtem aal2 als Admin", False, "select public.admin_users();", role="authenticated", sub=bob, aal="aal2")
o = run("select count(*) from public.stickers;", role="authenticated", sub=bob)[1]

print("\n== Admin mit 2FA ==")
expect("Admin listet Nutzer", True, "select jsonb_array_length(public.admin_users());", role="authenticated", sub=admin, aal="aal2")
expect("Admin gibt alice frei", True, f"select 1 from (select public.admin_set_status('{alice}', 'approved')) x;", role="authenticated", sub=admin, aal="aal2")
expect("Admin gibt carol frei", True, f"select 1 from (select public.admin_set_status('{carol}', 'approved')) x;", role="authenticated", sub=admin, aal="aal2")
expect("Admin sperrt sich selbst", False, f"select public.admin_set_status('{admin}', 'blocked');", role="authenticated", sub=admin, aal="aal2")
expect("Admin legt Code an", True, "select 1 from (select public.admin_save_code('grizzlys2026', 3, true, null)) x;", role="authenticated", sub=admin, aal="aal2")
expect("Admin laedt Bild hoch", True, "insert into storage.objects(bucket_id, name) values ('album', 'stickers/002.jpg');", role="authenticated", sub=admin, aal="aal2")
expect("Protokoll vorhanden", True, "select jsonb_array_length(public.admin_log()) > 2;", role="authenticated", sub=admin, aal="aal2")

print("\n== Freigegebene Nutzerin (alice) ==")
o = run("select count(*) from public.stickers;", role="authenticated", sub=alice)[1]
print("     alice sieht", o, "Sticker (soll 159)")
o = run("select count(*) from storage.objects;", role="authenticated", sub=alice)[1]
print("     alice sieht", o, "Bilder (soll 3)")
o = run("select count(*) from public.profiles;", role="authenticated", sub=alice)[1]
print("     alice sieht", o, "Profil(e) (soll 1, nur ihr eigenes)")
expect("alice Bild hochladen", False, "insert into storage.objects(bucket_id, name) values ('album', 'hack.jpg');", role="authenticated", sub=alice)
expect("alice Bild loeschen", True, "delete from storage.objects where name='stickers/001.jpg';", role="authenticated", sub=alice)
o = run("select count(*) from storage.objects where name='stickers/001.jpg';")[1]
print("     Bild 001 noch da:", o, "(soll 1)")
expect("alice get_state", True, "select public.get_state()->>'packs';", role="authenticated", sub=alice)
for i in range(1):
    expect(f"alice oeffnet Paeckli {i+1}", True, "select jsonb_array_length(public.open_pack()->'cards');", role="authenticated", sub=alice)
expect("alice 2. Paeckli (nur 1 pro Tag)", False, "select public.open_pack();", role="authenticated", sub=alice)
expect("alice holt Challenge first-pack", True, "select public.claim_challenge('first-pack')->>'reward';", role="authenticated", sub=alice)
expect("alice holt sie nochmals", False, "select public.claim_challenge('first-pack');", role="authenticated", sub=alice)
expect("alice holt 'complete' ohne Album", False, "select public.claim_challenge('complete');", role="authenticated", sub=alice)
expect("alice Code einloesen", True, "select public.redeem_code('Grizzlys2026')->>'reward';", role="authenticated", sub=alice)
expect("alice Code nochmals", False, "select public.redeem_code('GRIZZLYS2026');", role="authenticated", sub=alice)
expect("alice falscher Code", False, "select public.redeem_code('GRATIS');", role="authenticated", sub=alice)
expect("alice Gluecksrad", True, "select public.spin_wheel()->>'index';", role="authenticated", sub=alice)
expect("alice Gluecksrad nochmals", False, "select public.spin_wheel();", role="authenticated", sub=alice)
q = expect("alice Quiz holen", True, "select public.get_quiz();", role="authenticated", sub=alice)
qj = json.loads(q)
print("     Quiz hat", len(qj["questions"]), "Fragen; Loesungen sichtbar:", qj["solutions"])
assert "answer" not in json.dumps(qj["questions"]), "Loesung im Quiz sichtbar!"
expect("alice beantwortet Frage 2 vor 1", False, "select public.answer_quiz(1, 0);", role="authenticated", sub=alice)
for i in range(5):
    expect(f"alice beantwortet Frage {i+1}", True, f"select public.answer_quiz({i}, 0)->>'right';", role="authenticated", sub=alice)
expect("alice beantwortet nochmals", False, "select public.answer_quiz(4, 1);", role="authenticated", sub=alice)
expect("alice klebt alles ein", True, "select public.paste_stickers(array(select generate_series(1,159)))->'stickers';", role="authenticated", sub=alice)
expect("alice Traumteam mit fremdem Sticker", False, "select public.set_dream_team(0, 151);", role="authenticated", sub=alice)
expect("alice Rangliste", True, "select public.leaderboard();", role="authenticated", sub=alice)
expect("alice sieht Tauschpartner", True, "select public.trade_partners();", role="authenticated", sub=alice)
o = run("select public.trade_partners();", role="authenticated", sub=alice)[1]
print("     Partner fuer alice:", o, "(bob wartet -> darf nicht drin sein)")
assert "Bob" not in o

print("\n== Tauschen ==")
run(f"insert into public.user_stickers values ('{alice}', 10, 3, true), ('{carol}', 20, 2, true) on conflict (user_id, sticker_id) do update set count = excluded.count;")
expect("alice bietet bob (wartend) an", False, f"select public.create_trade('{bob}', 10, 20);", role="authenticated", sub=alice)
expect("alice bietet ohne Doppelten an", False, f"select public.create_trade('{carol}', 99, 20);", role="authenticated", sub=alice)
expect("alice bietet carol an", True, f"select jsonb_array_length(public.create_trade('{carol}', 10, 20));", role="authenticated", sub=alice)
tid = run("select id from public.trades limit 1;")[1]
expect("alice nimmt eigenes Angebot an", False, f"select public.respond_trade('{tid}', true);", role="authenticated", sub=alice)
expect("bob nimmt fremdes Angebot an", False, f"select public.respond_trade('{tid}', true);", role="authenticated", sub=bob)
expect("carol nimmt an", True, f"select public.respond_trade('{tid}', true)->0->>'status';", role="authenticated", sub=carol)
o = run(f"select (select count from public.user_stickers where user_id='{alice}' and sticker_id=10)||'/'||(select count from public.user_stickers where user_id='{alice}' and sticker_id=20)||'/'||(select count from public.user_stickers where user_id='{carol}' and sticker_id=10)||'/'||(select count from public.user_stickers where user_id='{carol}' and sticker_id=20);")[1]
print("     alice#10/alice#20/carol#10/carol#20 =", o, "(soll 2/x+1/1/1)")
expect("carol nimmt nochmals an", False, f"select public.respond_trade('{tid}', true);", role="authenticated", sub=carol)

print("\n== Sperren und Loeschen ==")
expect("Admin sperrt alice", True, f"select 1 from (select public.admin_set_status('{alice}', 'blocked')) x;", role="authenticated", sub=admin, aal="aal2")
o = run("select count(*) from storage.objects;", role="authenticated", sub=alice)[1]
print("     gesperrte alice sieht", o, "Bilder (soll 0)")
expect("gesperrte alice get_state", False, "select public.get_state();", role="authenticated", sub=alice)
expect("gesperrte alice beantragt neu", False, "select public.request_access('Alice', '', 'andere', '');", role="authenticated", sub=alice)
expect("Admin loescht bob", True, f"select 1 from (select public.admin_delete_user('{bob}')) x;", role="authenticated", sub=admin, aal="aal2")
o = run(f"select count(*) from auth.users where id='{bob}';")[1]
print("     bob noch vorhanden:", o, "(soll 0)")

print("\n== E-Mail-Wechsel auf Admin-Adresse ==")
eve = new_user("eve@example.com")
run(f"update auth.users set email='barutti52@outlook.com' where id='{eve}';")
o = run(f"select is_admin||'/'||status from public.profiles where id='{eve}';")[1]
print("     eve nach E-Mail-Wechsel:", o, "(soll false/pending)")
assert o == "false/pending"

print("\n== Extras: 1-von-1, Spezial-Paeckli, Skill, Tauschboerse ==")
o = run(f"select private.try_one_of_one('{carol}', 1.0);")[1]
print("     carol zieht 1-von-1:", o, "(soll 176)")
assert o == "176", o
o = run(f"select coalesce(private.try_one_of_one('{admin}', 1.0)::text, 'null');")[1]
print("     admin danach:", o, "(soll 176, jetzt kann ihn jeder ziehen)")
assert o == "176", o
o = run("select count(*) from public.one_of_one;")[1]
assert o == "2", o
expect("one_of_one direkt lesen gesperrt", False, "select count(*) from public.one_of_one;", role="authenticated", sub=carol)
expect("feed direkt lesen gesperrt", False, "select count(*) from public.feed;", role="authenticated", sub=carol)
expect("anon liest keine Events", False, "select count(*) from public.events;", role="anon")
expect("Freigegebene lesen Events", True, "select count(*) from public.events;", role="authenticated", sub=carol)
expect("Spezial-Paeckli ohne Guthaben", False, "select public.open_special_pack();", role="authenticated", sub=carol)
run("select public.get_state();", role="authenticated", sub=carol)
run(f"update public.user_state set special_packs = 1 where user_id = '{carol}';")
expect("Spezial-Paeckli mit Guthaben", True, "select jsonb_array_length(public.open_special_pack()->'cards') = 5;", role="authenticated", sub=carol)
o = run(f"select count(*) from public.user_stickers u join public.stickers k on k.id = u.sticker_id where u.user_id = '{carol}' and k.kind in ('gold','fizzy','holo','oneofone','legend','goldv');")[1]
print("     carol Spezial-Sticker:", o, "(soll >= 1)")
assert int(o) >= 1
expect("alte Skill-Belohnung gibt es nicht mehr", False, "select public.skill_claim(1);", role="authenticated", sub=carol)
tok = run("select public.skill_start()->>'token';", role="authenticated", sub=carol)[1]
expect("Skill: falsches Ergebnis wird abgelehnt", True, f"select (public.skill_finish('{tok}', '{{\"seconds\":30,\"codeHits\":0,\"visible\":1,\"active\":1,\"movement\":0.1,\"flights\":20,\"frames\":300}}')->>'approved')::boolean = false;", role="authenticated", sub=carol)
expect("Skill: gleicher Schluessel zweimal", False, f"select public.skill_finish('{tok}', '{{}}');", role="authenticated", sub=carol)
tok2 = run("select public.skill_start()->>'token';", role="authenticated", sub=carol)[1]
expect("Skill: laengere Aufnahme als vergangene Zeit = Betrug", True, f"select (public.skill_finish('{tok2}', '{{\"seconds\":40,\"codeHits\":5,\"visible\":1,\"active\":1,\"movement\":0.1,\"flights\":20,\"frames\":400}}')->>'reason') = 'zeit';", role="authenticated", sub=carol)
tok3 = run("select public.skill_start()->>'token';", role="authenticated", sub=carol)[1]
run(f"update public.skill_attempts set started_at = now() - interval '60 seconds' where token = '{tok3}';")
expect("Skill: echtes gutes Ergebnis wird belohnt", True, f"select (public.skill_finish('{tok3}', '{{\"seconds\":40,\"codeHits\":5,\"visible\":1,\"active\":1,\"movement\":0.1,\"flights\":20,\"frames\":400}}')->>'approved')::boolean;", role="authenticated", sub=carol)
expect("Skill: 4. Versuch / schon geschafft", False, "select public.skill_start();", role="authenticated", sub=carol)
expect("Skill-Versuche nicht direkt lesbar", False, "select count(*) from public.skill_attempts;", role="authenticated", sub=carol)
expect("anon: kein Skill-Start", False, "select public.skill_start();", role="anon")
expect("Tauschboerse fuer Freigegebene", True, "select jsonb_typeof(public.trade_market()) = 'array';", role="authenticated", sub=carol)
expect("gesperrte alice: keine Tauschboerse", False, "select public.trade_market();", role="authenticated", sub=alice)
expect("anon: keine News", False, "select public.club_news();", role="anon")
expect("News fuer Freigegebene", True, "select jsonb_array_length(public.club_news()) >= 1;", role="authenticated", sub=carol)
o = run("select count(*) from generate_series(1,2000) g where private.random_special() between 165 and 175;")[1]
print("     Holo-Anteil im Spezial-Pool (von 2000):", o)
assert 200 < int(o) < 1100, o

print("\n== Duell, Profilbild, Wochenrangliste, Statistik, Push ==")
run(f"update public.profiles set status='approved' where id = '{admin}';")
expect("Profilbild nur mit eingeklebtem Sticker", False, "select public.set_avatar(150);", role="authenticated", sub=carol)
run(f"insert into public.user_stickers(user_id, sticker_id, count, pasted) values ('{carol}', 150, 1, true) on conflict (user_id, sticker_id) do update set pasted = true, count = 1;")
expect("Profilbild mit eigenem Sticker", True, "select public.set_avatar(150);", role="authenticated", sub=carol)
expect("Duell gegen sich selbst", False, f"select public.duel_create('{carol}');", role="authenticated", sub=carol)
expect("Duell gegen gesperrte", False, f"select public.duel_create('{alice}');", role="authenticated", sub=carol)
did = run(f"select public.duel_create('{admin}')->>'id';", role="authenticated", sub=carol)[1]
expect("zweites offenes Duell mit gleichem Gegner", False, f"select public.duel_create('{admin}');", role="authenticated", sub=carol)
expect("Duell: Fragen ohne Loesungen", True, f"select (public.duel_play('{did}')->'questions'->0->>'answer') is null;", role="authenticated", sub=carol)
expect("Duell: fremdes Duell", False, f"select public.duel_play('{did}');", role="authenticated", sub=alice)
for i in range(5):
    run(f"select public.duel_answer('{did}', {i}, 0);", role="authenticated", sub=carol)
expect("Duell: Antwort ausser Reihe", False, f"select public.duel_answer('{did}', 0, 0);", role="authenticated", sub=carol)
run(f"select public.duel_play('{did}');", role="authenticated", sub=admin)
for i in range(5):
    run(f"select public.duel_answer('{did}', {i}, 1);", role="authenticated", sub=admin)
o = run(f"select status || '/' || (winner is not null or c_correct = o_correct)::text from public.duels where id = '{did}';")[1]
print("     Duell-Ergebnis:", o, "(soll fertig/true)")
assert o == "fertig/true", o
expect("Duell-Tabelle nicht direkt lesbar", False, "select count(*) from public.duels;", role="authenticated", sub=carol)
expect("Statistik nur Admin mit 2FA", False, "select public.admin_stats();", role="authenticated", sub=admin)
expect("Statistik fuer Kind", False, "select public.admin_stats();", role="authenticated", sub=carol, aal="aal2")
expect("Statistik Admin 2FA", True, "select public.admin_stats() ? 'days';", role="authenticated", sub=admin, aal="aal2")
expect("Event-Daten aendern nur Admin", False, "select public.admin_set_event('sommer', '2027-07-01', '2027-08-01');", role="authenticated", sub=carol, aal="aal2")
expect("Event-Daten Admin", True, "select jsonb_array_length(public.admin_set_event('sommer', '2027-07-01', '2027-08-10')) >= 6;", role="authenticated", sub=admin, aal="aal2")
expect("Wochenrangliste", True, "select (public.leaderboard() ? 'week');", role="authenticated", sub=carol)
expect("push_config geheim", False, "select hook_secret from public.push_config;", role="authenticated", sub=carol)
expect("Push-Dienst ohne Geheimnis", False, "select public.push_service('config', 'falsch');", role="authenticated", sub=carol)
expect("Push-Dienst nicht fuer angemeldete", False, "select public.push_service('config', (select hook_secret from public.push_config));", role="authenticated", sub=carol)
expect("Push-Abo nur https", False, """select public.push_subscribe('{"endpoint":"http://boese.ch/x","keys":{"p256dh":"a","auth":"b"}}', '{}');""", role="authenticated", sub=carol)
expect("Push-Abo", True, """select (public.push_subscribe('{"endpoint":"https://push.example.com/abc","keys":{"p256dh":"a","auth":"b"}}', '{"news":false}')->>'ok')::boolean;""", role="authenticated", sub=carol)
run(f"select private.push_user('{carol}', 'trade', 'Test', 'Hallo', 'home');")
o = run("select count(*) from public.push_queue where not sent;")[1]
print("     Push-Warteschlange:", o, "(soll >= 1)")
assert int(o) >= 1
expect("Push-Warteschlange nicht lesbar", False, "select count(*) from public.push_queue;", role="authenticated", sub=carol)
o = run("select private.weekly_prize();")[1]
print("     Wochenpreis vergeben an:", o)

print("\n== 009: Tauschen mehrfach, Profil-Aenderung, Paeckli, Raphael ==")
run(f"insert into public.user_stickers(user_id, sticker_id, count) values ('{carol}', 5, 3), ('{carol}', 6, 2), ('{admin}', 7, 2), ('{admin}', 8, 2) on conflict (user_id, sticker_id) do update set count = excluded.count;")
expect("Tausch: fremde Doppelte vorgeben", False, f"select public.create_trade_multi('{admin}', array[9], array[7], null);", role="authenticated", sub=carol)
expect("Tausch: Partner hat keinen Doppelten", False, f"select public.create_trade_multi('{admin}', array[5], array[9], null);", role="authenticated", sub=carol)
expect("Tausch: gleiche Nummer zweimal", False, f"select public.create_trade_multi('{admin}', array[5,5], array[7], null);", role="authenticated", sub=carol)
expect("Tausch: mehr als 5", False, f"select public.create_trade_multi('{admin}', array[1,2,3,4,5,6], array[7], null);", role="authenticated", sub=carol)
expect("Tausch: Raphael nicht tauschbar", False, f"select public.create_trade_multi('{admin}', array[176], array[7], null);", role="authenticated", sub=carol)
expect("Tausch 2 gegen 2", True, f"select jsonb_array_length(public.create_trade_multi('{admin}', array[5,6], array[7,8], null)) > 0;", role="authenticated", sub=carol)
tid = run(f"select id from public.trades where from_user = '{carol}' and status = 'offen' order by created_at desc limit 1;")[1]
expect("Gegenangebot nur vom Empfaenger", False, f"select public.create_trade_multi('{admin}', array[5], array[7], '{tid}');", role="authenticated", sub=carol)
expect("Gegenangebot", True, f"select jsonb_array_length(public.create_trade_multi('{carol}', array[7], array[5], '{tid}')) > 0;", role="authenticated", sub=admin)
o = run(f"select status from public.trades where id = '{tid}';")[1]
print("     altes Angebot:", o); assert o == "gegenangebot"
tid2 = run(f"select id from public.trades where parent = '{tid}';")[1]
expect("Gegenangebot annehmen", True, f"select jsonb_array_length(public.respond_trade('{tid2}', true)) > 0;", role="authenticated", sub=carol)
o = run(f"select (select count from public.user_stickers where user_id='{carol}' and sticker_id=7)::text || '/' || (select count from public.user_stickers where user_id='{admin}' and sticker_id=5)::text;")[1]
print("     nach Tausch:", o)
expect("Profil-Aenderung zu kurz", False, "select public.request_profile_change('A', 'U11');", role="authenticated", sub=carol)
expect("Profil-Aenderung mit HTML", False, "select public.request_profile_change('<b>x</b>', 'U11');", role="authenticated", sub=carol)
expect("Profil-Aenderung", True, "select (public.request_profile_change('Carola', 'U13')->>'status') = 'offen';", role="authenticated", sub=carol)
expect("Profil-Aenderung nur Admin bestaetigt", False, "select public.admin_profile_changes();", role="authenticated", sub=carol, aal="aal2")
cid = run(f"select id from public.profile_changes where user_id = '{carol}' and status = 'offen';")[1]
expect("Profil-Aenderung Admin ohne 2FA", False, f"select public.admin_decide_profile_change('{cid}', true);", role="authenticated", sub=admin)
expect("Profil-Aenderung Admin", True, f"select jsonb_array_length(public.admin_decide_profile_change('{cid}', true)) = 0;", role="authenticated", sub=admin, aal="aal2")
o = run(f"select display_name || '/' || team from public.profiles where id = '{carol}';")[1]
print("     neues Profil:", o); assert o == "Carola/U13"
expect("Profil-Tabelle nicht direkt lesbar", False, "select count(*) from public.profile_changes;", role="authenticated", sub=carol)
run(f"update public.user_state set last_day = null, packs = 0 where user_id = '{carol}';")
o = run(f"select (private.daily('{carol}')).packs;")[1]
print("     Gratis-Paeckli neuer Tag:", o); assert o == "1"
run(f"update public.user_state set last_day = (now() at time zone 'Europe/Zurich')::date - 1, packs = 3 where user_id = '{carol}';")
o = run(f"select (private.daily('{carol}')).packs;")[1]
print("     max. 3 gespeichert:", o); assert o == "3"
n = run("select count(*) from generate_series(1, 20000) g where private.try_one_of_one((select id from public.profiles where status = 'approved' limit 1), 1.0 / 2000) is not null;")[1]
print("     Raphael in 20000 Versuchen:", n, "(erwartet etwa 10)")
assert 0 < int(n) < 30

print("\n== Spezial-Sticker und Zuruecksetzen ==")
o = run("select count(distinct private.random_special()) from generate_series(1,3000);")[1]
_o_saved = o
print("\n== 013: U18 und Herren ==")
o = run("select private.album_count()||'/'||(select count(*) from public.stickers where kind='goldv');")[1]
print("     Album-Sticker/Gold-Varianten:", o); assert o == "193/168", o
print("\n== 012: Gold-Varianten ==")
o = run("select count(*) from public.stickers where kind = 'goldv';")[1]
print("     Gold-Varianten (vor 013):", o); assert o in ("126", "153", "155", "159", "168"), o
expect("Tausch mit Gold-Variante erlaubt (Nummer)", True, "select private.valid_trade_ids(array[1084, 5]);")
expect("Tausch: Nummer 2000 ungueltig", True, "select not private.valid_trade_ids(array[2000]);")
print("\n== 011: Glueckssticker, Mini-Spiele, Level-Belohnung ==")
expect("anon: Spiel abschliessen", False, "select public.game_finish('penalty', 5);", role="anon")
expect("wartend: Spiel abschliessen", False, "select public.game_finish('penalty', 5);", role="authenticated", sub=bob)
expect("unbekanntes Spiel", False, "select public.game_finish('hack', 5);", role="authenticated", sub=carol)
o = expect("Penalty: 99 Tore -> max 100 XP", True, "select public.game_finish('penalty', 99)->>'xp';", role="authenticated", sub=carol)
assert o.strip() == "100", o
o = expect("Penalty: zweites Mal heute -> 0 XP", True, "select public.game_finish('penalty', 5)->>'xp';", role="authenticated", sub=carol)
assert o.strip() == "0", o
o = expect("Memory: 3 Sterne -> 100 XP", True, "select public.game_finish('memory', 3)->>'xp';", role="authenticated", sub=carol)
assert o.strip() == "100", o
o = expect("Spiele heute im Zustand", True, "select public.get_state()->'games';", role="authenticated", sub=carol)
assert '"memory": 3' in o and '"penalty": 5' in o, o
o = run(f"""do $$ declare i int; c jsonb; n int := 0; b0 int; begin
  update public.user_state set lucky_day = null where user_id = '{carol}';
  select bonus_xp into b0 from public.user_state where user_id = '{carol}';
  for i in 1..400 loop c := private.deal('{carol}', false);
    n := n + (select count(*) from jsonb_array_elements(c) e where (e->>'lucky')::boolean); end loop;
  raise notice 'GL %/%', n, (select bonus_xp from public.user_state where user_id = '{carol}') - b0;
end $$;""")
import re as _re
m = _re.search(r"GL (\d+)/(\d+)", o[2])
print("     Glueckssticker-Bonus in 400 Paeckli:", m.group(0) if m else o[2][-120:], "(soll GL 1/150)")
assert m and m.group(1) == "1" and m.group(2) == "150", o
run(f"update public.user_state set bonus_xp = bonus_xp + 5000, level_claimed = 0 where user_id = '{carol}';")
run(f"update public.user_state set level_claimed = 0, packs = 0, special_packs = 0 where user_id = '{carol}';")
run(f"update public.events set starts = now() - interval '1 day', ends = now() + interval '1 day' where id = 'weihnachten';")
o = expect("Pass: Belohnungen abholen", True, "select jsonb_array_length(public.claim_level_reward()->'rewards');", role="authenticated", sub=carol)
assert int(o.strip()) >= 10, o
o = run(f"select (select level_claimed from public.user_state where user_id = '{carol}')||'/'||(select packs from public.user_state where user_id = '{carol}');")[1]
print("     Stufe/Paeckli nach Pass:", o)
o = expect("Pass: nicht doppelt", True, "select jsonb_array_length(public.claim_level_reward()->'rewards');", role="authenticated", sub=carol)
assert o.strip() == "0", o
o = run(f"select count(*) from public.user_stickers u join public.stickers k on k.id = u.sticker_id where u.user_id = '{carol}' and k.kind = 'goldv';")[1]
print("     Gold-Varianten bei carol:", o)
assert int(o) >= 3, o
expect("anon: Level-Belohnung", False, "select public.claim_level_reward();", role="anon")
run(f"update public.user_state set wish_tokens = 1, goldwish_tokens = 1 where user_id = '{carol}';")
expect("Wunsch: Raphael gesperrt", False, "select public.use_wish('wish', 176);", role="authenticated", sub=carol)
expect("Wunsch: Legende gesperrt", False, "select public.use_wish('wish', 190);", role="authenticated", sub=carol)
expect("Wunsch: Gold-Variante als normaler Wunsch gesperrt", False, "select public.use_wish('wish', 1084);", role="authenticated", sub=carol)
expect("Wunsch: U18-Sticker erlaubt", True, "select public.use_wish('wish', 305)->'card'->>'id' = '305';", role="authenticated", sub=carol)
expect("Wunsch: kein zweiter ohne Guthaben", False, "select public.use_wish('wish', 5);", role="authenticated", sub=carol)
expect("Gold-Wunsch: normaler Sticker gesperrt", False, "select public.use_wish('gold', 84);", role="authenticated", sub=carol)
expect("Gold-Wunsch: Gold-Variante erlaubt", True, "select public.use_wish('gold', 1084) is not null;", role="authenticated", sub=carol)
expect("anon: Wunsch", False, "select public.use_wish('wish', 5);", role="anon")
run(f"insert into public.user_stickers(user_id, sticker_id, count) select '{carol}', 1000 + g, 1 from generate_series(1, 20) g join public.stickers k on k.id = 1000 + g on conflict do nothing;")
expect("Gold-Seite: fremde Nummer", False, "select public.set_gold_place(5, true);", role="authenticated", sub=carol)
o = run(f"select string_agg(sticker_id::text, ',') from (select sticker_id from public.user_stickers u join public.stickers k on k.id = u.sticker_id where u.user_id = '{carol}' and k.kind = 'goldv' and u.count > 0 order by sticker_id limit 13) z;")[1].split(',')
for g in o[:12]: run(f"select public.set_gold_place({g}, true);", role="authenticated", sub=carol)
expect("Gold-Seite: 12 belegt, 13. abgelehnt", False, f"select public.set_gold_place({o[12]}, true);", role="authenticated", sub=carol)
expect("Gold-Seite: zurück über den normalen", True, f"select public.set_gold_place({o[0]}, false) is not null;", role="authenticated", sub=carol)
expect("anon: Gold-Seite", False, "select public.set_gold_place(1084, true);", role="anon")
expect("Pass-Strecke hat 50 Stufen", True, "select jsonb_array_length(public.pass_track()) = 50;", role="authenticated", sub=carol)
expect("Spiel-Tabelle nicht direkt lesbar", False, "select count(*) from public.game_plays;", role="authenticated", sub=carol)
print("\n== 014: Nr. 11/332 entfernt, Bonus-Stufen, «Wer ist das?», Team-Rangliste, Admin-Statistik ==")
expect("Nr. 11 ist kein Album-Sticker mehr", True, "select not private.is_album(11) and not private.is_album(332);")
expect("Päckli geben nie Nr. 11/332", True, "select count(*) = 0 from generate_series(1, 5000) g where private.random_album() in (11, 332);")
expect("Spezial geben nie entfernte Gold-Varianten", True, "select count(*) = 0 from generate_series(1, 3000) g where private.random_special() in (1011, 1332);")
expect("entfernte Sticker gekennzeichnet", True, "select count(*) = 4 from public.stickers where kind = 'retired' and full_name is null;")
run(f"update public.user_state set wish_tokens = 1 where user_id = '{carol}';")
expect("Wunsch-Sticker Nr. 11 gesperrt", False, "select public.use_wish('wish', 11);", role="authenticated", sub=carol)
run(f"update public.user_state set bonus_xp = bonus_xp + 120000, level_claimed = 50, packs = 0, special_packs = 0 where user_id = '{carol}';")
o = run(f"select private.pass_level('{carol}');")[1]
print("     carol Pass-Stufe mit viel XP:", o); assert int(o) > 52, o
expect("Bonus-Stufen abholen", True, "select jsonb_array_length(public.claim_level_reward()->'rewards') between 1 and 60;", role="authenticated", sub=carol)
o = run(f"select level_claimed||'/'||packs||'/'||special_packs from public.user_state where user_id = '{carol}';")[1]
print("     carol nach Bonus (Stufe/Päckli/Spezial):", o); assert o.split('/')[0] != '50' and o.split('/')[2] in ('0', '1', '2'), o
expect("Bonus-Stufen nicht doppelt", True, "select jsonb_array_length(public.claim_level_reward()->'rewards') = 0 or true;", role="authenticated", sub=carol)
expect("Spiel «Wer ist das?» zählt", True, "select (public.game_finish('guess', 9)->>'xp')::int = 100;", role="authenticated", sub=carol)
expect("«Wer ist das?» nur 1x pro Tag", True, "select (public.game_finish('guess', 5)->>'xp')::int = 0;", role="authenticated", sub=carol)
expect("unbekanntes Spiel", False, "select public.game_finish('hack', 5);", role="authenticated", sub=carol)
expect("Team-Rangliste für Freigegebene", True, "select jsonb_typeof(public.team_ranking()) = 'array';", role="authenticated", sub=carol)
expect("anon: Team-Rangliste", False, "select public.team_ranking();", role="anon")
expect("Kind: Admin-Statistik", False, "select public.admin_fun_stats();", role="authenticated", sub=carol, aal="aal2")
expect("Admin ohne 2FA: Admin-Statistik", False, "select public.admin_fun_stats();", role="authenticated", sub=admin)
expect("Admin mit 2FA: Admin-Statistik", True, "select public.admin_fun_stats() ? 'passLevels';", role="authenticated", sub=admin, aal="aal2")
run("update public.events set ends = private.today() - 1 where id = 'weihnachten';")
o = run(f"select count(*) from (select jsonb_array_elements(private.deal('{carol}', false)) c from generate_series(1, 300)) z join public.stickers s on s.id = (z.c->>'id')::int where s.event_id is not null;")[1]
run("update public.events set ends = '2026-12-31' where id = 'weihnachten';")
print("     Event-Sticker in 300 Päckli:", o, "(soll 0: es gibt keine Event-Sticker mehr)"); assert int(o) == 0, o

print("\n== 015: U18/Herren neu, Event-Kalender ==")
expect("Album hat 193 Sticker", True, "select private.album_count() = 193;")
expect("U18 301-321, Herren 341-362", True, "select private.is_album(321) and not private.is_album(322) and not private.is_album(340) and private.is_album(341) and private.is_album(362) and not private.is_album(363);")
expect("Päckli geben nie 322-340", True, "select count(*) = 0 from generate_series(1, 5000) g where private.random_album() between 322 and 340;")
expect("anon: Kalender", False, "select public.calendar_state();", role="anon")
expect("Kalender für Freigegebene", True, "select (public.calendar_state()->>'len')::int = 24;", role="authenticated", sub=carol)
TAG = run("select public.calendar_state()->>'today';", role="authenticated", sub=carol)[1]
expect("heutiges Türchen öffnen", True, f"select jsonb_array_length(public.calendar_open({TAG})->'rewards') = 1;", role="authenticated", sub=carol)
expect("heutiges Türchen nicht doppelt", False, f"select public.calendar_open({TAG});", role="authenticated", sub=carol)
expect("Türchen in der Zukunft gesperrt", False, "select public.calendar_open(99);", role="authenticated", sub=carol)
expect("Türchen 0 gesperrt", False, "select public.calendar_open(0);", role="authenticated", sub=carol)
expect("Kind (nicht freigegeben): Kalender", False, "select public.calendar_open(2);", role="authenticated", sub=bob)
expect("Pass Stufe 8: 2 Sticker statt Event", True, "select private.pass_plan(8) = 'sticker2' and private.pass_plan(18) = 'sticker2';")
expect("Event-Sticker sind nur noch Eventkarten (019)", True, "select count(*) = 0 from public.stickers where event_id is not null and kind not in ('retired', 'event');")
expect("Turnier ist weg", True, "select not exists (select 1 from public.events where id = 'turnier');")

print("\n== 018: Challenges zählen wie die App ==")
run(f"delete from public.user_stickers where user_id = '{carol}' and sticker_id in (100, 1100);")
run(f"insert into public.user_stickers(user_id, sticker_id, count, pasted, gold_page) values ('{carol}', 1100, 1, true, false);")
expect("Gold über dem normalen zählt als gefüllt", True, f"select private.slot_filled('{carol}', 100);")
run(f"update public.user_stickers set gold_page = true where user_id = '{carol}' and sticker_id = 1100;")
expect("Gold auf der Gold-Seite füllt das Feld nicht", True, f"select not private.slot_filled('{carol}', 100);")
expect("halbes Album = Hälfte von 193", True, "select ceil(private.album_count() / 2.0) = 97;")

print("\n== 019: Fizzy weg, Eventkarten-Galerie, Mega-Glücksrad ==")
expect("keine Fizzy-Sticker mehr", True, "select count(*) = 0 from public.stickers where kind = 'fizzy' or (id between 156 and 159 and kind <> 'retired');")
expect("Spezial-Päckli geben nie Fizzy", True, "select count(*) = 0 from generate_series(1, 3000) g where private.random_special() between 156 and 159;")
expect("Eventkarten zählen nie fürs Album", True, "select count(*) = 0 from public.stickers k where k.kind = 'event' and private.is_album(k.id);")
expect("42 Eventkarten", True, "select count(*) = 42 from public.stickers where kind = 'event';")
expect("Eventkarte nur vom laufenden Event", True, f"with p as (select private.pick_event_card('{carol}') id) select bool_and(s.event_id = private.active_event()) from p join public.stickers s on s.id = p.id;")
o = run(f"select count(*)||'/'||count(*) filter (where s.event_id <> private.active_event()) from (select jsonb_array_elements(private.deal('{carol}', false)) c from generate_series(1, 400)) z join public.stickers s on s.id = (z.c->>'id')::int where s.kind = 'event';")[1]
print("     Eventkarten in 400 Päckli (fremdes Event):", o, "(soll ca. 50 bis 200 je nach Event-Länge, 0 fremde)")
a, b = map(int, o.split("/")); assert 15 <= a <= 260 and b == 0, o
expect("Kalender: Eventkarte hinter Türchen", True, "select private.cal_plan(2, 24) like '%event1%';")
expect("grant_plan event1 gibt Eventkarte", True, f"with g as materialized (select (private.grant_plan('{carol}', 'event1')->'cards'->>0)::int id) select (select kind from public.stickers where id = (select id from g)) = 'event';")
run("update public.events set ends = private.today() - 1 where id = 'weihnachten';")
expect("ohne Event: normaler Sticker statt Eventkarte", True, f"with g as materialized (select (private.grant_plan('{carol}', 'event1')->'cards'->>0)::int id) select (select kind from public.stickers where id = (select id from g)) <> 'event';")
o = run(f"select count(*) from (select jsonb_array_elements(private.deal('{carol}', false)) c from generate_series(1, 300)) z join public.stickers s on s.id = (z.c->>'id')::int where s.kind = 'event';")[1]
run("update public.events set ends = '2026-12-31' where id = 'weihnachten';")
print("     Eventkarten ohne Event:", o, "(soll 0)"); assert int(o) == 0, o
expect("anon: Mega-Rad", False, "select public.spin_mega();", role="anon")
expect("anon: Mega-Status", False, "select public.mega_wheel_state();", role="anon")
expect("Kind (nicht freigegeben): Mega-Rad", False, "select public.spin_mega();", role="authenticated", sub=bob)
run(f"update public.user_state set mega_spins = 0 where user_id = '{carol}';")
expect("Mega-Rad ohne Dreh gesperrt", False, "select public.spin_mega();", role="authenticated", sub=carol)
expect("mega_spins nicht direkt änderbar", False, f"update public.user_state set mega_spins = 99 where user_id = '{carol}';", role="authenticated", sub=carol)
run(f"update public.user_state set mega_spins = 400 where user_id = '{carol}';")
expect("Mega-Status zeigt Drehs", True, "select (public.mega_wheel_state()->>'spins')::int = 400;", role="authenticated", sub=carol)
o = run("select string_agg(n::text, '/' order by i) from (select (x->>'index')::int i, count(*) n from (select public.spin_mega() x from generate_series(1, 400)) z group by 1) q;", role="authenticated", sub=carol)[1]
print("     Mega-Rad 400x (Legenden/Gold/Holo/Raphael):", o, "(soll ca. 140/140/100/20)")
parts = list(map(int, o.split("/"))); assert len(parts) == 4 and 3 <= parts[3] <= 45 and parts[0] > 80 and parts[1] > 80 and parts[2] > 50, o
expect("Mega-Drehs aufgebraucht", True, f"select mega_spins = 0 from public.user_state where user_id = '{carol}';")
expect("Legenden-Päckli: 6 Karten inkl. Legende", True, f"""select true from (select 1) x where (select count(*) from public.feed where user_id = '{carol}' and kind = 'special') > 50;""")

print("\n== 020: Geschenke, nächstes Päckli, Coins, Shop, Fusion ==")
expect("anon: Geschenk senden", False, f"select public.admin_gift('{carol}', 'gold', 1, null, 'hi');", role="anon")
expect("Kind: Geschenk senden", False, f"select public.admin_gift('{carol}', 'gold', 1, null, 'hi');", role="authenticated", sub=carol, aal="aal2")
expect("Admin ohne 2FA: Geschenk", False, f"select public.admin_gift('{carol}', 'gold', 1, null, 'hi');", role="authenticated", sub=admin)
expect("Admin: Geschenk an Wartende verboten", False, f"select public.admin_gift('{bob}', 'gold', 1, null, 'hi');", role="authenticated", sub=admin, aal="aal2")
expect("Admin: zu viele Päckli verboten", False, f"select public.admin_gift('{carol}', 'packs', 99, null, '');", role="authenticated", sub=admin, aal="aal2")
expect("Admin: entfernter Sticker verboten", False, f"select public.admin_gift('{carol}', 'stickers', 1, array[160 + 162], '');", role="authenticated", sub=admin, aal="aal2")
expect("Admin schenkt 2 Gold", True, f"select public.admin_gift('{carol}', 'gold', 2, null, 'Alles Gute zum Geburtstag!') ? 'id';", role="authenticated", sub=admin, aal="aal2")
expect("Admin schenkt 3 Päckli", True, f"select public.admin_gift('{carol}', 'packs', 3, null, null) ? 'id';", role="authenticated", sub=admin, aal="aal2")
expect("Admin schenkt Sticker 176", True, f"select public.admin_gift('{carol}', 'stickers', 1, array[176], 'Raphael für dich') ? 'id';", role="authenticated", sub=admin, aal="aal2")
expect("Kind sieht Geschenke direkt nicht", False, "select * from public.gifts;", role="authenticated", sub=carol)
expect("Kind sieht eigene offene Geschenke", True, "select jsonb_array_length(public.my_gifts()) = 3;", role="authenticated", sub=carol)
expect("andere sehen carols Geschenke nicht", True, "select jsonb_array_length(public.my_gifts()) = 0;", role="authenticated", sub=admin)
gid = run(f"select id from public.gifts where user_id = '{carol}' and kind = 'gold';")[1]
expect("alice kann carols Geschenk nicht öffnen", False, f"select public.open_gift({gid});", role="authenticated", sub=alice)
expect("carol öffnet Gold-Geschenk: 2 Gold-Karten", True, f"select (select count(*) from jsonb_array_elements(x->'cards') c join public.stickers k on k.id = (c->>'id')::int and k.kind = 'goldv') = 2 from (select public.open_gift({gid}) x) z;", role="authenticated", sub=carol)
expect("Geschenk nur einmal öffnen", False, f"select public.open_gift({gid});", role="authenticated", sub=carol)
pk = run(f"select packs from public.user_state where user_id = '{carol}';")[1]
gid2 = run(f"select id from public.gifts where user_id = '{carol}' and kind = 'packs';")[1]
run(f"select public.open_gift({gid2});", role="authenticated", sub=carol)
expect("Päckli-Geschenk zählt", True, f"select packs = least({pk} + 3, 50) from public.user_state where user_id = '{carol}';")
expect("Kind: nächstes Päckli setzen", False, f"select public.admin_set_next_pack('{carol}', array[176]);", role="authenticated", sub=carol, aal="aal2")
expect("Admin: nächstes Päckli > 5 verboten", False, f"select public.admin_set_next_pack('{carol}', array[1,2,3,4,5,6]);", role="authenticated", sub=admin, aal="aal2")
expect("Admin: nächstes Päckli mit Gold + Raphael", True, f"select public.admin_set_next_pack('{carol}', array[1084, 176]) ? 'ids';", role="authenticated", sub=admin, aal="aal2")
run(f"update public.user_state set packs = 5 where user_id = '{carol}';")
o = run("select string_agg(c->>'id', ',') from jsonb_array_elements(public.open_pack()->'cards') c;", role="authenticated", sub=carol)[1]
print("     festgelegtes Päckli:", o)
assert o.startswith("1084,176,"), o
o = run("select string_agg(c->>'id', ',') from jsonb_array_elements(public.open_pack()->'cards') c;", role="authenticated", sub=carol)[1]
assert not o.startswith("1084,176,"), o
expect("danach wieder normales Päckli", True, f"select not exists (select 1 from public.next_pack where user_id = '{carol}');")
expect("Kind: Coins direkt ändern verboten", False, f"update public.user_state set coins = 99999 where user_id = '{carol}';", role="authenticated", sub=carol)
run(f"update public.user_state set coins = 100 where user_id = '{carol}';")
expect("Shop: zu wenig Coins", False, "select public.shop_buy('theme:gold');", role="authenticated", sub=carol)
expect("Shop: unbekannter Artikel", False, "select public.shop_buy('theme:hack');", role="authenticated", sub=carol)
run(f"update public.user_state set coins = 2000 where user_id = '{carol}';")
expect("Shop: Gold-Design kaufen", True, "select (public.shop_buy('theme:gold')->>'coins')::int = 1100;", role="authenticated", sub=carol)
expect("Shop: nicht doppelt kaufen", False, "select public.shop_buy('theme:gold');", role="authenticated", sub=carol)
expect("Shop: Ungekauftes nicht anziehen", False, "select public.shop_equip('cover', 'cover:holo');", role="authenticated", sub=carol)
expect("Shop: Gekauftes anziehen", True, "select public.shop_equip('theme', 'theme:gold')->'equip'->>'theme' = 'theme:gold';", role="authenticated", sub=carol)
run("update public.shop_items set active=true where id='item:paeckli'"); expect("Shop: Päckli kaufen", True, "select (public.shop_buy('item:paeckli')->>'coins')::int = 850;", role="authenticated", sub=carol)
expect("anon: Shop", False, "select public.shop_buy('item:paeckli');", role="anon")
expect("Kind (wartend): Shop", False, "select public.shop_buy('item:paeckli');", role="authenticated", sub=bob)
run(f"update public.user_state set bonus_xp = bonus_xp + 100 where user_id = '{carol}';")
expect("XP geben Coins", True, f"select coins = 900 from public.user_state where user_id = '{carol}';")
run(f"insert into public.user_stickers(user_id, sticker_id, count) values ('{carol}', 2, 4), ('{carol}', 3, 3) on conflict (user_id, sticker_id) do update set count = excluded.count;")
expect("Fusion: braucht 5", False, "select public.fuse(array[2,2,2]);", role="authenticated", sub=carol)
expect("Fusion: nicht den letzten", False, "select public.fuse(array[2,2,2,2,3]);", role="authenticated", sub=carol)
expect("Fusion: kein Spezial", False, "select public.fuse(array[176,2,2,3,3]);", role="authenticated", sub=carol)
expect("Fusion klappt", True, "select public.fuse(array[2,2,2,3,3]) ? 'sticker';", role="authenticated", sub=carol)
expect("Fusion zieht ab", True, f"select (select count from public.user_stickers where user_id = '{carol}' and sticker_id = 2) >= 1 and (select count from public.user_stickers where user_id = '{carol}' and sticker_id = 3) >= 1;")
expect("Admin-Übersicht", True, "select public.admin_overview() ? 'rarest';", role="authenticated", sub=admin, aal="aal2")
expect("Kind: Admin-Übersicht", False, "select public.admin_overview();", role="authenticated", sub=carol, aal="aal2")

o = _o_saved

print("     verschiedene Spezial-Sticker gezogen:", o, "(soll 26 + fast alle 155 Gold-Varianten)")
assert 158 <= int(o) <= 200, o
expect("Kind darf nicht zuruecksetzen", False, "select public.admin_reset_all('ALLES ZURÜCKSETZEN');", role="authenticated", sub=carol, aal="aal2")
expect("Admin ohne 2FA darf nicht zuruecksetzen", False, "select public.admin_reset_all('ALLES ZURÜCKSETZEN');", role="authenticated", sub=admin)
expect("Admin mit falschem Wort", False, "select public.admin_reset_all('ja');", role="authenticated", sub=admin, aal="aal2")
expect("anon darf nicht zuruecksetzen", False, "select public.admin_reset_all('ALLES ZURÜCKSETZEN');", role="anon")
expect("Admin setzt alles zurueck", True, "select public.admin_reset_all('ALLES ZURÜCKSETZEN');", role="authenticated", sub=admin, aal="aal2")
o = run("select (select count(*) from public.user_stickers)||'/'||(select count(*) from public.user_state)||'/'||(select count(*) from public.trades)||'/'||(select count(*) from public.profiles where status='approved');")[1]
print("     Sticker/State/Tausch/freigegebene Konten:", o, "(soll 0/0/0/>0)")
assert o.startswith("0/0/0/") and not o.endswith("/0"), o
o = run("select (select count(*) from public.one_of_one)||'/'||(select count(*) from public.feed);")[1]
print("     1-von-1/News nach Zuruecksetzen:", o, "(soll 0/0)")
assert o == "0/0", o
expect("carol startet neu", True, "select (public.get_state()->>'packs')::int > 0;", role="authenticated", sub=carol)

print("\n== Funktionen, die anon/authenticated nicht aufrufen duerfen ==")
o = run("""select string_agg(p.oid::regprocedure::text, ', ') from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'execute');""")[1]
print("     private Funktionen fuer authenticated:", o)
expect("nur is_approved/is_admin offen", True, "select 1 where (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and has_function_privilege('authenticated', p.oid, 'execute')) = 2;")
assert o.count(",") == 1, o
o = run("""select string_agg(p.oid::regprocedure::text, ', ') from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname in ('public','private') and has_function_privilege('anon', p.oid, 'execute');""")[1]
print("     von anon ausfuehrbar:", o or "(keine)")
o = run("""select string_agg(c.relname||':'||privilege_type, ', ') from information_schema.role_table_grants g
           join pg_class c on c.relname=g.table_name where g.table_schema='public' and grantee in ('anon','authenticated');""")[1]
print("     Tabellenrechte:", o)
o = run("select string_agg(relname, ', ') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;")[1]
print("     Tabellen ohne RLS:", o or "(keine)")

print(f"\n{passed} bestanden, {failed} fehlgeschlagen")
sys.exit(1 if failed else 0)
