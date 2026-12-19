const root=self.registration.scope,prefix='mk:'+root+':',cache=prefix+'140k'
const assets=['index.html','app.js?v=140k','style.css?v=140k','manifest.webmanifest','icon-192.png','icon-512.png'].map(p=>new URL(p,root).href)
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cache)
 await c.addAll(assets.map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys()){
 if(k.startsWith(prefix)&&k!==cache)await caches.delete(k)
 if(/^morgans-kitchen-v\d+$/.test(k)){
 const c=await caches.open(k)
 for(const req of await c.keys())if(req.url.startsWith(root))await c.delete(req)
 }}
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(root))return
 if(r.mode==='navigate'){
 e.respondWith((async()=>{
 try{let res=await fetch(r,{cache:'no-cache'});if(res.ok)return res}catch{}
 return (await caches.open(cache)).match(assets[0])
 })())
 }else if(assets.includes(r.url)){
 e.respondWith(caches.open(cache).then(async c=>await c.match(r)||fetch(r)))
 }
})
