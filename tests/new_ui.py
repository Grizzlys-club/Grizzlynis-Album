#!/usr/bin/env python3
"""Neu: U18/Herren, Gold-Varianten, Grizzly-Pass, Wunsch, Mini-Spiele, Glueckssticker (Bildschirmfotos)."""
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
        shot = lambda n: pg.screenshot(path=f"{OUTD}/n_{name}_{n}.png")
        if pg.locator(".daily").count(): pg.keyboard.press("Escape"); pg.mouse.click(5, 5)
        q(f"insert into public.user_stickers(user_id, sticker_id, count, pasted) select '{uid}', i, 1, i % 2 = 1 from generate_series(301,333) i where i not in (317,318,319,320) on conflict (user_id, sticker_id) do update set count = 1, pasted = excluded.pasted;")
        q(f"insert into public.user_stickers(user_id, sticker_id, count, pasted) values ('{uid}',1084,1,true),('{uid}',1305,1,true),('{uid}',1094,1,true),('{uid}',1141,1,false),('{uid}',154,1,true),('{uid}',160,1,true),('{uid}',174,1,true) on conflict (user_id, sticker_id) do update set count=1, pasted=excluded.pasted;")
        pg.reload(); pg.wait_for_timeout(900)
        if pg.locator(".intro").count(): pg.locator(".intro").click()
        pg.wait_for_timeout(1500)
        if pg.locator(".daily").count(): pg.keyboard.press("Escape"); pg.mouse.click(5, 5)
        for _ in range(3):
            if pg.locator(".reward-box").count(): pg.locator(".reward-box button.reward-close").click(); pg.wait_for_timeout(400)
        def openpage(kind, n):
            pg.evaluate(f"(async () => {{ const a = await import('/js/album.js?v=' + {V}); const d = await import('/js/data.js?v=' + {V}); a.openAt(d.SPREADS.findIndex((x) => x.kind === '{kind}')); window.__nav('album'); }})()")
            pg.wait_for_timeout(2600); shot(n)
        q(f"insert into public.user_stickers(user_id, sticker_id, count, pasted, gold_page) values ('{uid}',1086,1,false,false),('{uid}',1115,1,true,true),('{uid}',1141,1,true,true) on conflict (user_id, sticker_id) do update set count=1, pasted=excluded.pasted, gold_page=excluded.gold_page;")
        pg.reload(); pg.wait_for_timeout(1200)
        if pg.locator(".intro").count(): pg.locator(".intro").click()
        pg.wait_for_timeout(2600)
        for _ in range(3):
            if pg.locator(".reward-box").count(): pg.locator(".reward-box button.reward-close").click(); pg.wait_for_timeout(400)
        if pg.locator(".daily").count(): pg.keyboard.press("Escape"); pg.mouse.click(5, 5); pg.wait_for_timeout(400)
        pg.evaluate("window.__nav('album')"); pg.wait_for_timeout(2000)
        shot("00_vor_stapel")
        pg.locator('.stack').first.click(force=True)
        pg.wait_for_timeout(800)
        t = pg.locator('.tray .stk').filter(has=pg.locator('.no', has_text='G86'))
        if t.count():
            t.first.click(force=True); pg.wait_for_timeout(900); shot("00a_gold_wohin")
            pg.locator(".goldplace-box button", has_text="Auf die Gold-Seite").click(); pg.wait_for_timeout(2600); shot("00b_gold_seite")
            print(name, "Gold-Seite gespeichert:", q(f"select pasted||'/'||gold_page from public.user_stickers where user_id='{uid}' and sticker_id=1086;"))
        else: print(name, "Gold 86 nicht im Stapel gefunden")
        openpage('team:u18', '01_u18'); openpage('team:herren', '02_herren'); openpage('team:herren:2', '02b_herren2'); openpage('team:u18:2', '02c_u18_2')
        openpage('special', '03_fizzy_gold'); openpage('legends', '04_legenden')
        pg.evaluate(f"(async () => {{ const a = await import('/js/album.js?v=' + {V}); const d = await import('/js/data.js?v=' + {V}); a.openAt(d.spreadOf(84)); window.__nav('album'); }})()"); pg.wait_for_timeout(2600); shot("05_gold_ueber_84")
        pg.evaluate(f"(async () => {{ const a = await import('/js/album.js?v=' + {V}); const d = await import('/js/data.js?v=' + {V}); a.openAt(d.spreadOf(94)); window.__nav('album'); }})()"); pg.wait_for_timeout(2600); shot("06_gold_trainer_94")
        pg.evaluate("window.__nav('home')"); pg.wait_for_timeout(1200); shot("07_home")
        for _ in range(3):
            if pg.locator(".reward-box").count(): pg.locator(".reward-box button.reward-close").click(); pg.wait_for_timeout(500)
        pg.evaluate("window.__nav('more')"); pg.wait_for_timeout(900); pg.locator("button", has_text="Glückssticker").first.click(); pg.wait_for_timeout(1200); shot("08_glueckssticker"); pg.locator(".modal button", has_text="Alles klar").click()
        # Pass: hohe XP -> Belohnungen
        q(f"update public.user_state set bonus_xp = bonus_xp + 30000, level_claimed = 0 where user_id = '{uid}';")
        pg.reload(); pg.wait_for_timeout(900)
        if pg.locator(".intro").count(): pg.locator(".intro").click()
        pg.wait_for_timeout(4500); shot("09_pass_belohnung")
        if pg.locator(".reward-box").count():
            pg.locator(".reward-box button", has_text="Zum Pass").click(); pg.wait_for_timeout(1800)
        else:
            pg.evaluate("window.__nav('pass')"); pg.wait_for_timeout(1800)
        shot("10_pass")
        if pg.locator("button", has_text="Wunsch-Sticker auswählen").count():
            pg.locator("button", has_text="Wunsch-Sticker auswählen").click(); pg.wait_for_timeout(1500); shot("11_wunsch")
            raphael = pg.evaluate("[...document.querySelectorAll('.wish-box .stk .no')].some(x => x.textContent === 'S25')")
            pg.locator(".wish-box .stk").first.click(); pg.wait_for_timeout(600)
            pg.locator(".modal button", has_text="Ja, wählen").click(); pg.wait_for_timeout(1500); shot("12_wunsch_gewaehlt")
            print(name, "Raphael im Wunsch-Raster:", raphael)
        pg.evaluate("window.__nav('games')"); pg.wait_for_timeout(1200); shot("13_spiele")
        pg.locator(".g-penalty").first.click(); pg.wait_for_timeout(800); shot("14_penalty")
        pg.locator(".g3-start button").click(timeout=20000); pg.wait_for_timeout(700)
        vw, vh = pg.viewport_size["width"], pg.viewport_size["height"]
        for k in range(14):
            if not pg.locator(".g3").count(): break
            pg.mouse.move(vw / 2, vh * .8); pg.mouse.down(); pg.mouse.move(vw / 2 + (k % 3 - 1) * 60, vh * .55, steps=3); pg.mouse.move(vw / 2 + (k % 3 - 1) * 130, vh * .3, steps=3); pg.mouse.up(); pg.wait_for_timeout(2600)
        shot("15_penalty_ende")
        st = q(f"select score||'/'||xp from public.game_plays where user_id = '{uid}' and game = 'penalty';")
        print(name, "Penalty gespeichert:", st)
        pg.wait_for_timeout(800); pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
        pg.locator(".g-memory").first.click(); pg.wait_for_timeout(1200); shot("16_memory")
        pg.locator(".mem-card").nth(0).click(); pg.locator(".mem-card").nth(1).click(); pg.wait_for_timeout(300); shot("17_memory_offen")
        pg.locator(".mem-box button", has_text="Beenden").click(); pg.wait_for_timeout(500)
        # Wer ist das?
        pg.locator(".g-guess").first.click(); pg.wait_for_timeout(1200); shot("17a_werist")
        for k in range(5):
            pg.locator(".guess-opts .btn").first.click(); pg.wait_for_timeout(1900)
        shot("17b_werist_ende")
        st = q(f"select score||'/'||xp from public.game_plays where user_id = '{uid}' and game = 'guess';")
        print(name, "Wer-ist-das gespeichert:", st)
        pg.locator(".guess-box button", has_text="Beenden").click(); pg.wait_for_timeout(500)
        pg.evaluate("window.__nav('leader')"); pg.wait_for_timeout(1500); shot("18_rangliste_rahmen")
        q(f"update public.user_state set team = 9 where user_id = '{uid}';")
        pg.locator(".seg button", has_text="Teams").click(); pg.wait_for_timeout(1500); shot("19_team_rangliste")
        # entfernter Sticker Nr. 11: Feld mit Club-Logo; Fehlen-Zahl
        pg.evaluate("window.__nav('album')"); pg.wait_for_timeout(1500)
        pg.evaluate("(async()=>{const v=new URL(document.querySelector('script[type=module]').src).searchParams.get('v');(await import('/js/album.js?v='+v)).openAt(2)})()"); pg.evaluate("window.__nav('home')"); pg.wait_for_timeout(400); pg.evaluate("window.__nav('album')"); pg.wait_for_timeout(2000)
        shot("20_u9_ohne_11")
        print(name, "Feld 11 mit Logo:", pg.locator('.slot.retired[data-id="11"]').count())
        pg.evaluate("window.__nav('stickers')"); pg.wait_for_timeout(1200)
        if pg.locator(".ios-seg button", has_text="Fehlen").count(): pg.locator(".ios-seg button", has_text="Fehlen").click(); pg.wait_for_timeout(800)
        shot("21_fehlen")
        # Erklärung beim ersten Öffnen
        pg.evaluate("localStorage.setItem('grz.tiptest','1')"); pg.evaluate("window.__nav('pass')"); pg.wait_for_timeout(1500); shot("22_tipp_pass")
        pg.locator(".tip-box button").click(); pg.wait_for_timeout(400); pg.evaluate("localStorage.removeItem('grz.tiptest')")
        # Event-Kalender
        pg.evaluate("window.__nav('calendar')"); pg.wait_for_timeout(1800); shot("23_kalender")
        dn = pg.locator(".cal-door:not(.open):not(.locked):not(.missed)")
        print(name, "Türchen bereit:", dn.count())
        print(name, "Kalender-Stil:", pg.evaluate("() => { const d = document.querySelector('.cal-door'), w = document.querySelector('.cal-wrap'), g = document.querySelector('.cal-grid'); return [getComputedStyle(d).backgroundImage.slice(0, 60), getComputedStyle(w).paddingLeft, g.getAttribute('style'), w.className]; }"))
        if dn.count():
            dn.first.click(force=True); pg.wait_for_timeout(1500); shot("24_tuerchen")
            if pg.locator(".reward-box").count(): pg.locator(".reward-box button.reward-close").click(); pg.wait_for_timeout(500)
            print(name, "Türchen in DB:", q(f"select count(*) from public.cal_opens where user_id = '{uid}';"))
        # neue Sticker einzeln ansehen (Trainerkarten, Gold-Trainer, Raphael 1/1)
        pg.evaluate("""async () => {
          const v = [...document.scripts].map(s => s.src).find(s => /app[.]js/.test(s)).split('v=')[1];
          const im = await import('./js/images.js?v=' + v), st = await import('./js/store.js?v=' + v);
          const box = document.createElement('div'); box.id = 'probe';
          box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#222;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap';
          for (const id of [301, 304, 309, 317, 341, 176]) {
            const u = await im.stickerUrl(id, st.meta(id)); const i = document.createElement('img'); i.src = u || '';
            i.style.cssText = 'max-height:46vh;max-width:30vw;border-radius:8px'; box.append(i);
          }
          document.body.append(box);
        }""")
        pg.wait_for_timeout(1500); shot("25_neue_sticker"); pg.evaluate("document.getElementById('probe').remove()")
        # Belohnung im passenden Päckli (Gold)
        pg.evaluate("window.__nav('packs', { reward: [{ id: 1084, isNew: true }] })"); pg.wait_for_timeout(250); shot("26_gold_paeckli")
        pg.wait_for_timeout(2500); shot("27_gold_paeckli_offen")
        pg.evaluate("window.__nav('home')"); pg.wait_for_timeout(1500); shot("28_home_symbole")
        res[name] = errs
        c.close()
    b.close()
print("Fehler:", res)
