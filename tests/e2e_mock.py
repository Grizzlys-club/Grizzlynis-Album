#!/usr/bin/env python3
"""End-to-End-Test der Web-App gegen eine lokale Postgres-DB mit denselben Sicherheitsregeln.

Supabase (Auth, REST, Storage) wird im Browser abgefangen und nachgebildet. Die Datenbank-
Funktionen laufen echt als Rolle «authenticated» mit JWT-Claims, die Rechte werden also wirklich geprueft.
Aufruf: python3 tests/e2e_mock.py <web-ordner> <bilder-ordner> <screenshot-ordner>
"""
import base64, glob, json, os, re, subprocess, sys, time, uuid, threading, http.server, functools
from urllib.parse import urlparse, parse_qs, unquote
from playwright.sync_api import sync_playwright

WEB, MEDIA, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
PSQL = ["psql", "-h", "/tmp/pg", "-p", "5433", "-U", "postgres", "-d", "t", "-X", "-q", "-t", "-A"]
SUPA = "https://egiilpfhqpbjtzrskkho.supabase.co"
factors = {}   # uid -> {id, status}
errors = []


def sql(q, claims=None):
    pre = ""
    if claims:
        pre = f"set role authenticated; do $d$ begin perform set_config('request.jwt.claims', $c${json.dumps(claims)}$c$, false); end $d$;\n"
    p = subprocess.run(PSQL + ["-v", "ON_ERROR_STOP=1"], input=pre + q, capture_output=True, text=True)
    lines = [l for l in p.stdout.splitlines() if l.strip()]
    return p.returncode == 0, "\n".join(lines), p.stderr


def jwt(claims):
    enc = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
    return enc({"alg": "none"}) + "." + enc(claims) + ".sig"


def session(uid, email, aal="aal1"):
    exp = int(time.time()) + 3600
    c = {"sub": uid, "email": email, "aal": aal, "role": "authenticated", "exp": exp}
    return {"access_token": jwt(c), "refresh_token": f"{uid}|{email}|{aal}", "expires_in": 3600, "expires_at": exp,
            "user": {"id": uid, "email": email}}


def claims_of(req):
    a = req.headers.get("authorization", "")
    if not a.startswith("Bearer "):
        return None
    try:
        part = a[7:].split(".")[1]
        return json.loads(base64.urlsafe_b64decode(part + "==="))
    except Exception:
        return None


def lit(v):
    if v is None: return "null"
    if isinstance(v, bool): return "true" if v else "false"
    if isinstance(v, (int, float)): return str(v)
    if isinstance(v, list): return "array[" + ",".join(lit(x) for x in v) + "]::int[]"
    if isinstance(v, dict): return "'" + json.dumps(v).replace("'", "''") + "'::jsonb"
    return "'" + str(v).replace("'", "''") + "'"


