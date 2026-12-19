/* Real-time Chrome comparison, no device claims. Identical synthetic long lesson. */
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const repo=resolve(process.argv[2]),optimized=resolve(process.argv[3],'www'),report=process.argv[4];
const tmp=await mkdtemp(join(tmpdir(),'ld-perf-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fixture=async(name,root)=>{
 const html=await readFile(join(root,'index.html'),'utf8');
 const links=[...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(([tag])=>tag.replace(/href="([^"]+)"/,(_,h)=>'href="'+pathToFileURL(join(root,h.split('?')[0])).href+'"')).join('');
 const nav=await readFile(join(root,'release-166/js/nav-rail.js'),'utf8');
 const reader=(await readFile(join(root,'release-166/js/dual-reader-234.js'),'utf8')).replaceAll('export function ','function ');
 const long=Array.from({length:36},(_,i)=>'<h2 class="chapter">第 '+i+' 节</h2><div class="panel"><p>'+('课程文本，长公式与例句。'.repeat(78))+'</p></div>').join('');
 const path=join(tmp,name+'.html');
 await writeFile(path,'<!doctype html><html data-theme="aero" data-mode="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+links+'</head><body><div class="shell"><aside id="learning-sidebar" class="sidebar"><button id="sidebar-toggle">☰</button><div class="brand">LinguaDesk</div><nav id="nav">'+Array.from({length:8},(_,i)=>'<button class="navitem" data-page="home"><span class="navicon">⌂</span><span class="nav-label">课程 '+i+'</span></button>').join('')+'</nav><div class="asidefoot">本机</div></aside><div id="sidebar-scrim" class="sidebar-scrim" hidden></div><main><header class="topbar">设置</header><div class="content"><article id="lesson" class="lessonview"><h1>长课</h1>'+long+'</article></div></main></div><script>localStorage.setItem("linguadesk_sidebar_compact_v1","1");localStorage.setItem("ld-reader-mode-v1",JSON.stringify("vertical"));'+nav+'\n'+reader+'\nmountReader(document.querySelector("#lesson"),"perf");window.fixtureReady=true;</script></body></html>');
 return path;
};
const variants=[['RC8',await fixture('rc8',repo)],['RC9',await fixture('rc9',optimized)]];
const browser=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--no-first-run','--disable-background-networking','--allow-file-access-from-files','--remote-debugging-port=0','--user-data-dir='+join(tmp,'profile'),'about:blank'],{stdio:['ignore','ignore','pipe']});
let error='';browser.stderr.on('data',x=>error+=x);let ws;
try{
 let port;
 for(let i=0;i<100&&!port;i++){await sleep(100);try{port=Number((await readFile(join(tmp,'profile','DevToolsActivePort'),'utf8')).split('\n')[0])}catch{}}
 assert(port,'Chrome not available: '+error.slice(-1000));
 const page=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.type==='page');
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let seq=0;const pending=new Map();ws.onmessage=e=>{const v=JSON.parse(e.data);if(v.id&&pending.has(v.id)){const [r,j]=pending.get(v.id);pending.delete(v.id);v.error?j(Error(JSON.stringify(v.error))):r(v.result)}};
 const cdp=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const metrics=async()=>Object.fromEntries((await cdp('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
 const runs=[];
 await cdp('Page.enable');await cdp('Performance.enable');
 for(const width of [500,1100])for(const trial of [1,2])for(const [name,path] of (trial===1?variants:[...variants].reverse())){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:pathToFileURL(path).href});
  for(let n=0;n<50;n++){await sleep(100);if(await ev('window.fixtureReady===true').catch(()=>false))break}
  assert(await ev('window.fixtureReady===true'));
  await sleep(400);
  const before=await metrics();
  const drawer=await ev(`(async()=>{const frames=[],wait=ms=>new Promise(r=>setTimeout(r,ms));let run=true,last=0;function loop(t){if(last)frames.push(t-last);last=t;if(run)requestAnimationFrame(loop)}requestAnimationFrame(loop);for(let i=0;i<6;i++){document.getElementById('sidebar-toggle').click();await wait(500)}run=false;return frames})()`);
  const middle=await metrics();
  const scroll=await ev(`(async()=>{const frames=[];let last=0;for(let i=0;i<120;i++){const t=await new Promise(requestAnimationFrame);if(last)frames.push(t-last);last=t;window.scrollTo(0,i*70)}return frames})()`);
  const after=await metrics();
  function summarize(samples,a,b){const sorted=[...samples].sort((a,b)=>a-b);const average=samples.reduce((a,b)=>a+b,0)/samples.length;return {frames:samples.length,fps:1000/average,p95Ms:sorted[Math.ceil(sorted.length*.95)-1],over25ms:samples.filter(x=>x>25).length,layoutCount:b.LayoutCount-a.LayoutCount,layoutMs:(b.LayoutDuration-a.LayoutDuration)*1000,styleCount:b.RecalcStyleCount-a.RecalcStyleCount,styleMs:(b.RecalcStyleDuration-a.RecalcStyleDuration)*1000}}
  const result={name,width,trial,drawer:summarize(drawer,before,middle),scroll:summarize(scroll,middle,after)};runs.push(result);console.log(JSON.stringify(result));
 }
 await writeFile(report,JSON.stringify({scope:'headless Chrome, synthetic long lesson; not Android GPU presentation',runs},null,2));
}finally{ws?.close();browser.kill();await sleep(300);await rm(tmp,{recursive:true,force:true})}
