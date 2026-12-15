import http.server,threading,os,datetime
from playwright.sync_api import sync_playwright
import pathlib
os.chdir(pathlib.Path(__file__).resolve().parents[2])
server=http.server.ThreadingHTTPServer(('127.0.0.1',4173),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium')
 c=b.new_context(permissions=['clipboard-read','clipboard-write'],timezone_id='America/Chicago')
 t=c.new_page()
 t.set_default_timeout(3500)
 t.on('pageerror',lambda e:print(e))
 t.on('console',lambda e:print(e.text) if e.type=='error' else None)
 t.clock.install(time=datetime.datetime.fromisoformat('2026-05-01T14:59:00+00:00'))
 t.goto('http://127.0.0.1:4173/nikka/')
 t.wait_for_selector('h1')
 for w in [1366,768,390,320]:
  t.set_viewport_size({'width':w,'height':900})
  t.screenshot(path='/tmp/t%d.png'%w)
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
 t.click('#star');t.click('#share');t.click('#copy')
 assert 'Pyrus' in t.evaluate('navigator.clipboard.readText()')
 t.click('#card');t.wait_for_selector('#result img');t.click('.close')
 t.evaluate('location.hash="05"')
 t.wait_for_selector('.grid')
 assert t.locator('.grid a').count()==5 and 'オレンジ' not in t.inner_text('body')
 t.fill('input','バラ科');assert t.locator('.grid a').count()==2
 t.click('.tools button');assert t.locator('.grid a').count()==1
 t.click('.grid a');t.wait_for_selector('.back')
 t.click('[href="#settings"]');t.select_option('select','20');t.check('input')
 t.click('nav [href="#today"]');t.wait_for_selector('#star')
 t.clock.fast_forward(65000)
 t.wait_for_selector('h1:text("オレンジ")')
 t.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 c.set_offline(True);t.reload();t.wait_for_selector('h1:text("オレンジ")')
 assert t.evaluate('document.body.classList.contains("white") && document.querySelector("figure img").naturalWidth>0')
 c.set_offline(False)
 t.click('[href="#settings"]')
 t.on("dialog",lambda dialog:dialog.accept())
 t.click('[data-key="stars"]')
 assert t.evaluate("JSON.parse(localStorage.nikka).stars.length===0")
 # 本番日付で開始し、未訪問の3日をまとめて公開
 u=b.new_context(service_workers="block").new_page()
 u.clock.install(time=datetime.datetime.fromisoformat('2026-05-01T00:00:00+00:00'))
 u.route("**/schedule.json",lambda r:r.fulfill(json=dict(start='2026-05-01',order=['01','02','03','04','05','06'])))
 u.goto('http://127.0.0.1:4173/nikka/#book')
 u.wait_for_selector('.grid a')
 assert u.locator('.grid a').count()==1
 u.clock.fast_forward(3*86400000)
 u.reload()
 u.wait_for_selector('.grid a')
 assert u.locator('.grid a').count()==4
 assert u.locator('.grid a img').count()==4
 print('PASS')
