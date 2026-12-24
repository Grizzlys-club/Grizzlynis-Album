#!/usr/bin/env python3
"""021: Wartungsmodus – Server sperrt alle ausser Admin mit 2FA; Update-Bildschirm auf Handy, iPad, Laptop."""
import re, os, sys, subprocess
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "e2e_mock.py")).read()
sys.argv = [sys.argv[0]] + sys.argv[1:4]
exec(src[: src.index("serve()\nseed_images()")])
OUTD = sys.argv[3]; os.makedirs(OUTD, exist_ok=True)
def q(sql):
    r = subprocess.run(PSQL, input=sql, capture_output=True, text=True); return (r.stdout + r.stderr).strip()
A, K = "11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"
def as_(uid, aal, sql, role="authenticated"):
    return q(f"""begin; set local role {role}; select set_config('request.jwt.claims', '{{"sub":"{uid}","role":"{role}","aal":"{aal}"}}', true); {sql} rollback;""")
bad = []
def chk(n, ok):
    print(("OK   " if ok else "FAIL ") + n)
    if not ok: bad.append(n)
q(f"insert into auth.users(id, email) values ('{A}','adm@x.ch'),('{K}','kind@x.ch') on conflict do nothing; update public.profiles set status='approved', is_admin=(id='{A}') where id in ('{A}','{K}');")
q("update private.app_settings set value = 'true' where key = 'maintenance';")
chk("Mitglied: Spielstand gesperrt", "nicht_freigegeben" in as_(K, "aal1", "select public.get_state();"))
chk("Mitglied: Stickerliste leer", as_(K, "aal1", "select 'n=' || count(*) from public.stickers;").count("n=0") == 1)
chk("Admin ohne 2FA: gesperrt", "nicht_freigegeben" in as_(A, "aal1", "select public.get_state();"))
chk("Admin mit 2FA: offen", "packs" in as_(A, "aal2", "select public.get_state();"))
chk("anon: Status lesbar", "maintenance" in as_(A, "aal1", "select public.app_status();", "anon"))
chk("Mitglied: kann Sperre nicht aufheben", "kein_admin" in as_(K, "aal2", "select public.admin_set_maintenance(false);"))
q("update private.app_settings set value = 'false' where key = 'maintenance'; update private.app_settings set value = '\"2.0\"' where key = 'version';")
r = re.findall(r'"next": "([^"]+)"', as_(A, "aal2", "".join(f"select public.admin_set_maintenance({x});" for x in ("true", "true", "false", "true", "false", "true"))))
chk("Version zählt hoch: 2.1, 2.1, 2.1, 2.2, 2.2, 2.3 " + str(r), r == ["2.2", "2.2", "2.2", "2.3", "2.3", "2.4"])
q("update private.app_settings set value = '\"2.1\"' where key = 'version'; update private.app_settings set value = 'true' where key = 'maintenance';")
chk("Mitglied: Sicherung nicht lesbar", "permission denied" in as_(K, "aal1", "select count(*) from backup_v1.profiles;"))
chk("Mitglied: Einstellungen nicht lesbar", "permission denied" in as_(K, "aal1", "select * from private.app_settings;"))
serve(); seed_images()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=next((x for x in ('/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(x)), None))
    for name, w, hh in [("handy", 844, 390), ("hoch", 390, 844), ("ipad", 1180, 820)]:
        c = b.new_context(viewport={"width": w, "height": hh}); c.route(SUPA + "/**", handle); pg = c.new_page()
        pg.goto("http://127.0.0.1:8765/"); pg.wait_for_timeout(2500)
        chk(name + ": Update-Bildschirm", pg.locator(".upd-title").count() == 1 and "2.1" in pg.locator(".upd-title").inner_text()); pg.screenshot(path=f"{OUTD}/u_{name}.png")
        pg.locator(".upd-admin").click(); pg.wait_for_timeout(400)
        chk(name + ": Admin-Anmeldung", pg.get_by_placeholder("name@beispiel.ch").count() == 1); c.close()
    q("update private.app_settings set value = 'false' where key = 'maintenance';")
    c = b.new_context(viewport={"width": 844, "height": 390}); c.route(SUPA + "/**", handle); pg = c.new_page()
    pg.goto("http://127.0.0.1:8765/"); pg.wait_for_timeout(2500)
    chk("ohne Wartung: normale Anmeldung", pg.locator(".upd-title").count() == 0 and pg.get_by_placeholder("name@beispiel.ch").count() == 1)
    b.close()
chk("ohne Wartung: Mitglied offen", "packs" in as_(K, "aal1", "select public.get_state();"))
print("Fehler:", bad); sys.exit(bool(bad))
