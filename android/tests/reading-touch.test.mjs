// Trusted Chrome touch events exercise implicit capture transfer and nested
// scrolling (dispatchEvent-only tests cannot reproduce implicit capture).
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const web=resolve(process.argv[2],'www');
const chrome=process.env.CHROME_BIN||'google-chrome';
const temp=await mkdtemp(join(tmpdir(),'ld-trusted-touch-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const index=await readFile(join(web,'index.html'),'utf8');
const styles=[...index.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(([tag])=>tag.replace(/href="([^"]+)"/,(_,href)=>'href="'+pathToFileURL(join(web,href.split('?')[0])).href+'"')).join('');
const reader=(await readFile(join(web,'release-166/js/dual-reader-234.js'),'utf8')).replaceAll('export function ','function ');
await writeFile(join(temp,'fixture.html'),`<!doctype html><html data-theme="starry-universe" data-mode="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}</head><body><div class="shell" data-rail="compact"><aside class="sidebar"></aside><main><header class="topbar">设置</header><div class="content"><article id="lesson" class="lessonview mathematics"><h1>阅读测试</h1><h2 class="chapter">第一页</h2><div class="ld-grammar-card"><p id="ordinary">普通正文文字——从内容内部开始滑动，而不是顶部空白区域。</p><div id="formula-card" class="ld-grammar-formula"><div id="formula" class="ld-tex ld-tex-display"><span id="formula-inner" style="display:inline-block;width:1200px;text-align:left">长公式：e = 1 + 1 + 1/2! + 1/3! + 1/4! + …</span></div></div><p id="after">公式之后的普通正文</p></div><h2 class="chapter">第二页</h2><div class="ld-grammar-card"><p id="second">第二页普通正文。反向滑动可返回第一页。</p></div><h2 class="chapter">第三页</h2><p>第三页普通正文</p></article></div></main></div><script>
localStorage.setItem('ld-reader-mode-v1','"paged"');localStorage.removeItem('ld-reader-position-v1');
${reader}
window.trace=[];for(const type of ['pointerdown','gotpointercapture','lostpointercapture','pointercancel']) document.addEventListener(type,e=>trace.push([type,e.target.id||e.target.className,e.isTrusted]),true);
mountReader(document.querySelector('#lesson'),'touch-fixture');window.ready=true;
</script></body></html>`);
const browser=spawn(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--allow-file-access-from-files','--remote-debugging-port=0','--user-data-dir='+join(temp,'profile'),'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';browser.stderr.on('data',x=>stderr+=x);
let sock;
try{
 let port;
 for(let n=0;n<100&&!port;n++){await sleep(100);try{port=Number((await readFile(join(temp,'profile','DevToolsActivePort'),'utf8')).split('\n')[0])}catch{}}
 assert(port,'Chrome failed to start: '+stderr.slice(-1500));
 const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const target=targets.find(x=>x.type==='page');assert(target);
 sock=new WebSocket(target.webSocketDebuggerUrl);await new Promise((res,rej)=>{sock.onopen=res;sock.onerror=rej});
 let seq=0;const pending=new Map();sock.onmessage=e=>{const v=JSON.parse(e.data);if(v.id&&pending.has(v.id)){const [res,rej]=pending.get(v.id);pending.delete(v.id);v.error?rej(new Error(JSON.stringify(v.error))):res(v.result)}};
 const cdp=(method,params={})=>new Promise((res,rej)=>{const id=++seq;pending.set(id,[res,rej]);sock.send(JSON.stringify({id,method,params}))});
 const evaluate=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 await cdp('Page.enable');
 const current=()=>evaluate("Array.from(document.querySelectorAll('.ldr-page')).findIndex(p=>p.dataset.readerPage==='current')");
 const turning=()=>evaluate("document.querySelector('.ldr-deck').hasAttribute('data-turning')");
 const formulaOffset=()=>evaluate("document.querySelector('#formula').scrollLeft");
 const point=async(sel,direction)=>{
  const pos=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect();return {x:r.left+r.width*${direction<0?.8:.2},y:r.top+r.height/2,width:document.querySelector('.ldr-deck').getBoundingClientRect().width,hit:document.elementFromPoint(r.left+r.width*${direction<0?.8:.2},r.top+r.height/2)?.closest(${JSON.stringify(sel)})===e}})()`);
  assert(pos.hit,'touch point obscured: '+sel+' '+JSON.stringify(pos));return pos;
 };
 const touch=async(type,x,y)=>cdp('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1,radiusX:5,radiusY:5,force:.7}]});
 const drag=async(sel,direction,local=false)=>{
  const p=await point(sel,direction),distance=Math.min(p.width*.54,direction<0?p.x-8:await evaluate('innerWidth')-p.x-8);
  assert(distance>40,'insufficient swipe distance '+JSON.stringify(p));
  await touch('touchStart',p.x,p.y);await sleep(45);
  for(let i=1;i<=6;i++){await touch('touchMove',p.x+direction*distance*i/6,p.y);await sleep(40)}
  assert.equal(await turning(),!local,local?'formula must not start a turn':'content must still follow finger after implicit capture transfer');
  await touch('touchEnd',p.x+direction*distance,p.y);await sleep(500);
 };
 for(const [width,height] of [[500,844],[1100,760]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await cdp('Page.navigate',{url:pathToFileURL(join(temp,'fixture.html')).href});
  for(let i=0;i<50;i++){await sleep(100);if(await evaluate('window.ready===true&&!!document.querySelector(".ldr-page")').catch(()=>false))break}
  assert.equal(await current(),0);
  assert.equal(await formulaOffset(),0);
  await drag('#formula',-1,true);
  assert((await formulaOffset())>30,'long formula should pan horizontally');
  assert.equal(await current(),0,'formula swipe must stay on same page');
  await evaluate("document.querySelector('#formula').scrollLeft=100000");
  const edge=await formulaOffset();await drag('#formula',-1,true);
  assert.equal(await formulaOffset(),edge,'formula clamps at boundary');assert.equal(await current(),0,'gesture never leaks into pager at boundary');
  await drag('#formula',1,true);assert((await formulaOffset())<edge,'reverse formula swipe');
  await drag('#ordinary',-1);assert.equal(await current(),1,'ordinary text swipe advances');
  assert(await evaluate("trace.some(e=>e[0]==='lostpointercapture'&&e[1]==='ordinary'&&e[2]===true)"),'real child capture transfer exercised');
  await drag('#second',1);assert.equal(await current(),0,'ordinary reverse swipe returns');
  console.log('PASS trusted touch:',width,height,'formula drag both directions/edge; child capture transfer; next/previous page');
 }
}finally{sock?.close();browser.kill('SIGTERM');await sleep(500);await rm(temp,{recursive:true,force:true})}
