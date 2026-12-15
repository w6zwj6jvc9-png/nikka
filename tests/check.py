import http.server,threading,os,datetime
from playwright.sync_api import sync_playwright
import pathlib
import json, tempfile, shutil
# 配信中のファイルに触れず、テスト用の配信を更新する。
tmp=tempfile.TemporaryDirectory()
root=pathlib.Path(__file__).resolve().parents[1]
site=pathlib.Path(tmp.name)/'nikka'
shutil.copytree(root,site,ignore=shutil.ignore_patterns('.git','__pycache__'))
os.chdir(tmp.name)
server=http.server.ThreadingHTTPServer(('127.0.0.1',4173),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium')
 c=b.new_context(permissions=['clipboard-read','clipboard-write'],timezone_id='America/Chicago')
 t=c.new_page()
 t.set_default_timeout(6500)
 t.on('pageerror',lambda e:print(e))
 t.on('console',lambda e:print(e.text) if e.type=='error' else None)
 config=json.loads((site/'data/schedule.json').read_text())
 data=json.loads((site/'data/articles.json').read_text())
 today=datetime.datetime.fromisoformat(config['start']+'T14:59:00+00:00')+datetime.timedelta(days=6)
 t.clock.install(time=today)
 t.goto('http://127.0.0.1:4173/nikka/')
 t.wait_for_selector('h1')
 for w in [1366,768,390,320]:
  t.set_viewport_size({'width':w,'height':900})
  t.screenshot(path='/tmp/t%d.png'%w)
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
 # 初期の図鑑記事でも目次・挿図・全文共有を使える
 for key in config['order'][:6]:
  a=data[key]
  t.evaluate('(id)=>location.hash=id',key)
  t.wait_for_function("name=>document.querySelector('main h1')?.textContent===name",arg=a['name'])
  t.wait_for_function("()=>[...document.querySelectorAll('main img')].every(i=>i.naturalWidth>0)")
  assert t.locator('.plates img').count()>=1 and t.locator('.chapter').count()==len(a['chapters'])
  for w in (320,390,768,1366):
   t.set_viewport_size(dict(width=w,height=900))
   assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
  t.click('.contents button:first-child')
  assert t.locator('.chapter:focus').count()==1
  t.click('#share');t.click('#copy')
  copied=t.evaluate('navigator.clipboard.readText()')
  assert all(ch['sections'][-1][-1] in copied for ch in a['chapters'])
  assert all(src[1] in copied for src in a['sources'])
  t.click('.close')
 t.click('nav [href="#today"]')
 t.wait_for_selector('main h1:text-is("アイスクリームビーン")')
 # 特集は日刊の件数に含めず、過去記事と相互に移動できる
 assert not t.locator('.issue-link').count()
 t.click('nav [href="#weekly"]')
 t.wait_for_selector('.weekly')
 for w in (320,390,768,1366):
  t.set_viewport_size(dict(width=w,height=900))
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if w==390:t.screenshot(path='weekly.png')
 t.click('#issue-copy')
 assert '有りの実' in t.evaluate("navigator.clipboard.readText()")
 t.click('.related a:first-child')
 t.wait_for_selector('.hero')
 assert t.locator('h1').inner_text()=='リンゴ'
 assert t.locator('article > :last-child .issue-link').count()==1
 t.click('.issue-link')
 t.wait_for_selector('.weekly')
 assert t.locator('nav [aria-current=page]').inner_text()=='特集'
 t.click('.issue-top a')
 t.click('.archive a')
 t.wait_for_selector('.weekly')
 t.click('nav [href="#today"]')
 t.wait_for_selector('.feature')
 t.click('#star');t.click('#share');t.click('#copy')
 copied=t.evaluate('navigator.clipboard.readText()')
 assert all(x in copied for x in ['Inga edulis','花外蜜腺','〔資料４〕','doi.org','Burkhard Mücke'])
 t.select_option('dialog select',index=1)
 assert t.input_value("textarea")=="アイスクリームビーン（Inga edulis）"
 t.click('#card');t.wait_for_selector('#result img');t.click('.close')
 tomorrow=config['order'][7]
 t.evaluate('(id)=>location.hash=id',tomorrow)
 t.wait_for_selector('.grid')
 assert t.locator('.grid a').count()==7 and data[tomorrow]['name'] not in t.inner_text('body')
 assert not t.locator('.archive').count()
 t.fill('input','バラ科');assert t.locator('.grid a').count()==2
 t.fill('input','インガ属')
 t.click('.tools button');assert t.locator('.grid a').count()==1
 t.click('.grid a');t.wait_for_selector('.back')
 t.click('[href="#settings"]');t.select_option('main select','20');t.check('input')
 t.click('nav [href="#today"]');t.wait_for_selector('#star')
 t.click('[data-jump="2"]')
 assert 0<=t.locator('.chapter').nth(2).bounding_box()['y']<40
 t.screenshot(path='/tmp/plates.png')
 t.click('.chapter:nth-of-type(3) button')
 assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
 t.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 c.set_offline(True)
 t.reload()
 t.wait_for_selector('.chapter')
 assert t.evaluate("Array.from(document.querySelectorAll('main img')).filter(i=>i.naturalWidth).length===5")
 assert not t.locator('.issue-link').count()
 t.click('nav [href="#weekly"]')
 t.reload()
 t.wait_for_selector('.weekly')
 t.click('nav [href="#today"]')
 t.wait_for_selector('.feature')
 c.set_offline(False)
 t.clock.fast_forward(65000)
 t.wait_for_function("name=>document.querySelector('h1')?.innerText===name",arg=data[tomorrow]['name'])
 t.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 c.set_offline(True);t.reload();t.wait_for_selector('h1')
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
 t.goto("http://127.0.0.1:4173/nikka/#06")
 t.click('#share')
 assert 'Pyrus' in t.input_value('textarea')
 # 初回・翌週・未公開記事を含む特集を直接指定
 import json
 schedule=json.loads(pathlib.Path('nikka/data/schedule.json').read_text())
 schedule.update(start='2026-05-01',weekly=dict(firstDay=6,order=['01','02','03']))
 issues=json.loads(pathlib.Path('nikka/data/weekly.json').read_text())
 issues['02']=dict(issues['01'],title='翌週の特集')
 issues['03']=dict(issues['01'],title='未掲載の記事',fruits=['06','99'])
 v=b.new_context(service_workers='block').new_page()
 v.clock.install(time=datetime.datetime.fromisoformat('2026-05-05T14:59:00+00:00'))
 v.route('**/schedule.json',lambda r:r.fulfill(json=schedule))
 v.route('**/weekly.json',lambda r:r.fulfill(json=issues))
 v.goto('http://127.0.0.1:4173/nikka/#weekly-01')
 v.wait_for_selector('.archive')
 assert not v.locator('.archive a').count()
 v.clock.fast_forward(65000)
 v.wait_for_selector('.weekly')
 v.evaluate("location.hash='weekly-02'")
 v.wait_for_selector('.archive')
 assert v.locator('.archive a').count()==1
 v.clock.fast_forward(7*86400000)
 v.wait_for_selector('.weekly')
 assert v.locator('h1').inner_text()=='翌週の特集'
 v.clock.fast_forward(7*86400000)
 v.evaluate("location.hash='weekly-03'")
 v.wait_for_selector('.archive')
 assert v.locator('.archive a').count()==2 and '未掲載の記事' not in v.inner_text('body')
 # 実際に SW を更新し、開いているタブに新データが届くことを確認
 t.click('.close')
 data['06']['name']='更新確認'
 (site/'data/articles.json').write_text(json.dumps(data))
 sw=site/'sw.js'
 sw.write_text(sw.read_text().replace("const revision='","const revision='update-"))
 t.evaluate("navigator.serviceWorker.ready.then(reg=>reg.update()).then(()=>true)")
 t.wait_for_selector('h1:text("更新確認")',timeout=12000)
 assert t.evaluate("JSON.parse(localStorage.nikka).size")==20
 c.set_offline(True)
 t.reload()
 t.wait_for_selector('h1:text("更新確認")')
 v.click('nav [href="#weekly"]')
 v.wait_for_selector('.weekly')
 assert v.locator('h1').inner_text()=='翌週の特集'
 print('PASS')
