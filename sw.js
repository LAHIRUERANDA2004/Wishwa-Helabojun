const C='hela-v3',F=['./','index.html','styles.css','app.js','firebase-config.js','manifest.json','admin.html','admin.js'];
const OK=['www.gstatic.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// Stale-while-revalidate: open instantly from cache, refresh in the background
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
if(e.request.method!=='GET'||!(u.origin===location.origin||OK.includes(u.hostname)))return;
e.respondWith(caches.open(C).then(c=>c.match(e.request).then(hit=>{
const net=fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}).catch(()=>hit);
return hit||net})))});
