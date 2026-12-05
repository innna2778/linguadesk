const CACHE='linguadesk-static-v1-6-3-reading-20261206';
const CORE=['./','./index.html','./css/app.css','./css/themes.css','./css/typography.css','./css/grammar-panel.css','./js/grammar-panel.js','./js/grammar-examples.js','./js/grammar-catalog.js','./js/reading-layout.js','./js/app.js','./js/themes.js','./js/drive.js','./js/engine.js','./js/lessons.js','./js/math-lessons.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('linguadesk-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==self.location.origin||e.request.method!=='GET')return;
  // For app shell, JavaScript and CSS: network-first; offline fallback to cache.
  // For images/other assets: cache-first for speed and offline support.
  const isCode=e.request.mode==='navigate'||/\.(?:html|js|css)$/i.test(u.pathname)||u.pathname.endsWith('/');
  const network=()=>fetch(e.request).then(resp=>{
    if(resp.ok){const copy=resp.clone();e.waitUntil(caches.open(CACHE).then(cache=>cache.put(e.request,copy)));}
    return resp;
  });
  e.respondWith(isCode?network().catch(()=>caches.match(e.request).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))):caches.match(e.request).then(r=>r||network()));
});
