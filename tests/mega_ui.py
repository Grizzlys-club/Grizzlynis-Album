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
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for name, vw, vh in [("handy", 844, 390), ("ipad", 1180, 820)]:
        bad = problems.setdefault(name, [])
        c = b.new_context(viewport={"width": vw, "height": vh}, has_touch=True)
        c.route(SUPA + "/**", handle)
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
        # --- Musik-Knopf vorhanden, Musik-Datei erreichbar
        shot("00_home")
        if not pg.locator(".music-chip").count(): bad.append("kein Musik-Knopf")
        st = pg.evaluate(f"(async () => (await import('/js/music.js?v=' + {V})).musicState())()")
        print(name, "Musik:", st)
        if not st.get("started"): bad.append("Musik startet nicht nach Beruehrung")
        pg.locator(".music-chip").click(timeout=5000); pg.wait_for_timeout(300)
        if pg.evaluate("localStorage.getItem('grz.music')") != "0": bad.append("Musik aus wird nicht gespeichert")
        pg.locator(".music-chip").click(); pg.wait_for_timeout(200)
        # --- Challenges: XP statt Päckli
        pg.evaluate("window.__nav('challenges')"); pg.wait_for_timeout(900); closeall(); shot("01_challenges")
        rw = " ".join(pg.locator(".goal .ft").all_inner_texts())
        if "PÄCKLI" in rw.upper() or "XP" not in rw: bad.append("Challenge-Belohnung nicht in XP: " + rw[:80])
        # --- Mega-Glücksrad
        q(f"update public.user_state set mega_spins = 2, wheel_day = null where user_id = '{uid}';")
        pg.evaluate("window.__nav('wheel')"); pg.wait_for_timeout(1200); closeall()
        if not pg.locator("button.mega-btn").count(): bad.append("kein Mega-Knopf")
        pg.locator("button.mega-btn").first.click(); pg.wait_for_timeout(700); shot("02_mega_rad")
        pg.locator("button.mega-btn").first.click(); pg.wait_for_timeout(9500)
        if pg.locator(".walkout").count(): pg.wait_for_timeout(1900); shot("03_mega_raphael"); pg.locator(".walkout").click(); pg.wait_for_timeout(500)
        pg.wait_for_timeout(900); shot("03_mega_gewinn")
        for _ in range(3):
            if pg.locator(".modal").count(): pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        left = q(f"select mega_spins from public.user_state where user_id = '{uid}';")
        if left != "1": bad.append("Mega-Dreh nicht abgezogen: " + left)
        txt = pg.locator(".wheel2 .txt").inner_text()
        print(name, "Mega-Ergebnis:", txt.replace("\n", " | ")[:140])
        if "Gewonnen" not in txt and "RAPHAEL" not in txt: bad.append("kein Mega-Ergebnis")
        # --- Belohnungs-Päckli: wegklicken -> bleibt bei Päckli
        pg.evaluate("Object.keys(localStorage).filter((k) => k.startsWith('grz.rewardq')).forEach((k) => localStorage.removeItem(k))")
        q(f"update public.user_state set packs = 1 where user_id = '{uid}';")
        pg.evaluate(f"""(async () => {{ const s = await import('/js/store.js?v=' + {V}); const ids = [...s.S.meta.keys()].filter((i) => s.S.meta.get(i).kind === 'goldv').slice(0, 2);
          const pass = await import('/js/pass.js?v=' + {V}); pass.rewardDialog({{ rewards: [{{ level: 3, title: 'Gold-Sticker' }}], cards: ids.map((id) => ({{ id, isNew: true }})) }}, window.__nav, true); }})()""")
        pg.wait_for_timeout(700); shot("04_belohnung_dialog")
        pg.locator(".reward-box button.reward-close").click(); pg.wait_for_timeout(400)
        n = pg.evaluate(f"(async () => (await import('/js/rewardq.js?v=' + {V})).rewardCount())()")
        if n != 1: bad.append(f"Belohnung nicht gemerkt: {n}")
        pg.evaluate("window.__nav('packs')"); pg.wait_for_timeout(1200); shot("05_paeckli_mit_belohnung")
        if not pg.locator(".reward-pack-btn").count(): bad.append("kein Belohnungs-Knopf bei Päckli")
        pg.locator(".reward-pack-btn").click(); pg.wait_for_timeout(700); shot("06_belohnung_bereit")
        pg.locator(".packs2 .side button.btn", has_text="Aufreissen").click(); pg.wait_for_timeout(2500)
        for _ in range(6):
            if pg.locator(".walkout").count(): pg.wait_for_timeout(1900); pg.locator(".walkout").click(); pg.wait_for_timeout(400)
            if pg.locator("text=Alle aufdecken").count(): pg.locator("text=Alle aufdecken").click(); pg.wait_for_timeout(900)
        pg.wait_for_timeout(800); shot("07_belohnung_offen")
        n = pg.evaluate(f"(async () => (await import('/js/rewardq.js?v=' + {V})).rewardCount())()")
        if n != 0: bad.append(f"Belohnung nach Öffnen noch da: {n}")
        nxt = pg.locator("button", has_text="Nächstes")
        if nxt.count():
            t = nxt.first.inner_text(); nxt.first.click(); pg.wait_for_timeout(900); shot("08_naechstes")
            if pg.locator("text=DEINE BELOHNUNG").count() or pg.locator("text=BELOHNUNG ·").count(): bad.append("Nächstes Päckli zeigt wieder die Belohnung")
            print(name, "Nächstes-Knopf:", t)
        # --- Zoomen im Album mit zwei Fingern
        pg.evaluate("window.__nav('album')"); pg.wait_for_timeout(1500); closeall()
        box = pg.locator(".book").bounding_box()
        cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        cdp = c.new_cdp_session(pg)
        def touch(kind, pts): cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})
        touch("touchStart", [(cx - 30, cy), (cx + 30, cy)])
        for k in range(1, 9): touch("touchMove", [(cx - 30 - k * 15, cy), (cx + 30 + k * 15, cy)]); pg.wait_for_timeout(30)
        tr = pg.evaluate("document.querySelector('.book').style.transform"); shot("09_zoom")
        print(name, "Zoom:", tr)
        if "scale" not in tr: bad.append("Zoomen geht nicht")
        touch("touchEnd", [])
        pg.wait_for_timeout(600)
        tr2 = pg.evaluate("document.querySelector('.book').style.transform")
        if tr2: bad.append("nach Loslassen nicht zurück: " + tr2)
        # --- Gold-Seite statt Fizzy
        pg.evaluate(f"(async () => {{ const a = await import('/js/album.js?v=' + {V}); const d = await import('/js/data.js?v=' + {V}); a.openAt(d.SPREADS.findIndex((x) => x.kind === 'special')); window.__nav('album'); }})()")
        pg.wait_for_timeout(1800); shot("10_gold_seite")
        # --- Eventkarten-Galerie
        q(f"insert into public.user_stickers(user_id, sticker_id, count) values ('{uid}',180,1),('{uid}',210,2) on conflict (user_id, sticker_id) do update set count = excluded.count;")
        pg.reload(); pg.wait_for_timeout(900)
        if pg.locator(".intro").count(): pg.locator(".intro").click()
        pg.wait_for_timeout(1200); closeall()
        pg.evaluate("window.__nav('eventcards')"); pg.wait_for_timeout(1500); shot("11_eventkarten")
        if pg.locator(".ec-sec").count() != 4: bad.append("Eventkarten-Abschnitte: %d" % pg.locator(".ec-sec").count())
        tray = pg.evaluate(f"(async () => (await import('/js/store.js?v=' + {V})).trayIds().filter((i) => i === 180 || i === 210).length)()")
        if tray: bad.append("Eventkarten im Einklebe-Stapel")
        pct = pg.evaluate(f"(async () => (await import('/js/data.js?v=' + {V})).FIELD_TOTAL)()")
        print(name, "Felder:", pct)
        if pct != 226: bad.append(f"Felder {pct} statt 226")
        # --- Nummern 152-194
        nr = pg.evaluate(f"(async () => {{ const d = await import('/js/data.js?v=' + {V}); return [d.dispNo(301), d.dispNo(321), d.dispNo(341), d.dispNo(362), d.dispNo(77)]; }})()")
        if nr != [152, 172, 173, 194, 77]: bad.append(f"Nummern {nr}")
        # --- Penalty
        pg.evaluate("window.__nav('games')"); pg.wait_for_timeout(1000); closeall()
        pg.locator(".game-card, button", has_text="Penalty").first.click(); pg.wait_for_timeout(800)
        pg.locator(".pen-zone").nth(0).click(); pg.wait_for_timeout(250); shot("12_penalty")
        pg.locator(".pen-shoot").click(); pg.wait_for_timeout(600); shot("13_penalty_schuss")
        pg.wait_for_timeout(1500)
        if pg.locator(".pen-dots i.goal, .pen-dots i.miss").count() != 1: bad.append("Penalty-Schuss nicht gezählt")
        # Schussuhr: nichts tun -> zu spät
        pg.wait_for_timeout(4800)
        if pg.locator(".pen-dots i.goal, .pen-dots i.miss").count() != 2: bad.append("Schussuhr läuft nicht ab")
        shot("14_penalty_zu_spaet")
        pg.locator("button", has_text="Beenden").click(); pg.wait_for_timeout(400)
        # --- Quiz unten erreichbar
        pg.evaluate("window.__nav('quiz')"); pg.wait_for_timeout(1500); shot("15_quiz")
        last = pg.locator(".answer").last.bounding_box()
        if not last or last["y"] + last["height"] > vh + 1: bad.append("Quiz-Antwort D abgeschnitten")
        if errs: bad.extend(errs[:5])
        c.close()
    b.close()
print("Fehler:", problems)
sys.exit(1 if any(problems.values()) else 0)
