const $=s=>document.querySelector(s)
const paths={
today:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
settings:'M10 2h4l.7 2.6 2 .9 2.5-1.1 2 3.5-2 2.1v4l2 2-2 3.5-2.5-1-2 .9L14 22h-4l-.7-2.6-2-.9-2.5 1-2-3.5 2-2v-4l-2-2.1 2-3.5 2.5 1.1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
star:'M6 3h12v18l-6-4-6 4z',
share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',
leaf:'M3 22Q7 13 15 9M6 17C1 4 16 7 21 2Q21 21 6 17Z',
pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0q0 4-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
date:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',
search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const tabs={today:'今日',book:'図鑑',settings:'設定'}
$('nav').innerHTML=Object.entries(tabs).map(([k,v])=>`<a href="#${k}">${icon(k)}${v}</a>`).join('')
const main=$('main'), modal=$('dialog')
const load=async file=>(await fetch('data/'+file+'.json')).json()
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
const source=a=>'https://commons.wikimedia.org/wiki/File:'+a.photo+'.jpg'
const license=a=>a.license==='public domain'?source(a):'https://creativecommons.org/licenses/'+a.license+'/'
const credit=a=>a.author+' · '+(a.license==='public domain'?'Public domain':'CC '+a.license.replace('/',' ').toUpperCase())
const starred=id=>prefs.stars.includes(id)
let articles,plan,start,ids=[],query='',onlyStars=false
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
 const tab=Object.hasOwn(tabs,route)?route:'book'
 for(const a of document.links) if(a.closest('nav')) a.setAttribute('aria-current',a.hash==='#'+tab?'page':'false')
 if(route==='settings') settings()
 else if(route==='today'&&ids.length) detail(ids.at(-1),true)
 else if(ids.includes(route)) detail(route,false)
 else if(route==='today') main.innerHTML='<section>最初の公開日をお待ちください。</section>'
 else book()
}
function detail(id,today){
 const a=articles[id],i=ids.indexOf(id)
 if(!prefs.read.includes(id)){prefs.read.push(id);save()}
 main.innerHTML=`${today?'':'<a class="back" href="#book">← 図鑑に戻る</a>'}
 <div class="hero">
 <figure><img src="${photo(a)}" alt="${a.name}"><figcaption>Fig. ${num(i)}　 ${a.latin}</figcaption></figure>
 <div class="info"><div class="meta"><b>No. ${num(i)}</b><span>${date(i)}</span></div>
 <h1>${a.name}</h1><i lang="la">${a.latin}</i>
 <dl>${[['leaf','分類',a.family],['pin','原産地',a.origin],['date','旬',a.season]].map(([k,l,v])=>`<div><dt>${icon(k)}${l}</dt><dd>${v}</dd></div>`).join('')}</dl>
 <div class="actions"><button id="star">${icon('star')}お気に入り</button><button id="share">${icon('share')}共有</button></div></div></div>
 <article>${a.sections.map(([h,p])=>`<h2>${h}</h2><p>${p}</p>`).join('')}
 <footer>出典・参考資料${a.sources.map(([l,u])=>`<p><a href="${u}">${l} ↗</a></p>`).join('')}
 写真　<a href="${source(a)}">${credit(a)}</a>（縮小・圧縮） <a href="${license(a)}">利用条件 ↗</a></footer></article>`
 const star=$('#star'),sync=()=>star.setAttribute('aria-pressed',starred(id))
 sync()
 star.onclick=()=>{
  prefs.stars=starred(id)?prefs.stars.filter(k=>k!==id):[...prefs.stars,id]
  save();sync()
 }
 $('#share').onclick=()=>share(a,i)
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
 <footer>日果 NIKKA　｜　一日一果、世界を知る。<p>日本時間の午前0時に更新します。${plan.start==='demo'?'現在はデモ版です。収録分の公開後は最新の記事を表示します。':''}</p></footer></section>`
 $('select').onchange=e=>{prefs.size=+e.target.value;save()}
 $('input').onchange=e=>{prefs.white=e.target.checked;save()}
 for(const b of main.querySelectorAll('button')) b.onclick=()=>{
  if(confirm(b.parentNode.firstChild.textContent+'をすべて削除しますか？')){prefs[b.dataset.key]=[];save();settings()}
 }
}
function share(a,i){
 const title=a.name+'（'+a.latin+'）'
 const full=[title,'日果 No. '+num(i)+'　'+date(i),'分類　'+a.family+'\n原産地　'+a.origin+'\n旬　'+a.season,...a.sections.map(s=>s.join('\n')),'出典',...a.sources.map(s=>s.join(' ')),'写真　'+credit(a)+' '+source(a)].join('\n\n')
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
  line('旬　'+a.season,1110,'34px serif')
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
try{
 [plan,articles]=await Promise.all([load('schedule'),load('articles')])
 start=plan.start==='demo'?prefs.anchor-plan.initialCount+1:Date.parse(plan.start)/86400000
 render()
 onhashchange=()=>{render();scrollTo(0,0)}
 function tick(){if(current!==day())render()}
 document.addEventListener('visibilitychange',tick)
 window.addEventListener('pageshow',tick)
 function midnight(){tick();setTimeout(midnight,86400000-(Date.now()+32400000)%86400000+30)}
 midnight()
 if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
}catch(error){main.textContent='読み込めませんでした。通信環境を確認して再読み込みしてください。';console.error(error)}