def handle(route, request):
    url = urlparse(request.url)
    path, q = url.path, parse_qs(url.query)
    body = {}
    try:
        if request.post_data and request.method in ("POST", "PATCH") and "json" in request.headers.get("content-type", ""):
            body = json.loads(request.post_data)
    except Exception:
        pass
    J = lambda data, status=200: route.fulfill(status=status, content_type="application/json", body=json.dumps(data),
                                               headers={"access-control-allow-origin": "*"})
    c = claims_of(request)
    # ---------------- Auth
    if path == "/auth/v1/otp":
        return J({})
    if path == "/auth/v1/verify":
        if body.get("token") != "123456":
            return J({"msg": "Token has expired or is invalid", "error_code": "otp_expired"}, 403)
        email = body["email"]
        ok, out, _ = sql(f"select id from auth.users where email = '{email}'")
        uid = out.strip()
        if not uid:
            uid = str(uuid.uuid4())
            sql(f"insert into auth.users(id, email, email_confirmed_at) values ('{uid}', '{email}', now())")
            if not os.environ.get('OHNE_TEAM'): sql(f"update public.profiles set team='U18' where id='{uid}' and is_admin")  # mail_team: Profilpflicht ist in wartung_test/v2 geprüft
        return J(session(uid, email))
    if path == "/auth/v1/token":
        if q.get("grant_type") == ["refresh_token"]:
            uid, email, aal = body["refresh_token"].split("|")
            return J(session(uid, email, aal))
        return J({"msg": "bad"}, 400)
    if path == "/auth/v1/logout":
        return route.fulfill(status=204, body="")
    if path == "/auth/v1/user":
        f = factors.get(c["sub"])
        return J({"id": c["sub"], "email": c["email"], "factors": [dict(f, factor_type="totp")] if f else []})
    if path == "/auth/v1/factors" and request.method == "POST":
        fid = str(uuid.uuid4())
        factors[c["sub"]] = {"id": fid, "status": "unverified"}
        svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><rect width='10' height='10' fill='#000'/><rect x='2' y='2' width='6' height='6' fill='#fff'/></svg>"
        return J({"id": fid, "type": "totp", "totp": {"qr_code": "data:image/svg+xml;utf-8," + svg, "secret": "JBSWY3DPEHPK3PXP", "uri": "otpauth://x"}})
    m = re.match(r"/auth/v1/factors/([^/]+)/(challenge|verify)", path)
    if m:
        if m.group(2) == "challenge":
            return J({"id": "ch1"})
        if body.get("code") != "000000":
            return J({"msg": "Invalid TOTP code entered"}, 422)
        factors[c["sub"]]["status"] = "verified"
        return J(session(c["sub"], c["email"], "aal2"))
    if path.startswith("/auth/v1/factors/") and request.method == "DELETE":
        return J({})
    # ---------------- REST
    if path.startswith("/rest/v1/rpc/"):
        fn = path.split("/")[-1]
        if not re.fullmatch(r"[a-z0-9_]+", fn):
            return J({"message": "bad fn"}, 400)
        if fn == "app_status":
            return route.fulfill(status=200, content_type="application/json", body=subprocess.run(PSQL, input="select public.app_status();", capture_output=True, text=True).stdout.strip())
        args = ", ".join(f"{k} => {lit(v)}" for k, v in body.items())
        if not c:
            return J({"message": "permission denied", "code": "42501"}, 401)
        ok, out, err = sql(f"select public.{fn}({args});", c)
        if not ok:
            msg = [l for l in err.splitlines() if "ERROR" in l]
            return J({"message": (msg[0].split("ERROR:")[-1].strip() if msg else err), "code": "P0001"}, 400)
        out = out.strip()
        return route.fulfill(status=200, content_type="application/json", body=out if out else "null")
    m = re.match(r"/rest/v1/(profiles|stickers)$", path)
    if m:
        table = m.group(1)
        cols = q.get("select", ["*"])[0]
        where = []
        for k, v in q.items():
            if k in ("select", "order"): continue
            op, val = v[0].split(".", 1)
            assert op == "eq"
            where.append(f"{k} = '{val}'")
        order = (" order by " + q["order"][0].split(".")[0]) if "order" in q else ""
        ok, out, err = sql(f"select coalesce(json_agg(t), '[]') from (select {cols} from public.{table}{' where ' + ' and '.join(where) if where else ''}{order}) t;", c)
        if not ok:
            return J({"message": err.strip(), "code": "42501"}, 401)
        return route.fulfill(status=200, content_type="application/json", body=out.strip() or "[]")
    # ---------------- Storage
    m = re.match(r"/storage/v1/object/authenticated/album/(.+)$", path)
    if m:
        name = unquote(m.group(1))
        ok, out, _ = sql(f"select count(*) from storage.objects where bucket_id = 'album' and name = '{name}';", c)
        if not ok or out.strip() != "1":
            return J({"statusCode": "404", "error": "not_found", "message": "Object not found"}, 400)
        folder, file = name.split("/", 1)
        PRIV = os.environ.get("GRZ_PRIV", "private")
        if folder == "cut": src = os.path.join(PRIV, "cut3", file)
        elif folder in ("rc", "rc2", "rc3", "start"): src = os.path.join(PRIV, folder, file)
        elif folder == "camp": src = os.path.join(PRIV, "camp", "camp_bg.jpg" if file == "bg.jpg" else "camp_%02d.jpg" % (int(file[:3]) - 259))
        elif name == "spreads/camp.jpg": src = next((x for x in ("/mnt/user-data/outputs/up/spread_camp.jpg", os.path.join(PRIV, "spread_camp.jpg")) if os.path.exists(x)), "")
        else: src = os.path.join(MEDIA, {"stickers": "Stickers", "spreads": "Spreads", "specials": "Specials"}[folder], file)
        ct = "image/webp" if file.endswith(".webp") else "image/jpeg"
        return route.fulfill(status=200, content_type=ct, body=open(src, "rb").read())
    if path == "/storage/v1/object/list/album":
        ok, out, _ = sql(f"select coalesce(json_agg(json_build_object('name', name)), '[]') from storage.objects where bucket_id='album' and name like '{body.get('prefix','')}%';", c)
        return route.fulfill(status=200, content_type="application/json", body=out.strip() or "[]")
    m = re.match(r"/storage/v1/object/album/(.+)$", path)
    if m and request.method == "POST":
        name = unquote(m.group(1))
        ok, _, err = sql(f"insert into storage.objects(bucket_id, name) values ('album', '{name}');", c)
        return J({"Key": name}) if ok else J({"message": "new row violates row-level security policy"}, 403)
    errors.append("UNHANDLED " + request.method + " " + path)
    return J({"message": "unhandled"}, 404)


