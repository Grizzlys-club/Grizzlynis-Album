#!/usr/bin/env python3
"""Spezial-Sticker, Spezialseite, Enthuellung, Abteile und Sounds pruefen (Bildschirmfotos)."""
import os, sys, subprocess
src = open(os.path.join(os.path.dirname(__file__), "e2e_mock.py")).read()
head = src[: src.index("serve()\nseed_images()")]
sys.argv = [sys.argv[0]] + sys.argv[1:4]
exec(head)
serve()
seed_images()
from playwright.sync_api import sync_playwright
OUTD = sys.argv[3]; os.makedirs(OUTD, exist_ok=True)
def q(sql): return subprocess.run(PSQL, input=sql, capture_output=True, text=True).stdout.strip()
V = "new URL(document.querySelector('script[type=module]').src).searchParams.get('v')"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=next((x for x in ('/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(x)), None))
    res = {}
    for name, vw, vh in [("ipad", 1180, 820), ("handy", 844, 390)]:
        c = b.new_context(viewport={"width": vw, "height": vh}, has_touch=True)
        c.route(SUPA + "/**", handle)
        c.add_init_script("localStorage.setItem('grz.seen.u2.1','1')")
        pg = c.new_page(); errs = []
        pg.add_locator_handler(pg.locator('.reward-box button.reward-close'), lambda b: b.click())   # Belohnungsfenster wegklicken, wann immer es kommt
        pg.on("console", lambda m: m.type == "error" and "400" not in m.text and errs.append(m.text))
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.goto("http://127.0.0.1:8765/")
        pg.get_by_placeholder("name@beispiel.ch").fill("barutti52@outlook.com")
        pg.get_by_role("button", name="Code per E-Mail senden").click()
        pg.locator("input.code-input").fill("123456"); pg.wait_for_timeout(900)
        if pg.locator("text=Zweiten Faktor einrichten").count() or pg.locator("text=Code aus der App").count():
            pg.locator("input.code-input").fill("000000")
        pg.wait_for_selector(".intro", timeout=15000); pg.locator(".intro").click()
        pg.wait_for_selector(".albumcard", timeout=15000)
        uid = q("select id from public.profiles where email='barutti52@outlook.com';")
        q(f"update public.user_state set special_packs = 2, packs = 3, streak = 4, last_day = (now() at time zone 'Europe/Zurich')::date - 1 where user_id = '{uid}';")
        q(f"insert into public.user_stickers(user_id, sticker_id, count, pasted) select '{uid}', i, 2, i % 2 = 0 from generate_series(1,151) i where i % 3 <> 0 on conflict (user_id, sticker_id) do update set count = 2;")
        q(f"insert into public.user_stickers(user_id, sticker_id, count, pasted) values ('{uid}',165,1,true),('{uid}',190,1,true),('{uid}',180,1,true),('{uid}',176,1,false) on conflict (user_id, sticker_id) do update set count=1, pasted=excluded.pasted;")
        # zweites Mitglied mit Doppelten fuer die Tauschboerse
        q("insert into auth.users(id,email) values ('99999999-9999-9999-9999-999999999999','kollege@x.ch') on conflict do nothing;")
        q("update public.profiles set status='approved', display_name='Kollege Max' where id='99999999-9999-9999-9999-999999999999';")
        q("insert into public.user_stickers(user_id, sticker_id, count) select '99999999-9999-9999-9999-999999999999', i, 3 from generate_series(1,151) i where i % 3 = 0 on conflict do nothing;")
        pg.reload(); pg.wait_for_timeout(800)
        if pg.locator(".intro").count(): pg.locator(".intro").click()
        pg.wait_for_timeout(1500)
        shot = lambda n: pg.screenshot(path=f"{OUTD}/f_{name}_{n}.png")
        shot("01_tagesbelohnung")
        if pg.locator(".daily").count(): pg.keyboard.press("Escape"); pg.mouse.click(5, 5)
        pg.wait_for_timeout(500)
        pg.evaluate("window.__nav('home')"); pg.wait_for_timeout(800); shot("02_home")
        pg.evaluate("window.__nav('badges')"); pg.wait_for_timeout(800); shot("03_abzeichen")
        pg.evaluate("window.__nav('trade')"); pg.wait_for_timeout(2000); shot("04_tauschboerse")
        btn = pg.locator(".mk-row button").first
        if btn.count(): btn.click(); pg.wait_for_timeout(1200); shot("05_angebot")
        pg.evaluate("window.__nav('packs', { special: true })"); pg.wait_for_timeout(4500); shot("06_spezialpaeckli")
        pg.mouse.click(vw//2, vh//2); pg.wait_for_timeout(1500); shot("07_spezial_weiter")
        pg.evaluate(f"(async () => {{ const a = await import('/js/album.js?v=' + {V}); const d = await import('/js/data.js?v=' + {V}); a.openAt(d.SPREADS.findIndex((x) => x.kind === 'legends')); window.__nav('album'); }})()"); pg.wait_for_timeout(2200); shot("08_album_legenden")
        pg.evaluate(f"(async () => {{ const a = await import('/js/album.js?v=' + {V}); const d = await import('/js/data.js?v=' + {V}); a.openAt(d.SPREADS.findIndex((x) => x.kind === 'ev:weihnachten')); window.__nav('album'); }})()"); pg.wait_for_timeout(2200); shot("09_album_events")
        pg.evaluate(f"(async () => {{ const a = await import('/js/album.js?v=' + {V}); const d = await import('/js/data.js?v=' + {V}); a.openAt(d.SPREADS.findIndex((x) => x.kind === 'camp')); window.__nav('album'); }})()"); pg.wait_for_timeout(2200); shot("09b_album_camp")
        pg.evaluate(f"(async () => {{ const a = await import('/js/album.js?v=' + {V}); a.openAt(2); window.__nav('album'); }})()"); pg.wait_for_timeout(2200); shot("10_album_holo")
        pg.evaluate("window.__nav('home')"); pg.wait_for_timeout(600)
        pg.locator(".bell").click(); pg.wait_for_timeout(600); shot("11_mitteilungen")
        pg.locator("button", has_text="Einstellungen").click(); pg.wait_for_timeout(600); shot("12_einstellungen")
        pg.keyboard.press("Escape"); pg.mouse.click(5, 5); pg.wait_for_timeout(400)
        pg.evaluate("window.__nav('stickers')"); pg.wait_for_timeout(800)
        pg.locator("button", has_text="Alle (").first.click(); pg.wait_for_timeout(1200); pg.mouse.wheel(0, 99999); pg.wait_for_timeout(800); shot("13_sticker_extras")
        pg.evaluate("window.__nav('more')"); pg.wait_for_timeout(800); shot("14_mehr")
        res[name] = errs
        c.close()
    b.close()
print("Fehler:", res)
