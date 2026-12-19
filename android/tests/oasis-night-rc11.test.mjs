import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
const assets=process.argv[2]&&path.join(process.argv[2],'www/release-166/js');
const code=fs.readFileSync(assets?path.join(assets,'oasis-night-rc11.js'):new URL('../web/oasis-night-rc11.mjs',import.meta.url),'utf8');
let draws=[],gradientCount=0,allocated=0,depth=0;
const context={
 save(){depth++},restore(){assert(depth>0);depth--},
 createRadialGradient(...args){assert(args.every(Number.isFinite));gradientCount++;return {addColorStop(){}}}, 
 fillRect(){},beginPath(){},arc(){},fill(){},closePath(){},moveTo(){},quadraticCurveTo(){},
 drawImage(sprite,x,y,w,h){assert([x,y,w,h].every(Number.isFinite));assert(w>0&&h>0);draws.push({id:sprite.id,x,y,w,h,alpha:this.globalAlpha})},
 stroke(){throw Error('Night Oasis must not draw stroke outlines')},ellipse(){throw Error('No ellipse outlines')}
};
class Canvas {constructor(w,h){assert.equal(w,128);assert.equal(h,128);this.id=++allocated}getContext(){return context}}
const env={OffscreenCanvas:Canvas};vm.createContext(env);vm.runInContext(code,env);
const f=env.LinguaOasisNightEffects.draw;
assert(f(context,1000,390,844));assert.equal(allocated,6);assert(gradientCount>0);const initial=gradientCount;
const first=JSON.stringify(draws);assert(draws.some(e=>e.id<=3));assert(draws.some(e=>e.id>3));assert.equal(depth,0);
for(const [w,h] of [[360,780],[412,915],[1440,800]])for(const t of [0,1234,60000,120000]){
 draws=[];assert(f(context,t,w,h));assert(draws.length<=40);assert.equal(depth,0);assert(draws.every(x=>x.alpha>=0&&x.alpha<=1));
}
draws=[];f(context,3000,390,844);assert.notEqual(JSON.stringify(draws),first);
assert.equal(gradientCount,initial,'sprites are not recompiled each frame');assert.equal(allocated,6);
assert.equal(f(context,0,0,0),false);
if(assets){
 const engine=fs.readFileSync(path.join(assets,'immersion-global-fullscreen-238.js'),'utf8');
 assert(engine.includes("if(id==='frutiger'&&dark&&globalThis.LinguaOasisNightEffects?.draw(paint,now,w,h)){frame=requestAnimationFrame(draw);return;}"));
 assert(engine.includes("if(id==='aero'){globalThis.LinguaCoastEffects?.draw"));
 // Verify exclusive routing from actual assembled draw function before legacy particles.
 const frame=engine.slice(engine.indexOf('function draw(now){'),engine.indexOf('function motionUpdate(){'));
 let oasis=0,coast=0,schedule=0;
 const scene={...context,clearRect(){},ellipse(){},bezierCurveTo(){},lineTo(){},stroke(){}};
 const ctx={paint:scene,w:390,h:844,frame:0,particles:[{x:100,y:500,r:2,v:7,phase:0,spin:0}],last:0,visualTheme:'frutiger',nextMeteor:Infinity,meteor:null,
  theme:()=> 'frutiger',themes:{frutiger:{hues:['#fff','#fff','#fff']}},settings:{motion:true},reduce:{matches:false},document:{hidden:false},root:{dataset:{mode:'dark'}},
  requestAnimationFrame:()=>++schedule,LinguaOasisNightEffects:{draw(...args){oasis++;return f(...args)}},LinguaCoastEffects:{draw(){coast++}}};
 vm.createContext(ctx);vm.runInContext(frame+';draw(2000);',ctx);
 assert.equal(oasis,1);assert.equal(coast,0);assert.equal(schedule,1);
}
console.log('PASS: Oasis night: emerald refracting pearls, jade fireflies, six RAM-only sprites reused per frame, isolated route and bounded draw count');