def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=WEB)
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()


def seed_images():
    names = [f"stickers/{i:03d}.jpg" for i in range(1, 152) if i != 11]
    names += [f"spreads/{n}.jpg" for n in ["cover", "back", "hall"] + [f"spread{i}" for i in range(13)]]
    names += [f"specials/{n}.jpg" for n in ["fizzy_bg", "fizzy_jarin", "fizzy_levin", "fizzy_joris"]]
    names += [f"specials/fizzy_{n}_cut.png" for n in ["jarin", "levin", "joris"]]
    names += [f"cut/{os.path.basename(f)}" for f in glob.glob(os.environ.get("GRZ_PRIV", "private") + "/cut3/*.webp")]
    names += [f"camp/{i}.jpg" for i in range(260, 272)] + ["camp/bg.jpg", "spreads/camp.jpg"]
    names += [f"rc/{os.path.basename(f)}" for f in glob.glob(os.environ.get("GRZ_PRIV", "private") + "/rc/*.jpg")]
    names += [f"rc2/{os.path.basename(f)}" for f in glob.glob(os.environ.get("GRZ_PRIV", "private") + "/rc2/*.jpg")]
    names += [f"rc3/{os.path.basename(f)}" for f in glob.glob(os.environ.get("GRZ_PRIV", "private") + "/rc3/*.jpg")]
    names += [f"start/{os.path.basename(f)}" for f in glob.glob(os.environ.get("GRZ_PRIV", "private") + "/start/*.jpg")]
    sql("delete from storage.objects; insert into storage.objects(bucket_id, name) values " + ",".join(f"('album','{n}')" for n in names) + ";")


