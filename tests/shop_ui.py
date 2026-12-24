#!/usr/bin/env python3
"""019/Weihnachts-Update: Mega-Glücksrad, Belohnungs-Päckli-Warteschlange, Zoomen im Album, Penalty, Eventkarten, Challenges."""
import os, sys, subprocess, json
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
problems = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=next((x for x in ('/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(x)), None))
    for name, vw, vh in [("handy", 844, 390), ("ipad", 1180, 820)]:
        bad = problems.setdefault(name, [])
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
        pg.wait_for_selector(".intro, .albumcard", timeout=15000)
        try:
            if pg.locator(".intro").count(): pg.locator(".intro").click(timeout=4000)
        except Exception: pass
        pg.wait_for_selector(".albumcard", timeout=15000)
        uid = q("select id from public.profiles where email='barutti52@outlook.com';")
        shot = lambda n: pg.screenshot(path=f"{OUTD}/m_{name}_{n}.png")
        def closeall():
            for _ in range(4):
                bt = pg.locator(".reward-box button.reward-close, .tip-box button")
                if bt.count(): bt.first.click(); pg.wait_for_timeout(300)
            if pg.locator(".daily").count(): pg.keyboard.press("Escape"); pg.mouse.click(5, 5)
        closeall()
        # --- Admin: Geschenke-Tab
        pg.wait_for_timeout(1800); closeall()
        pg.evaluate("window.__nav('admin')"); pg.wait_for_timeout(1200); closeall()
        shot("19_admin"); print("ADMIN", pg.locator(".segmented").count(), pg.evaluate("document.querySelector(\".screen\") && document.querySelector(\".screen\").innerText.slice(0,200)"))
        pg.locator(".adm-nav button", has_text="Geschenke").click(); pg.wait_for_timeout(1500); shot("20_admin_geschenke")
        if not pg.locator(".ag-kind").count(): bad.append("Geschenk-Formular fehlt")
        pg.locator(".ag-picker input").filter(visible=True).first.fill("173"); pg.wait_for_timeout(500); shot("21_admin_suche")
        if not pg.locator(".ag-res").count(): bad.append("Sticker-Suche findet Nr. 173 nicht")
        pg.locator(".adm-nav button", has_text="Übersicht").click(); pg.wait_for_timeout(1500); shot("22_admin_uebersicht")
        if not pg.locator(".ag-tr").count(): bad.append("Übersicht leer")
        # Geschenk an sich selbst + nächstes Päckli
        pg.evaluate(f"""(async () => {{ const sb = await import('/js/sb.js?v=' + {V});
          await sb.rpc('admin_gift', {{ p_user: '{uid}', p_kind: 'gold', p_amount: 2, p_ids: null, p_message: 'Alles Gute zum Geburtstag!' }});
          await sb.rpc('admin_set_next_pack', {{ p_user: '{uid}', p_ids: [1084, 176] }}); }})()""")
        pg.evaluate("window.__nav('home')"); pg.reload(); pg.wait_for_timeout(900)
        try:
            if pg.locator(".intro").count(): pg.locator(".intro").click(timeout=3000)
        except Exception: pass
        pg.wait_for_timeout(3000); print("GIFTS", pg.evaluate(f"(async () => {{ const s = await import('/js/store.js?v=' + {V}); return [s.S.state && s.S.state.gifts, document.querySelectorAll('.modal').length, location.hash]; }})()"), errs[-3:]); shot("22b_nach_reload")
        pg.wait_for_selector(".gift-box", timeout=9000); pg.wait_for_timeout(600); shot("23_geschenk")
        pg.locator(".gift-box button", has_text="Auspacken").click(); pg.wait_for_timeout(1600); shot("24_geschenk_offen")
        if not pg.locator(".gift-box button", has_text="aufreissen").count(): bad.append("Geschenk zeigt keine Karten")
        pg.locator(".gift-box button", has_text="aufreissen").click(); pg.wait_for_timeout(2500)
        for _ in range(5):
            if pg.locator(".walkout").count(): pg.wait_for_timeout(1900); pg.locator(".walkout").click(); pg.wait_for_timeout(400)
            if pg.locator("text=Alle aufdecken").count(): pg.locator("text=Alle aufdecken").click(); pg.wait_for_timeout(900)
        shot("25_geschenk_karten")
        q(f"update public.user_state set packs = 3 where user_id = '{uid}';")
        r = pg.evaluate(f"(async () => (await (await import('/js/sb.js?v=' + {V})).rpc('open_pack')).cards.map((c) => c.id))()")
        print(name, "festgelegtes Päckli:", r)
        if r[:2] != [1084, 176]: bad.append(f"nächstes Päckli falsch: {r}")
        # --- Shop
        q(f"update public.user_state set coins = 3000, owned = '{{}}', equip = '{{}}' where user_id = '{uid}';")
        pg.reload(); pg.wait_for_timeout(1500); closeall()
        if not pg.locator(".coin-chip").count(): bad.append("kein Coin-Knopf")
        pg.locator(".coin-chip").click(); pg.wait_for_timeout(1600); pg.wait_for_timeout(1500); closeall(); shot("30_shop")
        pg.locator(".shop-nav button", has_text="App-Designs").click(); pg.wait_for_timeout(500)
        pg.locator('.shop-grid [data-item="theme:gold"] .shop-act .btn.gold').click(); pg.wait_for_timeout(400)
        pg.locator(".modal button", has_text="kaufen").click(); pg.wait_for_timeout(1500); shot("31_shop_gold")
        if pg.evaluate("document.documentElement.dataset.theme") != "gold": bad.append("Design nicht aktiv")
        pg.locator(".shop-nav button", has_text="Startseite").click(); pg.wait_for_timeout(300)
        pg.locator('.shop-grid [data-item="homebg:schnee"] .shop-act .btn.gold').click(); pg.wait_for_timeout(300)
        pg.locator(".modal button", has_text="kaufen").click(); pg.wait_for_timeout(1200)
        pg.locator(".shop-nav button", has_text="Album").click(); pg.wait_for_timeout(300)
        pg.locator('.shop-grid [data-item="cover:retro"] .shop-act .btn.gold').click(); pg.wait_for_timeout(300)
        pg.locator(".modal button", has_text="kaufen").click(); pg.wait_for_timeout(1200); shot("32_shop_album")
        coins = q(f"select coins from public.user_state where user_id = '{uid}';")
        print(name, "Coins übrig:", coins)
        soll = 3000 - int(q("select sum(public.shop_x) from (select private.shop_price(id) shop_x from public.shop_items where id in ('theme:gold','homebg:schnee','cover:retro')) public;"))
        if int(coins) != soll: bad.append("Coins falsch: " + coins)
        pg.evaluate("window.__nav('home')"); pg.wait_for_timeout(1500); shot("33_home_designs")
        pg.evaluate("window.__nav('album')"); pg.wait_for_timeout(1500); closeall(); shot("34_album_gold")
        # --- Fusion
        q(f"insert into public.user_stickers(user_id, sticker_id, count) select '{uid}', i, 3 from generate_series(2, 8) i on conflict (user_id, sticker_id) do update set count = 3;")
        pg.reload(); pg.wait_for_timeout(1500); closeall()
        pg.evaluate("window.__nav('fusion')"); pg.wait_for_timeout(1000); shot("40_fusion")
        pg.locator("button", has_text="Automatisch füllen").click(); pg.wait_for_timeout(300); shot("41_fusion_voll")
        pg.locator("button", has_text="Verschmelzen").click(); pg.wait_for_timeout(2600)
        if pg.locator(".walkout").count(): pg.wait_for_timeout(1900); pg.locator(".walkout").click(); pg.wait_for_timeout(500)
        shot("42_fusion_ergebnis")
        if not pg.locator(".fu-result").count(): bad.append("Fusion ohne Ergebnis")
        if errs: bad.extend(errs[:5])
        c.close()
    b.close()
print("Fehler:", problems)
sys.exit(1 if any(problems.values()) else 0)
