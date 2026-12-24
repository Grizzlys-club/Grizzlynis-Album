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
    for name, vw, vh in [("ipad", 1180, 820)]:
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
        q(f"update public.user_state set special_packs = 2, packs = 3, streak = 6, last_day = (now() at time zone 'Europe/Zurich')::date - 1 where user_id = '{uid}';")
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
        cdp = c.new_cdp_session(pg); cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        pg.evaluate("""() => { window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask', buffered: false }); }""")
        def measure(label, fn, wait=2500):
            pg.evaluate("window.__lt = []")
            fn(); pg.wait_for_timeout(wait)
            lt = pg.evaluate("window.__lt")
            print(f"{label:28s} lange Aufgaben: {len(lt):3d}  Summe {sum(lt):6.0f} ms  längste {max(lt) if lt else 0:5.0f} ms")
        measure("Start", lambda: pg.evaluate("window.__nav('home')"))
        measure("Album öffnen", lambda: pg.evaluate("window.__nav('album')"))
        for i in range(4):
            measure(f"Umblättern {i+1}", lambda: pg.locator("button[aria-label='Weiterblättern'], .album .next, button:has-text('›')").last.click(), 1800)
        measure("Tauschen öffnen", lambda: pg.evaluate("window.__nav('trade')"))
        cdp.send("Profiler.enable"); cdp.send("Profiler.start")
        measure("Partner öffnen", lambda: pg.locator(".trade-partner").first.click(), 3000)
        measure("Warten (Bilder laden)", lambda: None, 8000)
        prof = cdp.send("Profiler.stop")["profile"]
        import collections
        nodes = {n["id"]: n for n in prof["nodes"]}
        self_t = collections.Counter()
        dt = prof["timeDeltas"]
        for sid, d in zip(prof["samples"], dt):
            cf = nodes[sid]["callFrame"]; self_t[(cf["functionName"] or "(anon)") + " " + cf["url"].split("/")[-1].split("?")[0] + ":" + str(cf["lineNumber"])] += d
        for k, v in self_t.most_common(14): print(f"  {v/1000:7.0f} ms  {k}")
        measure("Sticker antippen x4", lambda: [pg.locator(".bsec.want .pick-grid .stk").nth(i).click() for i in range(4)], 800)
        pg.evaluate("""() => { window.__prof = []; const o = performance.now(); }""")
        tl = pg.evaluate("""async () => { const t0 = performance.now(); document.querySelector('.bsec.want .pick-grid .stk').click(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - t0; }""")
        print("ein Antippen bis neu gezeichnet:", round(tl), "ms")
        measure("Galerie/Sammlung", lambda: pg.evaluate("window.__nav('collection')"), 3000)
        measure("Päckli öffnen", lambda: (pg.evaluate("window.__nav('home')"), pg.wait_for_timeout(800), pg.locator(".packcard, button:has-text('Öffnen')").first.click()), 4000)
        res[name] = errs
        c.close()
    b.close()
print("Fehler:", res)
