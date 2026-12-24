#!/usr/bin/env python3
"""Fehler-Suche: jeder Bildschirm auf mehreren Geraete-Groessen.
Prueft Konsolen-Fehler, Elemente ausserhalb des Bildschirms und abgeschnittene Texte.
Aufruf: python3 tests/sweep.py <web-ordner> <bilder-ordner> <ausgabe-ordner>
"""
import os, re, sys, json
src = open(os.path.join(os.path.dirname(__file__), "e2e_mock.py")).read()
head = src[: src.index("serve()\nseed_images()")]
sys.argv = [sys.argv[0]] + sys.argv[1:4]
exec(head)
serve()
seed_images()
from playwright.sync_api import sync_playwright

SIZES = [("se_quer", 667, 375, True), ("iphone_quer", 844, 390, True), ("iphone_safari", 844, 340, True),
         ("ipad", 1180, 820, True), ("laptop", 1440, 900, False), ("schmal_desktop", 690, 900, False)]
SCREENS = ["home", "album", "packs", "stickers", "trade", "challenges", "quiz", "wheel", "leader", "dream", "cert", "myteam", "more", "admin", "pass", "games", "calendar", "badges"]

CHECK = """() => {
  const W = innerWidth, H = innerHeight, out = [];
  const vis = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05; };
  for (const e of document.querySelectorAll('button, .btn, .panel, .display, .label, .htab, .tile2, .chip, h2, input, .stk, .circle-btn')) {
    if (!vis(e) || e.closest('.adm-nav, .stk-row, .tvbg, .ticker, .tvticker, .intro, .scroll, .page, .grid, .tray, .fan, .reveal, .pile')) continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > W + 2 || r.bottom > H + 2 || r.left < -2 || r.top < -2) out.push(['raus', e.className || e.tagName, (e.innerText || '').slice(0, 30), Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]);
  }
  for (const e of document.querySelectorAll('.display, .label, .t, .tt, .tname, .s')) {
    if (!vis(e) || e.closest('.tvticker, .ticker, .tvbg')) continue;
    if (e.scrollWidth > e.clientWidth + 3 && getComputedStyle(e).overflow !== 'visible' && getComputedStyle(e).textOverflow !== 'ellipsis') out.push(['abgeschnitten', e.className, (e.innerText || '').slice(0, 30)]);
  }
  const sx = document.scrollingElement.scrollWidth > W + 2;
  if (sx) out.push(['seite scrollt seitlich', document.scrollingElement.scrollWidth]);
  return out;
}"""

report = {}
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=next((x for x in ('/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(x)), None))
    for name, w, hgt, touch in SIZES:
        c = browser.new_context(viewport={"width": w, "height": hgt}, has_touch=touch, is_mobile=False)
        c.route(SUPA + "/**", handle)
        c.add_init_script("localStorage.setItem('grz.seen.u2.1','1')")
        pg = c.new_page()
        errs = []
        pg.on("console", lambda m, errs=errs: m.type == "error" and "400" not in m.text and errs.append(m.text))
        pg.on("pageerror", lambda e, errs=errs: errs.append("pageerror: " + str(e)))
        pg.goto("http://127.0.0.1:8765/")
        pg.get_by_placeholder("name@beispiel.ch").fill("barutti52@outlook.com")
        pg.get_by_role("button", name="Code per E-Mail senden").click()
        pg.locator("input.code-input").fill("123456")
        pg.wait_for_selector("input.code-input >> nth=0", timeout=15000)
        pg.wait_for_timeout(800)
        if pg.locator("text=Zweiten Faktor einrichten").count() or pg.locator("text=Code aus der App").count():
            pg.locator("input.code-input").fill("000000")
        pg.wait_for_selector(".intro", timeout=15000)
        pg.locator(".intro").click()
        pg.wait_for_selector(".albumcard", timeout=15000)
        pg.wait_for_timeout(1200)
        res = {}
        for s in SCREENS:
            for _ in range(3):   # offene Belohnungs-/Erklärungsfenster schliessen
                b = pg.locator(".reward-box button.reward-close, .tip-box button")
                if b.count(): b.first.click(force=True); pg.wait_for_timeout(300)
            pg.evaluate("(s) => window.__nav && window.__nav(s)", s)
            pg.wait_for_timeout(1500)
            problems = pg.evaluate(CHECK)
            pg.screenshot(path=os.path.join(OUT, f"{name}__{s}.png"))
            if problems:
                res[s] = problems[:6]
        res["_errors"] = errs[:10]
        report[name] = res
        print(name, "Probleme:", sum(len(v) for k, v in res.items() if k != "_errors"), "Fehler:", len(errs))
        c.close()
    browser.close()
json.dump(report, open(os.path.join(OUT, "report.json"), "w"), indent=1, ensure_ascii=False)
