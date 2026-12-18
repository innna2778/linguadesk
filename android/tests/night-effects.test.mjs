import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=fs.readFileSync(new URL('../../release-166/js/night-effects-rc3.js',import.meta.url),'utf8');
let actions=[],depth=0;
const check=(name,...args)=>{
 for(const arg of args)if(typeof arg==='number')assert(Number.isFinite(arg),name+' invalid coordinate');
 actions.push([name,...args]);
};
const gradient=()=>({addColorStop:(...a)=>check('stop',...a)});
const ctx={
 save(){depth++},restore(){assert(depth>0);depth--},
 createRadialGradient(...a){check('radial',...a);return gradient()},
 createLinearGradient(...a){check('linear',...a);return gradient()},
 fillRect:(...a)=>check('fillRect',...a),beginPath:()=>check('beginPath'),
 moveTo:(...a)=>check('move',...a),lineTo:(...a)=>check('line',...a),quadraticCurveTo:(...a)=>check('curve',...a),
 closePath:()=>check('close'),fill:()=>check('fill'),stroke:()=>check('stroke'),
 ellipse(){throw Error('Unexpected ellipse')},arc(){throw Error('Unexpected circle')}
};
const sandbox={};vm.createContext(sandbox);vm.runInContext(src,sandbox);
const draw=sandbox.LinguaNightEffects.draw;
for(const [w,h] of [[360,780],[412,915],[1200,800]])for(const time of [0,1000,9273,19000,240000]){
 actions=[];assert(draw(ctx,'aero',time,w,h));assert.equal(depth,0);const a=JSON.stringify(actions);assert(actions.some(x=>x[0]==='curve'));
 actions=[];assert(draw(ctx,'frutiger',time,w,h));assert.equal(depth,0);assert.notEqual(JSON.stringify(actions),a);
 assert(!draw(ctx,'fluent',time,w,h));
}
let engine=fs.readFileSync(new URL('../../release-166/js/immersion-global-fullscreen-238.js',import.meta.url),'utf8');
assert(engine.includes("if(dark&&(id==='frutiger'||id==='aero')&&globalThis.LinguaNightEffects?.draw"));
assert(engine.includes("settings.motion")&&engine.includes("document.hidden")&&engine.includes("reduce.matches"));
console.log('PASS: two distinct bounded night renderers, no rings, unchanged reduced-motion and foreground guards');
