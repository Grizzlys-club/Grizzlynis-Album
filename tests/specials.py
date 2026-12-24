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
    b = p.chromium.launch(executable_path=next((x for x in ('/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(x)), None))
    c = b.new_context(viewport={"width": 1180, "height": 820}, has_touch=True)
    c.route(SUPA + "/**", handle)
    c.add_init_script("localStorage.setItem('grz.seen.u2.1','1')")
    pg = c.new_page()
    pg.add_locator_handler(pg.locator('.reward-box button.reward-close'), lambda b: b.click())   # Belohnungsfenster wegklicken, wann immer es kommt
    errs = []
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
    q(f"""insert into public.user_stickers(user_id, sticker_id, count, pasted)
          select '{uid}', i, 1, i in (152,154,160,161,180,210) from generate_series(1,198) i where i % 3 = 0 or i > 151
          on conflict (user_id, sticker_id) do update set count = 1, pasted = excluded.pasted;""")
    pg.reload(); pg.wait_for_timeout(500)
    if pg.locator(".intro").count(): pg.locator(".intro").click()
    pg.wait_for_selector(".albumcard", timeout=15000); pg.wait_for_timeout(800)
    # einzelne Spezial-Sticker als Bilder
    pg.evaluate("""async () => {
      const V = new URL(document.querySelector('script[type=module]').src).searchParams.get('v');
      const im = await import('/js/images.js?v=' + V); const st = await import('/js/store.js?v=' + V);
      const box = document.createElement('div'); box.id = 'spx';
      box.style.cssText = 'position:fixed;inset:0;z-index:999;background:#222;display:flex;flex-wrap:wrap;gap:8px;padding:8px;align-content:flex-start';
      document.body.append(box);
      for (const id of [1084,160,176,190,197,301,304,341,1301,1342,260,265,180,210]) {
        const u = await im.stickerUrl(id, st.meta(id)); if (!u) { console.error('KEIN BILD ' + id); continue; }
        const i = new Image(); i.src = u; i.style.height = id === 159 ? '190px' : '262px'; box.append(i);
      }
    }""")
    pg.wait_for_timeout(1500); pg.screenshot(path=f"{OUTD}/sp_alle.png", full_page=True)
    pg.evaluate("document.getElementById('spx').remove()")
    # Album Spezialseite
    pg.evaluate("""async () => { const V = new URL(document.querySelector('script[type=module]').src).searchParams.get('v'); const a = await import('/js/album.js?v=' + V); const d = await import('/js/data.js?v=' + V); a.openAt(d.SPREADS.findIndex((x) => x.kind === 'special')); window.__nav('album'); }""")
    pg.wait_for_timeout(1200); pg.screenshot(path=f"{OUTD}/sp_albumseite.png")
    # Meine Sticker (Abteile)
    pg.evaluate("window.__nav('stickers')"); pg.wait_for_timeout(800)
    pg.get_by_role("button", name="Alle").first.click() if pg.get_by_role("button", name="Alle").count() else None
    pg.locator("button", has_text="Alle (").first.click(); pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{OUTD}/sp_sticker.png", full_page=False)
    pg.mouse.wheel(0, 4000); pg.wait_for_timeout(800); pg.screenshot(path=f"{OUTD}/sp_sticker_unten.png")
    # Enthuellung
    pg.evaluate("window.__nav('home')"); pg.wait_for_timeout(500)
    pg.evaluate("""async () => { const V = new URL(document.querySelector('script[type=module]').src).searchParams.get('v'); const p = await import('/js/packs.js?v=' + V); const st = await import('/js/store.js?v=' + V); window.__wo = p.walkout(160, st.meta(160)); }""")
    pg.wait_for_timeout(2300); pg.screenshot(path=f"{OUTD}/sp_walkout_gold.png")
    pg.mouse.click(600, 400); pg.wait_for_timeout(500)
    pg.evaluate("""async () => { const V = new URL(document.querySelector('script[type=module]').src).searchParams.get('v'); const p = await import('/js/packs.js?v=' + V); const st = await import('/js/store.js?v=' + V); p.walkout(159, st.meta(159)); }""")
    pg.wait_for_timeout(2300); pg.screenshot(path=f"{OUTD}/sp_walkout_trio.png")
    pg.mouse.click(600, 400); pg.wait_for_timeout(400)
    # Sounds: offline rendern und Pegel pruefen
    sp = c.new_page(); sp.goto("about:blank")
    lv = sp.evaluate("""async (src) => {
      const res = {};
      const names = ['flip','tear','rip','paste','pop','tick','shine','legend','win','fanfare','intro'];
      for (const n of names) {
        const off = new OfflineAudioContext(2, 44100 * 3, 44100);
        const code = src.replace("const AC = window.AudioContext || window.webkitAudioContext;", "const AC = function(){ return window.__off; };").replace("ac = new AC({ latencyHint: 'interactive' });", "ac = window.__off;");
        window.__off = off;
        const mod = await import('data:text/javascript;base64,' + btoa(unescape(encodeURIComponent(code + '\\n//' + n + Math.random()))));
        mod.play(n, 0.8);
        const buf = await off.startRendering();
        let peak = 0, sum = 0; const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += a * a; }
        res[n] = [+peak.toFixed(3), +Math.sqrt(sum / d.length).toFixed(4)];
      }
      return res;
    }""", open(os.path.join(sys.argv[1], 'js/audio.js')).read())
    print("Sounds [Spitze, RMS]:", lv)
    b.close()
print("Fehler:", errs)
