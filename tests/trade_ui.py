#!/usr/bin/env python3
"""Tauschen von A bis Z: Partner, Auswahl ohne Flackern, Vorschlag, Prüfen, Senden, Annehmen."""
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
    for name, vw, vh in [("iphone", 844, 390), ("ipad", 1180, 820)]:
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
        shot = lambda n: pg.screenshot(path=f"{OUTD}/t_{name}_{n}.png")
        if pg.locator(".daily").count(): pg.keyboard.press("Escape"); pg.mouse.click(5, 5)
        pg.wait_for_timeout(400)
        kol = '99999999-9999-9999-9999-999999999999'
        q(f"update public.user_stickers set pasted_at = now() where user_id = '{uid}' and pasted;")
        q(f"update public.user_stickers set pasted = true, pasted_at = now() where user_id = '{kol}' and sticker_id < 40;")
        q(f"update public.profiles set avatar = 3 where id = '{kol}';")
        q(f"insert into public.activity(day, user_id, packs) select (now() at time zone 'Europe/Zurich')::date - g, '{uid}', (g * 7) % 11 + 1 from generate_series(0, 13) g on conflict do nothing;")
        q("delete from public.duels;")
        # Duell vom Kollegen an den Admin
        q(f"set request.jwt.claims = '{{\"sub\":\"{kol}\",\"role\":\"authenticated\"}}'; select public.duel_create('{uid}');")
        q("delete from public.trades;")
        # Kollege hat auch Spezial- und Camp-Sticker doppelt, die dem Admin fehlen
        q(f"insert into public.user_stickers(user_id, sticker_id, count) values ('{kol}',160,2),('{kol}',262,2),('{kol}',215,2) on conflict (user_id, sticker_id) do update set count = 2;")
        q(f"delete from public.user_stickers where user_id = '{uid}' and sticker_id in (160,262,215);")
        pg.evaluate("window.__nav('trade')"); pg.wait_for_timeout(1800); shot("01_partner")
        pg.locator(".trade-partner").first.click(); pg.wait_for_timeout(2000); shot("02_auswahl")
        n_want = pg.locator(".bsec.want .pick-grid").first.locator(".stk").count()
        n_give = pg.locator(".bsec.give .pick-grid").first.locator(".stk").count()
        specials = pg.evaluate("[...document.querySelectorAll('.bsec.want .stk .no')].map(x=>x.textContent).filter(t=>t.startsWith('S')).length")
        # mehrmals antippen: Scroll-Position muss bleiben, kein Neuaufbau
        pg.evaluate("document.querySelector('.bsec.give').scrollTop = 80"); pg.wait_for_timeout(300)
        sc0 = pg.evaluate("document.querySelector('.bsec.give').scrollTop")
        first_el = pg.evaluate("window.__firstGive = document.querySelector('.bsec.give .stk'); 1")
        pg.locator(".bsec.give .pick-grid .stk").nth(2).click(); pg.locator(".bsec.give .pick-grid .stk").nth(3).click(); pg.wait_for_timeout(300)
        sc1 = pg.evaluate("document.querySelector('.bsec.give').scrollTop")
        same = pg.evaluate("window.__firstGive === document.querySelector('.bsec.give .stk')")
        shot("03_gibst_gewaehlt")
        pg.locator(".bsec.want .pick-grid .stk").nth(0).click(); pg.locator(".bsec.want .pick-grid .stk").nth(1).click(); pg.wait_for_timeout(300)
        bar = pg.evaluate("[document.querySelectorAll('.builder-bar .bb-side:not(.get) .stk').length, document.querySelectorAll('.builder-bar .bb-side.get .stk').length, document.querySelector('.bb-fair').textContent, document.querySelector('.builder-bar .btn').disabled]")
        shot("04_beide_gewaehlt")
        # aus der Leiste wieder entfernen
        pg.locator(".builder-bar .bb-side.get .stk").first.click(); pg.wait_for_timeout(200)
        bar2 = pg.evaluate("document.querySelectorAll('.builder-bar .bb-side.get .stk').length")
        pg.locator("button", has_text="Vorschlag").click(); pg.wait_for_timeout(400); shot("05_vorschlag")
        bar3 = pg.evaluate("[document.querySelectorAll('.builder-bar .bb-side:not(.get) .stk').length, document.querySelectorAll('.builder-bar .bb-side.get .stk').length]")
        pg.locator(".builder-bar .btn").click(); pg.wait_for_timeout(900); shot("06_pruefen")
        pg.locator(".modal button", has_text="Jetzt senden").click(); pg.wait_for_timeout(1800); shot("07_gesendet")
        t = q("select array_length(give_ids,1)||'/'||array_length(want_ids,1)||' '||status from public.trades order by created_at desc limit 1;")
        # Kollege nimmt an
        tid = q("select id from public.trades order by created_at desc limit 1;")
        q(f"set request.jwt.claims = '{{\"sub\":\"{kol}\",\"role\":\"authenticated\"}}'; select public.respond_trade('{tid}', true);")
        st = q(f"select status from public.trades where id = '{tid}';")
        # Gegenangebot-Weg: Kollege schickt ein Angebot, Admin ändert es
        w2 = q(f"select string_agg(sticker_id::text, ',') from (select sticker_id from public.user_stickers where user_id = '{uid}' and count >= 2 and sticker_id <= 151 and sticker_id not in (select sticker_id from public.user_stickers where user_id = '{kol}' and count > 0) order by sticker_id desc limit 2) x;")
        g2 = q(f"select string_agg(sticker_id::text, ',') from (select sticker_id from public.user_stickers where user_id = '{kol}' and count >= 2 and sticker_id <= 151 order by sticker_id desc limit 2) x;")
        q(f"set request.jwt.claims = '{{\"sub\":\"{kol}\",\"role\":\"authenticated\"}}'; select public.create_trade_multi('{uid}', array[{g2}], array[{w2}], null);")
        pg.locator("button", has_text="↻").click(); pg.wait_for_timeout(1500)
        pg.locator(".trade-tabs button", has_text="Tauschen").click(); pg.wait_for_timeout(600); shot("08_partner_mit_angebot")
        if pg.locator(".trade-inbox").count(): pg.locator(".trade-inbox").click()
        else: pg.locator(".trade-tabs button", has_text="Angebote").click()
        pg.wait_for_timeout(800); shot("09_angebote")
        pg.locator("button", has_text="Ändern").first.click(); pg.wait_for_timeout(1800); shot("10_gegenangebot")
        pre = pg.evaluate("[document.querySelectorAll('.stk.picked').length]")
        print(name, {"want": n_want, "give": n_give, "specials_im_angebot": specials, "scroll_bleibt": abs(sc1-sc0) < 2, "kein_neuaufbau": same,
                     "leiste": bar, "nach_entfernen": bar2, "vorschlag": bar3, "gespeichert": t, "angenommen": st, "gegenangebot_vorbelegt": pre})
        res[name] = errs
        c.close()
    b.close()
print("Fehler:", res)
