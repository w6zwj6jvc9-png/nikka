const cacheName='nikka-'+self.registration.scope+'-1'
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(['./','index.html','app.js','style.css','logo.svg','manifest.webmanifest','icon180.png','icon192.png','icon512.png','data/schedule.json','data/articles.json'])
  const articles=await (await cache.match('data/articles.json')).json()
  await cache.addAll(Object.values(articles).map(a=>'images/'+a.photo+'.jpg'))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('nikka-'+self.registration.scope+'-')&&key!==cacheName) await caches.delete(key)
  await clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
    e.respondWith(caches.open(cacheName).then(async c=>await c.match(e.request)||fetch(e.request)))
})
