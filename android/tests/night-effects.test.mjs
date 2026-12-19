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
 ellipse(){throw Error('Unexpected ellipse')},arc:(...a)=>check('arc',...a)
};
const sandbox={};vm.createContext(sandbox);vm.runInContext(src,sandbox);
const draw=sandbox.LinguaNightEffects.draw,coast=sandbox.LinguaCoastEffects.draw;
for(const [w,h] of [[360,780],[412,915],[1200,800]])for(const time of [0,1000,9273,19000,240000]){
 actions=[];assert(coast(ctx,time,w,h,false));assert.equal(depth,0);const day=JSON.stringify(actions);
 assert(actions.some(x=>x[0]==='arc'));assert(actions.some(x=>x[0]==='radial'));assert(!actions.some(x=>x[0]==='stroke'||x[0]==='ellipse'));
 actions=[];assert(coast(ctx,time,w,h,true));assert.equal(depth,0);assert.notEqual(JSON.stringify(actions),day);
 assert(actions.some(x=>x[0]==='arc'));assert(actions.some(x=>x[0]==='radial'));assert(!actions.some(x=>x[0]==='stroke'||x[0]==='ellipse'));
 actions=[];assert(draw(ctx,'frutiger',time,w,h));assert.equal(depth,0);assert.notEqual(JSON.stringify(actions),day);
 assert(!draw(ctx,'aero',time,w,h));assert(!draw(ctx,'fluent',time,w,h));
}
// Execute the actual engine draw function against a recording Canvas.
// Distinguish large, stroked ellipses from tiny filled bubble highlights.
const engine=fs.readFileSync(new URL('../../release-166/js/immersion-global-fullscreen-238.js',import.meta.url),'utf8');
const frameSource=engine.slice(engine.indexOf('function draw(now){'),engine.indexOf('function motionUpdate(){'));
assert(frameSource.startsWith('function draw(now){'));
const run=(id,mode,opts={})=>{
 actions=[];depth=0;
 let accents=0,coasts=0,scheduled=0;
 const context={...ctx,clearRect:(...a)=>check('clear',...a),ellipse:(...a)=>check('ellipse',...a),arc:(...a)=>check('arc',...a),bezierCurveTo:(...a)=>check('bezier',...a)};
 const state={
  frame:0,paint:context,w:390,h:844,particles:[{x:100,y:400,r:2,v:12,phase:.3,spin:.5},{x:200,y:550,r:1.5,v:10,phase:.6,spin:.3}],last:0,visualTheme:id,nextMeteor:Infinity,meteor:null,
  theme:()=>id,themes:{[id]:{hues:['#ccffff','#b0ffee','#eefaff']}},settings:{motion:!opts.disabled},reduce:{matches:!!opts.reduce},
  document:{hidden:!!opts.hidden},root:{dataset:{mode}},
  requestAnimationFrame:()=>{scheduled++;return 1},
  LinguaNightEffects:{draw(...a){accents++;return draw(...a)}},LinguaCoastEffects:{draw(...a){coasts++;return coast(...a)}}
 };
 vm.createContext(state);vm.runInContext(frameSource+';draw(9273);',state);
 assert.equal(depth,0);
 const ellipses=actions.filter(x=>x[0]==='ellipse');
 return {large:ellipses.filter(x=>x[3]>=8).length,highlight:ellipses.filter(x=>x[3]<8).length,bubbles:actions.filter(x=>x[0]==='arc').length,waves:actions.filter(x=>x[0]==='curve').length,accents,coasts,scheduled,actions:[...actions]};
};
const fd=run('frutiger','dark'),fl=run('frutiger','light');
assert.equal(fd.large,0);assert.equal(fd.highlight,2);assert.equal(fd.bubbles,2);assert.equal(fd.accents,1);
assert.equal(fl.large,7);assert.equal(fl.highlight,2);assert.equal(fl.bubbles,2);assert.equal(fl.accents,0);
const ad=run('aero','dark'),al=run('aero','light');
for(const c of [ad,al]){
 assert.equal(c.large,0);assert.equal(c.highlight,0);assert.equal(c.coasts,1);assert.equal(c.accents,0);assert(c.bubbles>0);
 assert(!c.actions.some(x=>x[0]==='stroke'||x[0]==='ellipse'));assert.equal(c.scheduled,1);
}
assert.notDeepEqual(ad.actions,al.actions);
const other=run('fluent','dark');assert.equal(other.accents,0);assert.equal(other.coasts,0);assert.equal(other.bubbles,2);assert.equal(other.actions.filter(x=>x[0]==='bezier').length,3);
for(const flag of ['hidden','disabled','reduce']){
 const off=run('aero','dark',{[flag]:true});assert.equal(off.actions.length,0);assert.equal(off.accents,0);assert.equal(off.coasts,0);assert.equal(off.scheduled,0);
}
console.log('PASS: Aero day/night filled pearls and prismatic glints, no stroked marks or ellipse rings; preserved Frutiger bubbles and other theme routing; motion/visibility guards');
