"""Kleines Prüf-Werkzeug: anmelden, Schritte ausführen, Bilder machen.  python3 tools/dev/dev.py schritte.py [handy|ipad|laptop|hoch]
Vorher tools/dev/builddb.sh laufen lassen. Bilder: /tmp/dev/<gerät>_<name>.png"""
import os,sys,subprocess
steps=sys.argv[1]; dev=sys.argv[2] if len(sys.argv)>2 else 'ipad'
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..')); os.environ.setdefault('GRZ_PRIV',R+'/private'); MEDIA_DIR=os.environ.get('GRZ_MEDIA',R+'/private/GrizzlysAlbum')
src=open(R+'/tests/e2e_mock.py').read(); sys.argv=['x',R+'/docs',MEDIA_DIR,'/tmp/dev']; os.makedirs('/tmp/dev',exist_ok=True)
__file__=R+'/tests/e2e_mock.py'
exec(src[:src.index("serve()\nseed_images()")]); serve(); seed_images()
from playwright.sync_api import sync_playwright
def q(s): 
    r=subprocess.run(PSQL,input=s,capture_output=True,text=True); return (r.stdout+r.stderr).strip()
VP={'handy':(844,390),'ipad':(1180,820),'hoch':(390,844),'laptop':(1440,900)}[dev]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=next((x for x in ('/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(x)),None),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); c=b.new_context(viewport={'width':VP[0],'height':VP[1]},has_touch=dev!='laptop'); c.route(SUPA+'/**',handle); c.add_init_script("localStorage.setItem('grz.seen.u2.1','1')"); pg=c.new_page(); errs=[]
    pg.on('console',lambda m:m.type=='error' and '400' not in m.text and errs.append(m.text)); pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e)+' '+str(getattr(e,'stack',''))[:300]))
    def closeall():
        for _ in range(6):
            x=pg.locator('.reward-box button.reward-close, .tip-box button, .v2-box button.v2-go')
            if x.count(): 
                try: x.first.click(timeout=1500)
                except Exception: pass
                pg.wait_for_timeout(250)
        if pg.locator('.daily').count(): pg.keyboard.press('Escape'); pg.mouse.click(5,5)
    def skip():
        for _ in range(30):
            if pg.locator('.intro').count() or pg.locator('.screen').count(): break
            pg.wait_for_timeout(300)
        for _ in range(12):
            if not pg.locator('.intro').count(): break
            try: pg.mouse.click(VP[0]/2,VP[1]/2)
            except Exception: pass
            pg.wait_for_timeout(500)
        for _ in range(1):
            try:
                if pg.locator('.intro').count(): pg.locator('.intro').click(timeout=1500)
            except Exception: pass
            pg.wait_for_timeout(400)
    def login(mail='barutti52@outlook.com'):
        pg.goto('http://127.0.0.1:8765/'); pg.get_by_placeholder('name@beispiel.ch').fill(mail); pg.get_by_role('button',name='Code per E-Mail senden').click()
        pg.locator('input.code-input').fill('123456'); pg.wait_for_timeout(900); q(f"update public.profiles set display_name=coalesce(nullif(display_name,''),'Max Muster'),team='U18' where email='{mail}'")
        if pg.locator('text=Zweiten Faktor einrichten').count() or pg.locator('text=Code aus der App').count(): pg.locator('input.code-input').fill('000000')
        pg.wait_for_timeout(1200); skip()
    uid=lambda m='barutti52@outlook.com': q(f"select id from public.profiles where email='{m}'")
    nav=lambda s,w=1200:(pg.evaluate(f"window.__nav('{s}')"),pg.wait_for_timeout(w),closeall())
    shot=lambda n:pg.screenshot(path=f'/tmp/dev/{dev}_{n}.png')
    V="new URL(document.querySelector('script[type=module]').src).searchParams.get('v')"
    mod=lambda f,e:pg.evaluate("(async()=>{const v="+V+f";const m=await import('/js/{f}.js?v='+v);return ({e})}})()")
    try: exec(open(steps).read())
    except Exception as e:
        import traceback; print(str(e)[:600]); print([l for l in traceback.format_exc().split('\n') if '<string>' in l]); shot('fehler')
    print('KONSOLE',errs[:8]); b.close()
