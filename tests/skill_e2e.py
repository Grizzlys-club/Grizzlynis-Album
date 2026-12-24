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
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=next((x for x in ('/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(x)), None), args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-video-capture=/tmp/fake.y4m", "--enable-unsafe-swiftshader"])
    c = b.new_context(viewport={"width": 1180, "height": 820}, permissions=["camera"])
    c.route(SUPA + "/**", handle)
    c.add_init_script("localStorage.setItem('grz.seen.u2.1','1')")
    pg = c.new_page()
    errs = []
    pg.on("console", lambda m: (m.type == "error" and "400" not in m.text and errs.append(m.text)) or (m.type in ("log","warning") and "skill" in m.text.lower() and print("LOG", m.text)))
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.goto("http://127.0.0.1:8765/")
    pg.get_by_placeholder("name@beispiel.ch").fill("barutti52@outlook.com")
    pg.get_by_role("button", name="Code per E-Mail senden").click()
    pg.locator("input.code-input").fill("123456"); pg.wait_for_timeout(900)
    if pg.locator("text=Zweiten Faktor einrichten").count() or pg.locator("text=Code aus der App").count():
        pg.locator("input.code-input").fill("000000")
    pg.wait_for_selector(".intro", timeout=15000); pg.locator(".intro").click()
    pg.wait_for_selector(".albumcard", timeout=15000)
    pg.wait_for_timeout(2600)
    if pg.locator(".reward-box").count(): pg.locator(".reward-box button.reward-close").click()
    pg.evaluate("window.__nav('skill')"); pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{OUTD}/sk_1_intro.png")
    pg.get_by_role("button", name="● Kamera einrichten").click()
    pg.wait_for_selector(".sk-stage", timeout=90000); pg.wait_for_timeout(3500); pg.screenshot(path=f"{OUTD}/sk_1b_einrichten.png"); print("Hilfe:", pg.locator(".sk-guide").inner_text()); pg.locator(".sk-start").click(); pg.wait_for_timeout(9000)
    pg.wait_for_timeout(3500); pg.screenshot(path=f"{OUTD}/sk_2_count.png")
    pg.wait_for_timeout(6000); pg.screenshot(path=f"{OUTD}/sk_3_rec.png")
    pg.wait_for_timeout(5000)
    pg.locator(".sk-stop").click(timeout=20000)
    pg.wait_for_timeout(5000); pg.screenshot(path=f"{OUTD}/sk_4_judge.png")
    print("Ergebnis:", pg.locator(".sk-judge").inner_text()[:600].replace("\n", " | "))
    b.close()
print("Fehler:", errs)
