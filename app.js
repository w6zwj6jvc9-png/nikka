const $=s=>document.querySelector(s)
const paths={
today:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
weekly:'M6 3h15v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7h3m0-4v16a2 2 0 0 1-2 2M10 7h7M10 11h7M10 15h4',
list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
settings:'M10 2h4l.7 2.6 2 .9 2.5-1.1 2 3.5-2 2.1v4l2 2-2 3.5-2.5-1-2 .9L14 22h-4l-.7-2.6-2-.9-2.5 1-2-3.5 2-2v-4l-2-2.1 2-3.5 2.5 1.1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
star:'M6 3h12v18l-6-4-6 4z',
share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',
leaf:'M3 22Q7 13 15 9M6 17C1 4 16 7 21 2Q21 21 6 17Z',
pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0q0 4-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
date:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',
search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const tabs={today:'今日',book:'図鑑',weekly:'特集',settings:'設定'}
$('nav').innerHTML=Object.entries(tabs).map(([k,v])=>`<a href="#${k}">${icon(k)}${v}</a>`).join('')
const main=$('main'), modal=$('dialog')
const load=async file=>{
 const result=await fetch('data/'+file+'.json',{cache:'no-cache'})
 if(!result.ok) throw Error('データを取得できませんでした')
 return result.json()
}
const day=()=>Math.floor((Date.now()+32400000)/86400000)
let current=day(), prefs=JSON.parse(localStorage.getItem('nikka')||'{}')
prefs.anchor??=current
prefs.stars??=[]
prefs.read??=[]
function save(){
 localStorage.setItem('nikka',JSON.stringify(prefs))
 document.documentElement.style.fontSize=(prefs.size||17)+'px'
 document.body.classList.toggle('white',!!prefs.white)
}
save()
const num=i=>String(i+1).padStart(3,'0')
const photo=a=>'images/'+a.photo+'.jpg'
const source=a=>a.source||'https://commons.wikimedia.org/wiki/File:'+a.photo+'.jpg'
const license=a=>a.license==='public domain'?source(a):'https://creativecommons.org/licenses/'+a.license+'/'
const credit=a=>a.author+' · '+(a.license==='public domain'?'Public domain':'CC '+a.license.replace('/',' ').toUpperCase())
const starred=id=>prefs.stars.includes(id)
let articles,plan,weekly,start,ids=[],query='',onlyStars=false
function date(i){
 const d=new Date((start+i)*86400000)
 return d.toLocaleDateString('ja-JP',{timeZone:'UTC',dateStyle:'long'})+'（'+'日月火水木金土'[d.getUTCDay()]+'）'
}
// UTCの通算日を9時間ずらし、端末のタイムゾーンに依存せず公開範囲を決める。
function render(){
 modal.close()
 current=day()
 ids=plan.order.slice(0,Math.max(0,current-start+1))
 const route=location.hash.slice(1)||'today'
 const isWeekly=route==='weekly'||route==='archive'||route.startsWith('weekly-')
 const tab=isWeekly?'weekly':Object.hasOwn(tabs,route)?route:'book'
 for(const a of document.links) if(a.closest('nav')) a.setAttribute('aria-current',a.hash==='#'+tab?'page':'false')
 const issues=releasedIssues()
 const issue=route==='weekly'?issues[0]:issues.find(item=>route==='weekly-'+item.key)
 if(issue) showIssue(issue)
 else if(isWeekly) showArchive(issues)
 else if(route==='settings') settings()
 else if(route==='today'&&ids.length) detail(ids.at(-1),true,issues)
 else if(ids.includes(route)) detail(route,false,issues)
 else if(route==='today') main.innerHTML='<section>最初の公開日をお待ちください。</section>'
 else book()
}
const seasonName=a=>a.seasonLabel||'旬'
const pictures=a=>[a,...(a.chapters||[]).flatMap(ch=>ch.images||[])]
function content(a){
 if(!a.chapters) return a.sections.map(([h,p])=>`<h2>${h}</h2><p>${p}</p>`).join('')
 const labels=[...a.chapters.map(ch=>ch.title),'出典・写真']
 return `<p class="summary">${a.summary}</p>
 <div class="contents" role="navigation" aria-label="記事の目次" tabindex="-1">
 ${labels.map((h,n)=>`<button data-jump="${n}">${h}</button>`).join('')}
 </div>`+a.chapters.map(ch=>`
 <section class="chapter" tabindex="-1">
 <h2>${ch.title}</h2>
 ${ch.images?`<div class="plates">${ch.images.map(pic=>`
 <figure><img src="${photo(pic)}" alt="${pic.caption}"><figcaption>${pic.caption}</figcaption></figure>`).join('')}</div>`:''}
 ${ch.facts?`<dl>${ch.facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`:''}
 ${ch.sections.map(([h,...paragraphs])=>`<h3>${h}</h3>${paragraphs.map(p=>`<p>${p}</p>`).join('')}`).join('')}
 ${ch.note?`<aside><strong>${ch.note[0]}</strong>${ch.note[1]}</aside>`:''}
 <button data-jump="toc">目次に戻る ↑</button>
 </section>`).join('')
}
function references(a){
 return `<footer tabindex="-1"><h3>出典・参考資料</h3>
 <ol>${a.sources.map(([l,u,note])=>`<li><a href="${u}">${l} ↗</a>${note?`<p>${note}</p>`:''}</li>`).join('')}</ol>
 <h3>写真</h3>${pictures(a).map(pic=>`<p>${pic.caption||a.name}<br><a href="${source(pic)}">${credit(pic)}</a>　<a href="${license(pic)}">利用条件 ↗</a></p>`).join('')}
 <small>掲載にあたり一部の写真を縮小・圧縮しています。</small></footer>`
}
function fullText(a,i){
 const text=[a.name+'（'+a.latin+'）'+(a.authority||''),'日果 No. '+num(i)+'　'+date(i),
  '分類　'+a.family+'\n原産地　'+a.origin+'\n'+seasonName(a)+'　'+a.season,a.summary]
 for(const ch of a.chapters||[{sections:a.sections}]){
  if(ch.title)text.push('【'+ch.title+'】')
  if(ch.facts)text.push(ch.facts.map(row=>row.join('　')).join('\n'))
  for(const block of ch.sections)text.push(block.join('\n'))
  if(ch.note)text.push(ch.note.join('\n'))
 }
 text.push('出典',...a.sources.map(([title,url,note],j)=>[j+1+'. '+title,url,note].filter(Boolean).join('\n')),
  '写真',...pictures(a).map(pic=>[pic.caption,credit(pic),source(pic),license(pic)].filter(Boolean).join('\n')))
 return text.filter(Boolean).join('\n\n')
}
function detail(id,today,issues){
 const a=articles[id],i=ids.indexOf(id)
 if(!prefs.read.includes(id)){prefs.read.push(id);save()}
 main.innerHTML=`${today?'':'<a class="back" href="#book">← 図鑑に戻る</a>'}
 <div class="hero ${a.chapters?'feature':''}${a.studio?' studio':''}">
 <figure><img src="${photo(a)}" alt="${a.caption||a.name}"><figcaption>${a.caption||("Fig. "+num(i)+"　 "+a.latin)}</figcaption></figure>
 <div class="info"><div class="meta"><b>No. ${num(i)}</b><span>${date(i)}</span></div>
 <h1>${a.name}</h1><i lang="la">${a.latin} ${a.authority||""}</i>
 <dl>${[['leaf','分類',a.family],['pin','原産地',a.origin],['date',seasonName(a),a.season]].map(([k,l,v])=>`<div><dt>${icon(k)}${l}</dt><dd>${v}</dd></div>`).join('')}</dl>
 <div class="actions"><button id="star">${icon('star')}お気に入り</button><button id="share">${icon('share')}共有</button></div></div></div>
 <article>${content(a)}${references(a)}</article>`
 const targets=main.querySelectorAll('.chapter,article footer')
 for(const b of main.querySelectorAll('[data-jump]')) b.onclick=()=>{
  const el=b.dataset.jump==='toc'?$('.contents'):targets[b.dataset.jump]
  el.focus({preventScroll:true})
  el.scrollIntoView()
 }
 const star=$('#star'),sync=()=>star.setAttribute('aria-pressed',starred(id))
 sync()
 star.onclick=()=>{
  prefs.stars=starred(id)?prefs.stars.filter(k=>k!==id):[...prefs.stars,id]
  save();sync()
 }
 $('#share').onclick=()=>share(a,i)
 if(a.chapters){
  $('article').insertAdjacentHTML('beforeend',`<div class="actions end"><button id="return">目次に戻る ↑</button><button id="again">${icon('share')}共有</button></div>`)
  $('#return').onclick=()=>$('.contents').scrollIntoView()
  $('#again').onclick=$('#share').onclick
 }
 const related=issues.filter(issue=>issue.fruits.includes(id))
 if(related.length){
  $('article').insertAdjacentHTML('beforeend',`<aside class="more-issues"><h3>この果物が登場する特集</h3>${related.map(issueLink).join('')}</aside>`)
 }
}
// 日刊とは別の通し番号を使い、掲載日の前日までに登場した果物だけを参照する。
function releasedIssues(){
 const schedule=plan.weekly
 if(!schedule) return []
 return schedule.order.flatMap((key,index)=>{
  const offset=index===0 ? schedule.firstDay-1 : (schedule.secondDay??schedule.firstDay+7)-1+(index-1)*7
  const issue=weekly[key]
  if(!issue || current<start+offset) return []
  const previous=ids.slice(0,offset)
  if(!issue.fruits.every(id=>previous.includes(id))) return []
  return [{...issue,key,index,offset}]
 }).reverse()
}
function issueLink(issue){
 return `<a class="issue-link" href="#weekly-${issue.key}">
 <span>週刊特集　${num(issue.index)}</span><b>${issue.title}</b><span aria-hidden="true">→</span></a>`
}
function showArchive(issues){
 main.innerHTML=`<section class="archive"><h1>週刊特集</h1>
 ${issues.length?issues.map(issueLink).join(''):'<p>公開済みの特集はありません。</p>'}
 </section>`
}
function showIssue(issue){
 const fruits=issue.fruits.map(id=>articles[id])
 const heading='週刊特集　'+num(issue.index)+'　／　'+date(issue.offset)
 const related=issue.fruits.map(id=>{
  const a=articles[id]
  return `<a href="#${id}"><img src="${photo(a)}" alt=""><b>${a.name} ↗</b><i>${a.latin}</i></a>`
 }).join('')
 main.innerHTML=`<section class="weekly">
 <div class="issue-top"><span class="issue-label">${heading}</span>
 <a href="#archive">${icon('list')}特集一覧</a></div>
 <h1>${issue.title}</h1>
 <div class="related">${related}</div>
 <p class="summary">${issue.summary}</p>
 <article>${issue.sections.map(([tag,h,...ps])=>`
 <section><small>${tag}</small><h2>${h}</h2>${ps.map(p=>`<p>${p}</p>`).join('')}</section>`).join('')}
 <button id="issue-copy">特集を出典付きでコピー</button>
 <textarea hidden readonly aria-label="特集全文"></textarea>
 <footer><h3>出典・参考資料</h3><ol>${issue.sources.map(([l,u])=>`<li><a href="${u}">${l} ↗</a></li>`).join('')}</ol>
 <h3>写真</h3>${fruits.map(a=>`<p>${a.name}　<a href="${source(a)}">${credit(a)}</a>（縮小・圧縮） <a href="${license(a)}">利用条件 ↗</a></p>`).join('')}</footer>
 <a class="back" href="#archive">特集一覧へ →</a></article></section>`
 $('#issue-copy').onclick=async e=>{
  const button=e.currentTarget
  const text=[heading,issue.title,fruits.map(a=>a.name+'（'+a.latin+'）').join('、'),issue.summary,
   ...issue.sections.map(s=>s.join('\n')),
   '出典',...issue.sources.map(s=>s.join(' '))].join('\n\n')
  try{
   await navigator.clipboard.writeText(text)
   button.textContent='コピーしました'
   setTimeout(()=>button.textContent='特集を出典付きでコピー',1800)
  }catch{
   const area=$('.weekly textarea')
   area.value=text
   area.hidden=false
   area.select()
   button.textContent='下の全文をコピーしてください'
  }
 }
}
function book(){
 main.innerHTML=`<section><h1>図鑑</h1><div class="tools"><label>${icon('search')}<input type="search" placeholder="名前・学名・分類で検索" aria-label="検索"></label><button aria-pressed="${onlyStars}">${icon('star')}お気に入り</button></div><p id="count"></p><div class="grid"></div></section>`
 const input=$('input'),toggle=$('.tools button')
 input.value=query
 const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96))
 function list(){
  query=input.value
  const found=ids.filter(id=>{
   const a=articles[id]
   return (!onlyStars||starred(id))&&normalize([a.name,a.latin,a.family].join(' ')).includes(normalize(query.trim()))
  }).reverse()
  $('#count').textContent=found.length?found.length+' 件':'該当する果物はありません'
  $('.grid').innerHTML=found.map(id=>{
   const a=articles[id]
   return `<a href="#${id}"><img src="${photo(a)}" alt=""><small>No. ${num(ids.indexOf(id))}</small><h3>${a.name} ${starred(id)?icon('star'):''}</h3>${a.family}</a>`
  }).join('')
 }
 input.oninput=list
 toggle.onclick=()=>{onlyStars=!onlyStars;toggle.setAttribute('aria-pressed',onlyStars);list()}
 list()
}
function settings(){
 main.innerHTML=`<section class="narrow"><h1>設定</h1>
 <label>文字サイズ<select>${[15,17,20].map((n,i)=>`<option value="${n}" ${n===(prefs.size||17)?'selected':''}>${['小','標準','大'][i]}</option>`).join('')}</select></label>
 <label>白い背景<input type="checkbox" ${prefs.white?'checked':''}></label>
 <h2>閲覧データ</h2>${['read','stars'].map((k,i)=>`<div>${i?'お気に入り':'閲覧履歴'}（${prefs[k].length}件）<button data-key="${k}">削除</button></div>`).join('')}
 <p>データはこのブラウザに保存されます。削除後も公開済みの記事は図鑑に残ります。</p>
 <footer>日果 NIKKA　｜　一日一果、世界を知る。<p>日本時間の午前0時に更新します。${plan.start==='demo'?'現在はデモ版です。収録分の公開後は最新の記事を表示します。':'新しい記事の準備中は最新号を表示します。'}</p></footer></section>`
 $('main select').onchange=e=>{prefs.size=+e.target.value;save()}
 $('input').onchange=e=>{prefs.white=e.target.checked;save()}
 for(const b of main.querySelectorAll('button')) b.onclick=()=>{
  if(confirm(b.parentNode.firstChild.textContent+'をすべて削除しますか？')){prefs[b.dataset.key]=[];save();settings()}
 }
}
function share(a,i){
 const title=a.name+'（'+a.latin+'）'
 const full=fullText(a,i)
 modal.innerHTML=`<button class="close" aria-label="閉じる">×</button><h2>共有</h2>
 <select aria-label="共有内容"><option>記事全文</option><option>果物名・学名</option></select>
 <textarea readonly aria-label="共有テキスト"></textarea>
 <div class="actions"><button id="copy">コピー</button>${navigator.share?'<button id="send">端末で共有</button>':''}</div>
 <button id="card">図鑑カードを作成</button><div id="result"></div>`
 $('.close').onclick=()=>modal.close()
 const area=$('textarea')
 area.value=full
 $('dialog select').onchange=e=>area.value=e.target.selectedIndex?title:full
 $('#copy').onclick=async e=>{
  try{await navigator.clipboard.writeText(area.value);e.target.textContent='コピーしました';setTimeout(()=>e.target.textContent='コピー',1800)}
  catch{area.select();e.target.textContent='選択範囲をコピーしてください'}
 }
 const send=async data=>{
  try{await navigator.share(data)}catch(e){if(e.name!=='AbortError')alert('共有できませんでした。コピーまたは保存をご利用ください。')}
 }
 if($('#send')) $('#send').onclick=()=>send({text:area.value})
 $('#card').onclick=async e=>{
  e.target.disabled=true
  const img=$('figure img')
  try{await img.decode()}catch{e.target.disabled=false;$('#result').textContent='写真を読み込めません。再読み込みしてください。';return}
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  c.width=1080;c.height=1350
  ctx.fillStyle='#faf8f1';ctx.fillRect(0,0,1080,1350)
  ctx.fillStyle='#343e29';ctx.textAlign='center'
  function line(text,y,font){ctx.font=font;ctx.fillText(text,540,y,985)}
  line('日果   N I K K A     /     No. '+num(i),90,'38px serif')
  const scale=Math.min(930/img.naturalWidth,620/img.naturalHeight)
  ctx.globalCompositeOperation='multiply'
  ctx.drawImage(img,540-img.naturalWidth*scale/2,450-img.naturalHeight*scale/2,img.naturalWidth*scale,img.naturalHeight*scale)
  ctx.globalCompositeOperation='source-over'
  line(a.name,875,'76px serif');line(a.latin,945,'italic 46px serif')
  line(a.family+'　｜　'+a.origin,1045,'34px serif')
  line(seasonName(a)+'　'+a.season,1110,'34px serif')
  line('Photo: '+credit(a)+' (resized, tinted) · '+license(a),1240,'22px sans-serif')
  line(source(a),1280,'21px sans-serif')
  const url=c.toDataURL()
  $('#result').innerHTML=`<img src="${url}" alt="図鑑カード"><a download="nikka-${num(i)}.png" href="${url}">PNGを保存</a>`
  e.target.hidden=true
  c.toBlob(blob=>{
   const files=[new File([blob],'nikka.png',{type:'image/png'})]
   if(navigator.canShare?.({files})&&$('#result')){
    $('#result').insertAdjacentHTML('beforeend','<button>画像を共有</button>')
    $('#result button').onclick=()=>send({files})
   }
   modal.scrollTop=modal.scrollHeight
  })
 }
 modal.showModal()
}
// 初回インストールでの再読み込みと、読書・入力の割り込みを避ける。
function watchUpdates(){
 const sw=navigator.serviceWorker
 let controller=sw.controller, pending=false
 function refresh(){
  if(!pending || document.hidden || modal.open || document.querySelector('input:focus,select:focus')) return
  pending=false
  location.reload()
 }
 sw.addEventListener('controllerchange',()=>{
  pending=!!controller
  controller=sw.controller
  refresh()
 })
 modal.addEventListener('close',refresh)
 document.addEventListener('focusout',()=>setTimeout(refresh,0))
 sw.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  if(!reg)return
  function check(){
   if(document.hidden)return
   refresh()
   if(navigator.onLine)reg.update().catch(()=>{})
  }
  document.addEventListener('visibilitychange',check)
  window.addEventListener('online',check)
  setInterval(check,30*60*1000)
 }).catch(()=>console.warn('オフライン用の更新を取得できませんでした'))
}
try{
 [plan,articles,weekly]=await Promise.all([load('schedule'),load('articles'),load('weekly')])
 if(plan.order.some(id=>!articles[id])||plan.weekly?.order.some(id=>!weekly[id])) throw Error('更新中です')
 start=plan.start==='demo'?prefs.anchor-plan.initialCount+1:Date.parse(plan.start)/86400000
 render()
 onhashchange=()=>{render();scrollTo(0,0)}
 function tick(){if(current!==day())render()}
 document.addEventListener('visibilitychange',tick)
 window.addEventListener('pageshow',tick)
 function midnight(){tick();setTimeout(midnight,86400000-(Date.now()+32400000)%86400000+30)}
 midnight()
 if('serviceWorker' in navigator) watchUpdates()
}catch(error){main.textContent='読み込めませんでした。通信環境を確認して再読み込みしてください。';console.error(error)}
