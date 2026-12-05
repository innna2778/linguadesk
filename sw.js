const CACHE='linguadesk-static-v1-6-4-release-164';
const CORE=['./','./index.html','./refresh-v164.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./release-164/js/app.js','./release-164/js/themes.js','./release-164/js/drive.js','./release-164/js/engine.js','./release-164/js/lessons.js','./release-164/js/math-lessons.js','./release-164/js/grammar-panel.js','./release-164/js/grammar-examples.js','./release-164/js/grammar-catalog.js','./release-164/js/reading-layout.js','./release-164/css/app.css','./release-164/css/themes.css','./release-164/css/typography.css','./release-164/css/grammar-panel.css'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('linguadesk-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url); if(u.origin!==self.location.origin||e.request.method!=='GET')return;
 const navigation=e.request.mode==='navigate'; const code=navigation||/\.(html|js|css)$/i.test(u.pathname)||u.pathname.endsWith('/');
 const network=async()=>{const r=await fetch(e.request,{cache:code?'no-store':'default'});if(r.ok){try{const c=await caches.open(CACHE);await c.put(e.request,r.clone());}catch(err){console.warn('LinguaDesk cache write:',err);}}return r;};
 const fallback=async()=>{const c=await caches.open(CACHE);return (await c.match(e.request))||(navigation?await c.match('./index.html'):null)||Response.error();};
 e.respondWith(code?network().catch(fallback):caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||network()));
});
