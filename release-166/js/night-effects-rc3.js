/* Aero Coast: refracting sea pearls and light motes in both modes.
   Frutiger Oasis: retain its original RC4 night accents. */
(function(){
'use strict';
const TAU=Math.PI*2;
const fract=x=>x-Math.floor(x);
const noise=n=>fract(Math.sin(n*127.1+311.7)*43758.5453123);
const colors={
 aero:['#a7d9ff','#b5a3ff','#f4d1ff'],
 frutiger:['#81ffe0','#8ce9ff','#e3ffbc']
};
function glint(p,x,y,r,alpha,color,sharp=false){
 if(alpha<=.012)return;
 p.save();p.globalAlpha=alpha;
 const glow=p.createRadialGradient(x,y,0,x,y,r*4.7);
 glow.addColorStop(0,color);glow.addColorStop(.22,color+'95');glow.addColorStop(1,color+'00');
 p.fillStyle=glow;p.fillRect(x-r*5,y-r*5,r*10,r*10);
 p.fillStyle='#f2feff';
 const size=sharp?r*2.05:r*.85,waist=r*.28;
 p.beginPath();p.moveTo(x,y-size);p.lineTo(x+waist,y-waist);p.lineTo(x+size,y);
 p.lineTo(x+waist,y+waist);p.lineTo(x,y+size);p.lineTo(x-waist,y+waist);
 p.lineTo(x-size,y);p.lineTo(x-waist,y-waist);p.closePath();p.fill();
 p.restore();
}
function ribbon(p,x,y,len,bend,width,alpha,color){
 if(alpha<=.012)return;
 p.save();p.globalAlpha=alpha;p.lineWidth=width;p.lineCap='round';
 const gradient=p.createLinearGradient(x-len*.5,y,x+len*.5,y);
 gradient.addColorStop(0,color+'00');gradient.addColorStop(.38,color+'7a');
 gradient.addColorStop(.57,'#f4f7ff');gradient.addColorStop(1,color+'00');
 p.strokeStyle=gradient;p.beginPath();p.moveTo(x-len*.5,y+bend*.28);
 p.quadraticCurveTo(x-len*.12,y-bend,x+len*.5,y-bend*.34);p.stroke();p.restore();
}
// Filled, refracting sea pearls rather than outlines; small droplets have
// colored transmission, an internal caustic and a soft white specular lobe.
function pearl(p,x,y,r,alpha,night,seed){
 if(alpha<.018)return;
 p.save();p.globalAlpha=alpha;
 const outer=p.createRadialGradient(x-r*.27,y-r*.35,r*.08,x,y,r);
 outer.addColorStop(0,night?'#d2f7ff82':'#f1ffffaa');
 outer.addColorStop(.36,night?'#577baf30':'#c4eaff25');
 outer.addColorStop(.67,night?'#417abf38':'#b0e7ff24');
 outer.addColorStop(.87,night?'#8f9fff88':(seed>.5?'#ecd0ffb8':'#8cfff4b8'));
 outer.addColorStop(1,night?'#92d8ff25':'#d4faff50');
 p.fillStyle=outer;p.beginPath();p.arc(x,y,r,0,TAU);p.fill();
 // Elliptic light distribution without an ellipse path or visible ring.
 const caustic=p.createRadialGradient(x+r*.30,y+r*.43,0,x+r*.30,y+r*.43,r*.47);
 caustic.addColorStop(0,night?'#a4ecffcf':'#fff5c9da');caustic.addColorStop(.42,night?'#aabaff70':'#c3f5fd95');caustic.addColorStop(1,'#e7fbff00');
 p.fillStyle=caustic;p.fillRect(x-r,y-r,r*2,r*2);
 const spec=p.createRadialGradient(x-r*.40,y-r*.42,0,x-r*.40,y-r*.42,r*.42);
 spec.addColorStop(0,'#fffffffa');spec.addColorStop(.3,'#ffffffac');spec.addColorStop(1,'#ffffff00');
 p.fillStyle=spec;p.fillRect(x-r,y-r,r*2,r*2);
 p.restore();
}
// A softly sculpted four-point prism, not a pair of straight strokes.
function prism(p,x,y,r,alpha,color,large){
 if(alpha<.018)return;
 p.save();p.globalAlpha=alpha;
 const g=p.createRadialGradient(x,y,0,x,y,r*(large?5.5:4.2));
 g.addColorStop(0,'#ffffffee');g.addColorStop(.2,color+'b0');g.addColorStop(1,color+'00');
 p.fillStyle=g;const span=r*(large?6:4.5);p.fillRect(x-span,y-span,span*2,span*2);
 const size=r*(large?2.6:1.15),q=size*.18;
 p.fillStyle='#f7fcff';p.beginPath();p.moveTo(x,y-size);
 p.quadraticCurveTo(x+q,y-q,x+size,y);
 p.quadraticCurveTo(x+q,y+q,x,y+size);
 p.quadraticCurveTo(x-q,y+q,x-size,y);
 p.quadraticCurveTo(x-q,y-q,x,y-size);
 p.closePath();p.fill();p.restore();
}
function coast(p,t,w,h,dark){
 const scale=Math.min(1.45,Math.max(.8,w/390)),n=w<700?8:12;
 const palette=dark?['#a1dfff','#beb3ff','#edc7ff']:['#dcfbff','#fff2cb','#c4f5ff'];
 // Gentle, vertically drifting sea-glass pearls. The center remains quiet;
 // fewer nocturnal pearls and a violet/blue phosphorescent palette.
 for(let i=0;i<(dark?Math.ceil(n*.65):n);i++){
  const s=noise(i+71),period=18+noise(i+91)*22,cycle=fract(t/period+noise(i+103));
  const side=i%3===0;
  const x=w*(side?.73+.24*noise(i+119):.04+.26*noise(i+119))+Math.sin(t*.30+i*2)*w*.018;
  const y=h*(1.035-1.10*cycle)+Math.sin(t*.53+i)*4*scale;
  const r=(5+s*10)*scale*(dark?.72:1),alpha=Math.sin(Math.PI*cycle)**1.6*(dark?.42:.68);
  pearl(p,x,y,r,alpha,dark,s);
 }
 // Sea sparkle: individual curved four-point prisms with a soft radial
 // glow. Along both margins by day; phosphorescent clusters over the
 // lower shoreline at night. No free-floating strokes, ripples or rings.
 for(let i=0;i<(dark?26:19);i++){
  const s=noise(i+201),cycle=fract(t/(4+s*7)+noise(i+223));
  const sky=dark?i%5===0:i%3===0;
  const side=i%3===1;
  const x=w*(sky?(side?.69+.28*noise(i+280):.025+.27*noise(i+280)):.035+.93*noise(i+280))+Math.sin(t*.37+i)*w*.008;
  const y=sky?h*(.045+.50*noise(i+302)):h*(.69+.29*noise(i+335))-cycle*8*scale;
  const alpha=Math.sin(Math.PI*cycle)**3*(dark?(sky?.40:.60):.42)*(0.65+s*.35);
  const r=(dark?1.0+s*1.65:.65+s*1.4)*scale;
  prism(p,x,y,r,alpha,palette[i%3],i%7===0);
 }
 // A rare constellation of soft motes drifts diagonally, not a drawn line.
 // The trail is eight separated fading pinpoints with no hard edges.
 if(dark){
  const phase=fract(t/27+.37),age=phase*27;
  if(age<2.4){
   const life=age/2.4,alpha=Math.sin(life*Math.PI)*.65;
   const x=w*(.78-.20*life),y=h*(.07+.12*life);
   for(let j=7;j>=0;j--){
    const a=alpha*(1-j/8)**1.7;prism(p,x+j*3.5*scale,y-j*2.2*scale,(j===0?1.8:.62)*scale,a,palette[j%3],j===0);
   }
  }
 }
}
function oasis(p,t,w,h){
 // Emerald fireflies drift up from grass and lakeside. Glints stay near the
 // sides and lower half; warm white pinpoints nod to the future-city lights.
 const palette=colors.frutiger,scale=Math.min(w/390,1.35);
 for(let i=0;i<14;i++){
  const s=noise(i+401),cycle=fract(t/(8+s*9)+noise(i+421));
  const side=i%3===0?1:0;
  const x=w*(side? .80+.18*noise(i+460):.02+.24*noise(i+460))+Math.sin(t*.43+i*1.9)*w*.013;
  const y=h*(.98-cycle*(.28+.25*s));
  const alpha=Math.pow(Math.sin(Math.PI*cycle),2)*(.18+s*.17);
  if(i%5===0){
   p.save();p.globalAlpha=alpha*.38;p.strokeStyle=palette[i%3];p.lineWidth=.65;
   p.beginPath();p.moveTo(x-1,y+5*scale);p.quadraticCurveTo(x-3,y+2*scale,x,y);p.stroke();p.restore();
  }
  glint(p,x,y,(.8+s*1.2)*scale,alpha,palette[i%3],i%6===0);
 }
 // Brief, luminous open reflections skim the lake. The center text zone
 // stays quiet, and the effect follows the existing lake rather than orbiting.
 for(let i=0;i<3;i++){
  const s=noise(i+521),cycle=fract(t/(9+s*5)+noise(i+561));
  const x=w*(.04+.40*noise(i+581));const y=h*(.53+.11*noise(i+601))+Math.sin(t*.4+i)*2.4;
  ribbon(p,x,y,(12+22*s)*scale,1.3+s*2,.7,Math.sin(cycle*Math.PI)**2*.16,palette[i%3]);
 }
}
function draw(p,theme,now,w,h){
 if(!p||!Number.isFinite(now)||w<=0||h<=0)return false;
 const t=now/1000;
 if(theme!=='frutiger')return false;
 oasis(p,t,w,h);
 return true;
}
globalThis.LinguaNightEffects=Object.freeze({draw});
globalThis.LinguaCoastEffects=Object.freeze({draw(p,now,w,h,dark){
 if(!p||!Number.isFinite(now)||w<=0||h<=0)return false;
 coast(p,now/1000,w,h,!!dark);return true;
}});
})();
