import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'ld-piper-sequence-'));const tick=()=>new Promise(r=>setImmediate(r));const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const assets=process.argv[2]?join(process.argv[2],'www/release-166/js'):null;
 await writeFile(join(dir,'package.json'),'{"type":"module"}');
 for(const [from,to] of [['voice-settings-android.mjs','voice-settings-233.js'],['native-bridge.mjs','native-bridge.js'],['pronunciation-android.mjs','pronunciation-233.js']]){
  const src=assets?join(assets,to):new URL('../web/'+from,import.meta.url);
  await writeFile(join(dir,to),(await readFile(src,'utf8')).replaceAll('.mjs','.js'))
 }
 await mkdir(join(dir,'ro-voice'));await writeFile(join(dir,'ro-voice/player.js'),'export function playBundled(){} export function cancelBundled(){}');
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.events={};this.value='';this.textContent='';this.checked=false;this.isConnected=true;}
  append(...nodes){this.children.push(...nodes);if(this.tag==='select'&&!this.value&&nodes[0])this.value=nodes[0].value;}
  prepend(...nodes){this.children.unshift(...nodes);}
  replaceChildren(...n){this.children=n;this.value=n[0]?.value||'';}
  setAttribute(k,v){this[k]=v}
  get options(){return this.children}
  addEventListener(k,f){this.events[k]=f}
  click(){this.events.click?.()}
 }
 const storage=new Map(),calls=[],requests=[],pending=new Map();
 globalThis.document={createElement:t=>new Element(t)};globalThis.window=globalThis;globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};globalThis.dispatchEvent=()=>{};globalThis.addEventListener=()=>{};globalThis.removeEventListener=()=>{};globalThis.CustomEvent=class{};
 globalThis.speechSynthesis={getVoices:()=>[],cancel(){},addEventListener(){},removeEventListener(){}};
 globalThis.LinguaNative={postMessage(raw){
  const r=JSON.parse(raw);requests.push(r);
  const send=(data)=>this.onmessage({data:JSON.stringify({id:r.id,...data})});
  const reply=(ok=true,error=null)=>send({ok,value:true,error});
  const progress=(line,stage)=>send({event:'progress',value:{line,stage}});
  if(r.method==='piperSpeakSequence'){calls.push(r.args.lines);pending.set(r.id,{reply,progress})}
  else if(r.method==='ttsStop'){for(const [id,c] of pending){pending.delete(id);c.reply(false,'stopped')}reply()}
  else reply();
 }};
 const voice=await import(pathToFileURL(join(dir,'voice-settings-233.js')));voice.saveVoiceSettings('ro',{engine:'piper',rate:1});
 const m=await import(pathToFileURL(join(dir,'pronunciation-233.js')));
 const root=new Element('div'),texts=['Bună!','Mă cheamă Alex.','Sunt din China. Încântat!'];
 m.mountPronunciation(root,{lang:'ro',dialogue:texts.map(text=>({text}))});
 const walk=e=>[e,...e.children.flatMap(walk)],els=walk(root),loop=els.find(e=>e.tag==='input'),btn=els.find(e=>e.textContent==='连续播放对话'),stop=els.find(e=>e.textContent==='■ 停止'),play=els.find(e=>e.textContent==='▶ 播放'),status=els.find(e=>e.role==='status'),selection=els.find(e=>e['aria-label']==='选择朗读内容');
 const current=()=>pending.values().next().value;
 const complete=async(ok=true,error=null)=>{const [id,c]=pending.entries().next().value;pending.delete(id);c.reply(ok,error);await tick();};
 loop.checked=true;btn.click();assert.deepEqual(calls,[texts]);assert.equal(requests.filter(x=>x.method==='piperSpeakSequence').length,1);
 current().progress(1,'playing');assert.equal(selection.value,'1');assert.match(status.textContent,/Mă cheamă Alex/);
 current().progress(2,'retrying');assert.match(status.textContent,/重连/);assert.equal(selection.value,'2');
 const nStops=requests.filter(x=>x.method==='ttsStop').length;
 await complete();await wait(380);assert.deepEqual(calls,[texts,texts]);
 assert.equal(requests.filter(x=>x.method==='ttsStop').length,nStops,'no stop at natural loop boundary');
 // Restarting twice cancels prior runs, not just the next line.
 const stale=current();btn.click();btn.click();await tick();assert.equal(pending.size,1);
 current().progress(0,'playing');const currentStatus=status.textContent;stale.progress(2,'playing');stale.reply();await tick();assert.equal(status.textContent,currentStatus);
 stop.click();await tick();await wait(400);assert.equal(status.textContent,'已停止');assert.equal(pending.size,0);
 // Loop off plays once; a single selected line uses the same resilient native path.
 loop.checked=false;btn.click();await complete();await wait(150);assert.equal(status.textContent,'播放完成');assert.equal(pending.size,0);
 selection.value='2';play.click();assert.deepEqual(calls.at(-1),[texts[2]]);
 current().progress(0,'playing');await complete(false,'音频轨恢复失败');assert.match(status.textContent,/恢复失败/);assert.equal(pending.size,0);
 console.log('PASS RC22: full native dialogue, exact user phrases, progress, repeated clicks, cancellation, retry reporting, single line, repeat boundary and no silent skip');
}finally{await rm(dir,{recursive:true,force:true})}
