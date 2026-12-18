const revision='c45500603327fe57fac5'
const prefix='nikka-'+self.registration.scope+'-'
const cacheName=prefix+revision
const images=prefix+'photos'
const shell=['./','index.html','app.js','style.css','logo.svg','manifest.webmanifest',
 'icon180.png','icon192.png','icon512.png','data/weekly.json','data/schedule.json','data/articles.json']

// 画面と本文をまとめて切り替える。写真はファイル名を再利用せず、更新時は追加分だけを取得。
async function prepare(){
 const cache=await caches.open(cacheName)
 await cache.addAll(shell.map(url=>new Request(url,{cache:'reload'})))
 const read=async path=>(await cache.match('data/'+path+'.json')).json()
 const [plan,daily,weekly]=await Promise.all(['schedule','articles','weekly'].map(read))
 if(plan.order.some(id=>!daily[id])||plan.weekly.order.some(id=>!weekly[id])) throw Error('Incomplete release')
 const album=await caches.open(images)
 const photos=Object.values(daily).flatMap(a=>[a,...(a.chapters||[]).flatMap(ch=>ch.images||[])])
 const urls=[...new Set(photos.map(a=>'images/'+a.photo+'.jpg'))]
 for(let i=0;i<urls.length;i+=6){
  await Promise.all(urls.slice(i,i+6).map(async url=>{
   if(!await album.match(url)) await album.add(url)
  }))
 }
 await self.skipWaiting()
}
self.addEventListener('install',e=>e.waitUntil(prepare()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys()){
  if(key.startsWith(prefix)&&key!==cacheName&&key!==images) await caches.delete(key)
 }
 await clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 const album=req.url.startsWith(self.registration.scope+'images/')
 e.respondWith(caches.open(album?images:cacheName).then(async cache=>
  await cache.match(req,{ignoreSearch:req.mode==='navigate'})||fetch(req)))
})
