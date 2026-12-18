/* Two original, lightweight night-only accent layers; retain the base particle animation.
   Open strokes and soft, filled light: never draw outlines, halos or ellipse rings. */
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
function coast(p,t,w,h){
 // A sequence of short, open, blue-violet phosphorescent wavelets along the
 // lower shore; spatially sparse, never a large closed outline.
 const palette=colors.aero,scale=Math.min(w/390,1.35);
 for(let i=0;i<6;i++){
  const seed=noise(i+71),cycle=fract(t/(7.5+seed*4)+noise(i+93));
  const x=w*(.04+.86*noise(i+119))+(cycle-.5)*w*.035;
  const y=h*(.94-.25*(x/w)+.035*(noise(i+31)-.5)) + Math.sin(t*.72+i)*2.5;
  const length=(13+seed*26)*scale,alpha=Math.pow(Math.sin(cycle*Math.PI),2)*(.12+seed*.15);
  ribbon(p,x,y,length,3+seed*5,.75*scale+0.25,alpha,palette[i%3]);
 }
 for(let i=0;i<12;i++){
  const s=noise(i+201),cycle=fract(t/(5.5+s*4)+noise(i+223));
  const x=w*(.025+.91*noise(i+280))+Math.sin(t*.44+i)*w*.009;
  // The lower band is the luminous surf / sand, with a few faint sky stars.
  const sky=i%5===0;
  const y=sky?h*(.07+.43*noise(i+302)):h*(.96-.24*(x/w)-.06*noise(i+335)) - cycle*7*scale;
  const alpha=Math.pow(Math.sin(Math.PI*cycle),2)*(sky?.16:.28)*(0.65+s*.35);
  glint(p,x,y,(.66+s*1.15)*scale,alpha,palette[i%3],i%7===0);
 }
 // One faint wandering star streak, with a soft appearance/disappearance.
 const period=22,phase=fract(t/period+.37),age=phase*period;
 if(age<1.35){
  const life=age/1.35,alpha=Math.sin(life*Math.PI)*.27;
  const x=w*(.67-.14*life),y=h*(.12+.07*life),len=26*scale;
  p.save();p.globalAlpha=alpha;p.lineWidth=1;
  const g=p.createLinearGradient(x,y,x+len,y-len*.42);
  g.addColorStop(0,'#e3e6ff');g.addColorStop(1,'#c6acff00');
  p.strokeStyle=g;p.beginPath();p.moveTo(x,y);p.lineTo(x+len,y-len*.42);p.stroke();p.restore();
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
 if(theme==='aero')coast(p,t,w,h);
 else if(theme==='frutiger')oasis(p,t,w,h);
 else return false;
 return true;
}
globalThis.LinguaNightEffects=Object.freeze({draw});
})();
