import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root=path.join(process.argv[2],'www','release-166','js');
let gradients=0,blits=0,depth=0;
const ctx=()=>new Proxy({
 createRadialGradient(){gradients++;return {addColorStop(){}}},
 createLinearGradient(){gradients++;return {addColorStop(){}}},
 save(){depth++},restore(){depth--},
 drawImage(img,x,y,w,h){assert([x,y,w,h].every(Number.isFinite));assert(w>0&&h>0);blits++}
},{get(t,k){return k in t?t[k]:(()=>{})},set(t,k,v){t[k]=v;return true}});
class Canvas{constructor(w,h){this.width=w;this.height=h;this.c=ctx()}getContext(){return this.c}}
const sandbox={OffscreenCanvas:Canvas,Math};vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root,'theme-motion-rc12.js'),'utf8'),sandbox);
const engine=sandbox.LinguaThemeMotionRC12;
const themes=['frutiger','fluent','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple'];
let cases=0;
for(const t of themes)for(const dark of [false,true]){
 if(t==='frutiger'&&dark)continue;
 const p=ctx();assert(engine.draw(p,t,100,420,900,dark));assert.equal(depth,0);
 const old=gradients;blits=0;
 assert(engine.draw(p,t,450,420,900,dark));assert.equal(old,gradients);assert(blits>0&&blits<=40);assert.equal(depth,0);
 blits=0;assert(engine.draw(p,t,1400,840,900,dark));assert.equal(old,gradients);assert(blits>0&&blits<=40);assert.equal(depth,0);cases++;
}
assert.equal(cases,17);
const source=fs.readFileSync(path.join(root,'immersion-global-fullscreen-238.js'),'utf8');
const drawSource=source.slice(source.indexOf('function draw(now){'),source.indexOf('function motionUpdate(){'));
assert(!drawSource.includes('particles.forEach'));assert(!drawSource.includes('shadowBlur'));
let calls=[], id='frutiger',dark=false,settings={motion:true},reduce={matches:false},doc={hidden:false},dataset={mode:'light',ldPerfParticles:'on'};
const runtime={theme:()=>id,themes:Object.fromEntries([...themes,'aero'].map(t=>[t,{}])),paint:{clearRect(){}},settings,reduce,document:doc,root:{dataset},last:0,w:420,h:900,frame:0,requestAnimationFrame(){return 1},LinguaOasisNightEffects:{draw(){calls.push('oasis');return true}},LinguaCoastEffects:{draw(){calls.push('aero');return true}},LinguaThemeMotionRC12:{draw(p,t){calls.push(t);return true}}};
vm.createContext(runtime);vm.runInContext(drawSource,runtime);
for(const t of [...themes,'aero'])for(const mode of ['light','dark']){
 id=t;dataset.mode=mode;calls=[];runtime.last=0;runtime.draw(100);
 assert.deepEqual(calls,[t==='frutiger'&&mode==='dark'?'oasis':t]);
 runtime.draw(101);assert.equal(calls.length,1);
}
for(const [obj,key,value] of [[settings,'motion',false],[reduce,'matches',true],[doc,'hidden',true],[dataset,'ldPerfParticles','off']]){
 const old=obj[key];obj[key]=value;calls=[];runtime.last=0;runtime.draw(100);assert.deepEqual(calls,[]);obj[key]=old;
}
console.log('PASS: 17 theme/mode paths + 3 retained effect paths, bounded sprite blits, no per-frame gradients, 30fps and visibility guards');
