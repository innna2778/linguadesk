const CACHE='linguadesk-static-v1-6-ipa-typography';
const CORE=['./','./index.html','./css/app.css','./css/themes.css','./css/typography.css','./js/app.js','./js/themes.js','./js/drive.js','./js/engine.js','./js/lessons.js','./js/math-lessons.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==self.location.origin||e.request.method!=='GET')return;e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(resp=>{if(resp.ok){const copy=resp.clone();caches.open(CACHE).then(cache=>cache.put(e.request,copy))}return resp})).catch(()=>caches.match('./index.html')))})