serve()
seed_images()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=next((x for x in ('/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(x)), None), args=["--autoplay-policy=no-user-gesture-required"])

    pages = []

    def ctx(w=932, hgt=430):
        c = browser.new_context(viewport={"width": w, "height": hgt}, device_scale_factor=1, has_touch=False)
        c.route(SUPA + "/**", handle)
        pg = c.new_page()
        pages.append(pg)
        pg.on("console", lambda m: m.type == "error" and "status of 400" not in m.text and errors.append("console: " + m.text))
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        return pg

    def nap(sec):
        (pages[0] if pages else None).wait_for_timeout(int(sec * 1000))

    def shot(pg, name):
        pg.screenshot(path=os.path.join(OUT, name + ".png"))
        print("  📸", name)
        if "home" in name: pg.wait_for_timeout(2000)
        if "intro" not in name:   # Pass-Belohnung (Level-Up) wegschliessen
            try:
                if pg.locator(".reward-box").count(): pg.locator(".reward-box button.reward-close").click(timeout=3000); pg.wait_for_timeout(500)
            except Exception: pass

    def login(pg, email):
        pg.goto("http://127.0.0.1:8765/")
        pg.get_by_placeholder("name@beispiel.ch").fill(email)
        pg.get_by_role("button", name="Code per E-Mail senden").click()
        pg.locator("input.code-input").fill("123456")


    try:
      # ---------- 1) Kind meldet sich an und beantragt Zugang
      kid = ctx()
      kid.goto("http://127.0.0.1:8765/")
      kid.wait_for_selector("text=Code per E-Mail senden")
      shot(kid, "01_login")
      login(kid, "kind@example.com")
      kid.wait_for_selector("text=Wer bist du?")
      kid.get_by_placeholder("Vorname Nachname").fill("Lea Muster")
      kid.locator("select").first.select_option("U11 Schwerzi")
      shot(kid, "02_antrag")
      kid.get_by_role("button", name="Anfrage senden").click()
      kid.wait_for_selector("text=Warte auf Freigabe")
      shot(kid, "03_warten")
      # Kind darf noch nichts sehen
      leak = kid.evaluate("""async () => {
        const s = JSON.parse(localStorage.getItem('grz.session'));
        const h = { apikey: 'x', Authorization: 'Bearer ' + s.access_token };
        const a = await fetch('https://egiilpfhqpbjtzrskkho.supabase.co/rest/v1/stickers?select=*', { headers: h }).then(r => r.text());
        const b = await fetch('https://egiilpfhqpbjtzrskkho.supabase.co/storage/v1/object/authenticated/album/stickers/009.jpg', { headers: h }).then(r => r.status);
        return [a, b];
      }""")
      print("  wartendes Kind sieht Sticker:", leak[0][:40], "| Bild-Status:", leak[1])
      assert leak[0].strip() == "[]" and leak[1] == 400, "LEAK!"

      # ---------- 2) Admin: E-Mail + 2FA einrichten + freigeben
      adm = ctx()
      login(adm, "barutti52@outlook.com")
      adm.wait_for_selector("text=Zweiten Faktor einrichten")
      shot(adm, "04_admin_2fa")
      adm.locator("input.code-input").fill("000000")
      adm.wait_for_selector(".intro")
      nap(1.2)
      shot(adm, "05_intro")
      adm.locator(".intro").click()
      adm.wait_for_selector("text=Mein Album")
      nap(0.8)
      shot(adm, "06_home_admin")
      adm.wait_for_timeout(2000)
      if adm.locator(".reward-box").count(): adm.locator(".reward-box button.reward-close").click(); adm.wait_for_timeout(500)
      adm.locator(".level").click()
      adm.get_by_text("Zugänge freigeben").click()
      adm.wait_for_selector("text=Lea Muster")
      shot(adm, "07_admin_anfragen")
      adm.get_by_role("button", name="Freigeben").click()
      adm.wait_for_selector("text=Gespeichert")
      adm.get_by_role("button", name="Codes").click()
      adm.get_by_placeholder("CODE z. B. MATCH-0912").fill("TRAINING-1")
      adm.get_by_role("button", name="Speichern").click()
      adm.wait_for_selector("text=TRAINING-1")
      shot(adm, "08_admin_codes")
      adm.get_by_role("button", name="Bilder").click()
      adm.wait_for_selector("text=Im Speicher")
      shot(adm, "09_admin_bilder")

      # ---------- 3) Kind ist freigegeben
      kid.get_by_role("button", name="Jetzt prüfen").click()
      kid.wait_for_selector(".intro")
      nap(2.6)
      shot(kid, "10_intro_mitte")
      kid.locator(".intro").click()
      kid.wait_for_selector("text=Mein Album")
      nap(1)
      shot(kid, "11_home")
      # Paeckli oeffnen
      kid.locator(".packcard").click()
      kid.wait_for_selector("text=Päckli öffnen")
      nap(0.6)
      shot(kid, "12_paeckli")
      kid.get_by_role("button", name=re.compile("Päckli öffnen")).click()
      kid.wait_for_selector(".bigcard")
      nap(0.5)
      shot(kid, "13_karte_verdeckt")
      def walk():   # seltene Walkouts (Gold, Spezial) wegtippen
          for _ in range(3):
              if kid.locator(".walkout").count(): kid.locator(".walkout").first.click(force=True); nap(0.8)
      for i in range(5):
          walk(); kid.locator(".bigcard").click(force=True)
          nap(1.6 if i == 0 else 1.2)
          walk()
          if i == 0:
              shot(kid, "14_karte_offen")
          if kid.locator(".bigcard").count(): kid.locator(".bigcard").click(force=True)
          nap(0.6)
      walk()
      kid.wait_for_selector("text=Alle einkleben")
      nap(0.7)
      shot(kid, "15_zusammenfassung")
      kid.get_by_role("button", name="Alle einkleben").click()
      kid.wait_for_selector(".book")
      nap(6)
      shot(kid, "16_album_eingeklebt")
      kid.wait_for_timeout(1600)
      if kid.locator(".reward-box").count(): kid.locator(".reward-box button.reward-close").click(); kid.wait_for_timeout(500)
      kid.locator(".album-side.right .circle-btn").click()
      kid.wait_for_selector(".curl", timeout=8000)
      for k in range(4):
          nap(0.18)
          shot(kid, f"17_album_blaettern_{k}")
      nap(0.8)
      shot(kid, "18_album_seite2")
      # Code einloesen, weitere Paeckli
      kid.locator(".album-side.left .circle-btn").first.click()
      kid.get_by_role("button", name=re.compile("CODE")).click()
      kid.get_by_placeholder("CODE").fill("training-1")
      kid.get_by_role("button", name="Einlösen").click()
      kid.wait_for_selector("text=Code eingelöst")
      # Quiz
      kid.locator(".tile2").nth(1).click()
      kid.wait_for_selector(".answer")
      nap(0.4)
      shot(kid, "19_quiz")
      for i in range(5):
          kid.locator(".answer").first.click()
          nap(1.6)
      shot(kid, "20_quiz_ende")
      # Gluecksrad
      kid.goto("http://127.0.0.1:8765/")
      kid.wait_for_selector("text=Mein Album")
      kid.locator(".tile2").nth(0).click()
      kid.get_by_role("button", name=re.compile("Jetzt drehen")).click()
      nap(6)
      shot(kid, "21_gluecksrad")
      kid.keyboard.press("Escape")
      nap(0.3)
      kid.locator(".navbar .back").first.click()
      # Challenges
      kid.locator(".htab", has_text="Challenges").click()
      kid.wait_for_selector(".goal")
      nap(0.8)
      shot(kid, "22_challenges")
      rdy = kid.locator(".goal .btn.gold")
      if rdy.count():
          rdy.first.click(); nap(0.8)
      # Sticker-Liste
      kid.locator(".navbar .back").click(); kid.locator(".htab", has_text="Mein Team").click()
      nap(1)
      shot(kid, "23_sticker")
      kid.locator(".grid .stk").first.click()
      nap(0.6)
      shot(kid, "24_sticker_gross")
      kid.keyboard.press("Escape")
      # Tauschen
      kid.locator(".navbar .back").click(); kid.locator(".htab", has_text="Tauschen").click()
      nap(1.2)
      shot(kid, "25_tauschen")
      # Mehr / Rangliste / Traumteam / Urkunde
      kid.locator(".navbar .back").click(); kid.locator(".level").click()
      nap(0.5)
      shot(kid, "26_mehr")
      kid.locator(".navbar .back").click(); kid.locator(".htab", has_text="Rangliste").click(); nap(1); shot(kid, "27_rangliste")
      kid.locator(".navbar .back").click(); kid.locator(".htab", has_text="Traumteam").click(); nap(0.6); shot(kid, "28_traumteam")
      kid.locator(".navbar .back").click(); kid.locator(".level").click()
      kid.get_by_text("Urkunde").first.click(); nap(0.6); shot(kid, "29_urkunde")
      # Kind ist kein Admin
      r = kid.evaluate("""async () => {
        const s = JSON.parse(localStorage.getItem('grz.session'));
        const r = await fetch('https://egiilpfhqpbjtzrskkho.supabase.co/rest/v1/rpc/admin_users', { method: 'POST', headers: { apikey: 'x', Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: '{}' });
        return r.status;
      }""")
      print("  Kind ruft admin_users:", r)
      assert r != 200
      # ---------- 4) Admin sperrt Kind -> Kind fliegt raus
      adm.get_by_role("button", name="Mitglieder").click()
      adm.wait_for_selector("text=Lea Muster")
      adm.get_by_role("button", name="Sperren").first.click()
      adm.get_by_role("button", name="Ja").click()
      nap(0.8)
      kid.goto("http://127.0.0.1:8765/")
      kid.wait_for_selector("text=Kein Zugang")
      shot(kid, "30_gesperrt")
      # Grosser Bildschirm
      big = ctx(1366, 768)
      login(big, "barutti52@outlook.com")
      big.wait_for_selector("text=Code aus der App")
      big.locator("input.code-input").fill("000000")
      big.wait_for_selector(".intro"); big.locator(".intro").click()
      big.wait_for_selector("text=Mein Album"); nap(1)
      shot(big, "31_home_gross")
      big.locator(".albumcard").first.click(); nap(1.5)
      shot(big, "32_album_gross")
    except Exception as e:
        for i, pg in enumerate(pages):
            pg.screenshot(path=os.path.join(OUT, f'FEHLER_{i}.png'))
        print('FEHLER:', str(e).splitlines()[0])
    browser.close()

print("\nFehler:", len(errors))
for e in errors:
    print("  ", e)
