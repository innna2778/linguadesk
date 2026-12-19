/* Android RC11 only. Emerald lake pearls and ivory/jade fireflies.
 * Sprites are created once in RAM, not redrawn with gradients every frame. */
(function(){
'use strict';
const tau=Math.PI*2,fract=x=>x-Math.floor(x);
const noise=n=>fract(Math.sin(n*127.1+311.7)*43758.5453123);
let spriteSet;
function surface(size){
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(size,size);
 if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=c.height=size;return c}
 return null;
}
function pearl(p,hue){
 const x=64,y=64,r=50;
 const lens=p.createRadialGradient(46,40,5,x,y,r);
 lens.addColorStop(0,'#e4fff3b4');lens.addColorStop(.30,'#87ebd225');
 lens.addColorStop(.60,'#2d8d7750');lens.addColorStop(.83,hue+'a8');lens.addColorStop(1,hue+'28');
 p.fillStyle=lens;p.beginPath();p.arc(x,y,r,0,tau);p.fill();
 const caustic=p.createRadialGradient(83,86,0,83,86,24);
 caustic.addColorStop(0,'#e1ffd8d9');caustic.addColorStop(.35,hue+'9a');caustic.addColorStop(1,hue+'00');
 p.fillStyle=caustic;p.fillRect(14,14,100,100);
 const white=p.createRadialGradient(43,38,0,43,38,21);
 white.addColorStop(0,'#fffffff9');white.addColorStop(.28,'#edffefd0');white.addColorStop(1,'#e8ffed00');
 p.fillStyle=white;p.fillRect(14,14,100,100);
 const pin=p.createRadialGradient(78,34,0,78,34,8);
 pin.addColorStop(0,'#fffffff0');pin.addColorStop(1,'#ffffff00');
 p.fillStyle=pin;p.fillRect(14,14,100,100);
}
function glimmer(p,hue){
 const g=p.createRadialGradient(64,64,0,64,64,60);
 g.addColorStop(0,'#fffffff9');g.addColorStop(.15,hue+'e8');g.addColorStop(.44,hue+'49');g.addColorStop(1,hue+'00');
 p.fillStyle=g;p.fillRect(0,0,128,128);
 p.fillStyle='#faffed';p.beginPath();p.moveTo(64,46);
 p.quadraticCurveTo(69,59,82,64);p.quadraticCurveTo(69,69,64,82);
 p.quadraticCurveTo(59,69,46,64);p.quadraticCurveTo(59,59,64,46);
 p.closePath();p.fill();
}
function sprites(){
 if(spriteSet)return spriteSet;
 const colors=['#80ffbe','#86e8ff','#e7ffbb'];
 const make=(fn,c)=>{const s=surface(128);if(!s)return null;const ctx=s.getContext('2d');if(!ctx)return null;fn(ctx,c);return s};
 const pearls=colors.map(c=>make(pearl,c));const lights=colors.map(c=>make(glimmer,c));
 if(pearls.some(x=>!x)||lights.some(x=>!x))return null;
 return spriteSet={pearls,lights};
}
function blit(p,s,x,y,r,a){
 if(a<.012||!s)return;p.globalAlpha=a;
 p.drawImage(s,x-r,y-r,2*r,2*r);
}
function draw(p,now,w,h){
 if(!p||!Number.isFinite(now)||w<=0||h<=0)return false;
 const art=sprites();if(!art)return false;
 const t=now*.001,scale=Math.min(1.45,Math.max(.82,w/390)),n=w<700?8:12;
 p.save();
 // Submerged-lake jade pearls: drifting upward beside the reading area.
 for(let i=0;i<n;i++){
  const s=noise(i+700),phase=fract(t/(21+s*25)+noise(i+732));
  const right=i%3===0,x=w*(right?.76+.19*noise(i+747):.04+.22*noise(i+747))+Math.sin(t*.29+i*2.1)*w*.018;
  const y=h*(1.055-1.12*phase)+Math.sin(t*.45+i)*5*scale;
  const r=(8+s*13)*scale,alpha=Math.pow(Math.sin(phase*Math.PI),1.65)*(.38+s*.32);
  blit(p,art.pearls[i%3],x,y,r*1.28,alpha);
 }
 // Emerald fireflies, predominantly over the grassy banks and lake below the text.
 for(let i=0;i<(w<700?18:25);i++){
  const s=noise(i+811),phase=fract(t/(7+s*9)+noise(i+830));
  const sky=i%5===0,right=i%3===1;
  const x=w*(sky?(right?.78+.20*noise(i+862):.025+.23*noise(i+862)):.03+.94*noise(i+862))+Math.sin(t*.48+i)*w*.012;
  const y=sky?h*(.10+.44*noise(i+884)):h*(.97-phase*(.15+.28*s));
  const a=Math.sin(Math.PI*phase)**3*(sky?.42:.60)*(0.65+s*.35);
  blit(p,art.lights[i%3],x,y,(4+s*7)*scale,a);
 }
 // A few very soft reflections appear in the lake, never drawn as hard rings or strokes.
 for(let i=0;i<3;i++){
  const s=noise(i+920),phase=fract(t/(11+s*8)+noise(i+942));
  const x=w*(.08+.32*noise(i+961)),y=h*(.54+.11*noise(i+971))+Math.sin(t*.3+i)*2.3;
  blit(p,art.lights[i%3],x,y,(7+s*5)*scale,Math.sin(Math.PI*phase)**3*.21);
 }
 p.restore();return true;
}
globalThis.LinguaOasisNightEffects=Object.freeze({draw});
})();
