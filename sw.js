const CACHE='linguadesk-static-v1-6-6-release-166-glass3-rovoice1';
const CORE=['./','./index.html','./refresh-v166.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./release-166/js/app.js','./release-166/js/app.js?v=rovoice1','./release-166/js/ro-voice/player.js','./release-166/js/ro-voice/worker.js','./release-166/js/themes.js','./release-166/js/themes.js?v=glass3','./release-166/js/drive.js','./release-166/js/engine.js','./release-166/js/lessons.js','./release-166/js/math-lessons.js','./release-166/js/grammar-panel.js','./release-166/js/grammar-examples.js','./release-166/js/grammar-catalog.js','./release-166/js/reading-layout.js','./release-166/js/course-policy.js','./release-166/js/rich-sections.js','./release-166/css/app.css','./release-166/css/themes.css','./release-166/css/themes.css?v=glass2','./release-166/css/themes.css?v=glass3','./release-166/css/typography.css','./release-166/css/grammar-panel.css'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('linguadesk-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url); if(u.origin!==self.location.origin||e.request.method!=='GET')return;
 const navigation=e.request.mode==='navigate'; const code=navigation||/\.(html|js|css)$/i.test(u.pathname)||u.pathname.endsWith('/');
 const network=async()=>{const r=await fetch(e.request,{cache:code?'no-store':'default'});if(r.ok){try{const c=await caches.open(CACHE);await c.put(e.request,r.clone());}catch(err){console.warn('LinguaDesk cache write:',err);}}return r;};
 const fallback=async()=>{const c=await caches.open(CACHE);return (await c.match(e.request))||(navigation&&(u.pathname.endsWith('/')||u.pathname.endsWith('/index.html'))?await c.match('./index.html'):null)||Response.error();};
 e.respondWith(code?network().catch(fallback):caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||network()));
});
