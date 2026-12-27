/* Android-only ambience. All expensive paint operations happen once per palette.
   No audio caching, no network, no perpetual offscreen render or WebGL context. */
(function(){
'use strict';
const TAU=Math.PI*2, fract=x=>x-Math.floor(x), rnd=n=>fract(Math.sin(n*92.73+7.21)*43758.5453);
const supported=new Set(['frutiger','fluent','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple']);
let active='',sprites=null;
function surface(w=128,h=128){
 const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h});
 return [c,c.getContext('2d')];
}
function radial(p,x,y,r,stops){const g=p.createRadialGradient(x,y,0,x,y,r);for(const [a,b] of stops)g.addColorStop(a,b);return g}
function disc(p,x,y,r,style){p.fillStyle=style;p.beginPath();p.arc(x,y,r,0,TAU);p.fill()}
function glow(color,core='#ffffff'){const [c,p]=surface();disc(p,64,64,61,radial(p,64,64,61,[[0,core],[.16,color],[.45,color+'70'],[1,color+'00']]));return c}
function glint(color){
 const [c,p]=surface();
 disc(p,64,64,62,radial(p,64,64,62,[[0,color+'cc'],[.25,color+'44'],[1,color+'00']]));
 p.fillStyle=radial(p,64,64,61,[[0,'#ffffff'],[.28,color],[1,color+'00']]);
 p.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?6:(i%4===0?58:38);p.lineTo(64+Math.cos(a)*r,64+Math.sin(a)*r)}p.closePath();p.fill();return c;
}
function bubble(){
 const [c,p]=surface();
 disc(p,64,64,57,radial(p,64,64,57,[[0,'#d6ffff08'],[.64,'#a7f7ff18'],[.87,'#6ee4f966'],[.96,'#e8ffffdf'],[1,'#abf8ff18']]));
 p.save();p.beginPath();p.arc(64,64,55,0,TAU);p.clip();const g=p.createLinearGradient(10,5,114,118);g.addColorStop(0,'#ffffffd9');g.addColorStop(.28,'#c9f9ff20');g.addColorStop(.56,'#b4ffe711');g.addColorStop(.84,'#6ed4ec66');g.addColorStop(1,'#fafbffd0');disc(p,64,64,55,g);p.restore();
 p.save();p.translate(44,34);p.rotate(-.65);p.fillStyle='#ffffffdd';p.beginPath();p.ellipse(0,0,21,7,0,0,TAU);p.fill();p.restore();disc(p,85,95,9,radial(p,85,95,9,[[0,'#ffffffbb'],[1,'#ffffff00']]));return c;
}
function aurora(color){
 const [c,p]=surface(256,128);p.save();p.scale(2,1);disc(p,64,64,63,radial(p,64,64,63,[[0,color+'58'],[.25,color+'30'],[1,color+'00']]));p.restore();
 for(let i=0;i<9;i++){const x=22+i*25,y=64+Math.sin(i*.55)*17;
 p.save();p.translate(x,y);p.scale(.32,1.2);disc(p,0,0,42,radial(p,0,0,42,[[0,color+'5d'],[.3,color+'29'],[1,color+'00']]));p.restore()}return c;
}
function ember(color){
 const [c,p]=surface();p.save();p.translate(64,67);p.scale(.4,1);disc(p,0,0,61,radial(p,0,-14,61,[[0,'#fff3b9'],[.18,color],[.42,color+'6c'],[1,color+'00']]));p.restore();
 disc(p,64,37,15,radial(p,64,37,15,[[0,'#ffffe8'],[.32,'#ffe299'],[.6,color],[1,color+'00']]));return c;
}
function maple(dark){
 const [c,p]=surface();const col=dark?'#d36e29':'#e59d29',g=p.createLinearGradient(12,14,110,114);g.addColorStop(0,'#ffcf67');g.addColorStop(.4,col);g.addColorStop(1,'#873623');
 const pts=[[64,4],[76,30],[92,19],[89,45],[120,42],[103,59],[115,72],[86,79],[90,98],[69,90],[64,121],[59,121],[61,90],[38,98],[42,79],[12,72],[25,59],[8,42],[39,45],[36,19],[52,30]];
 p.beginPath();pts.forEach(([x,y])=>p.lineTo(x,y));p.closePath();p.fillStyle=g;p.fill();p.strokeStyle='#783d2d90';p.lineWidth=1.6;p.stroke();p.beginPath();p.moveTo(63,112);p.lineTo(64,12);for(const [x,y] of [[36,28],[22,48],[39,72],[92,28],[106,48],[89,72]]){p.moveTo(63,85);p.lineTo(x,y)}p.stroke();return c;
}
function flake(dark){
 const [c,p]=surface();disc(p,64,64,63,radial(p,64,64,63,[[0,'#e8ffff58'],[.62,'#b8eeff16'],[1,'#b8eeff00']]));
 p.translate(64,64);p.strokeStyle=dark?'#f7ffffed':'#d7f0fff5';p.lineWidth=2.8;p.lineCap='round';for(let i=0;i<6;i++){p.rotate(TAU/6);p.beginPath();p.moveTo(0,0);p.lineTo(0,-52);for(const y of [-22,-35,-46]){p.moveTo(-10,y+8);p.lineTo(0,y);p.lineTo(10,y+8)}p.stroke()}return c;
}
function trail(color){const [c,p]=surface(256,64);const g=p.createLinearGradient(0,0,256,0);g.addColorStop(0,color+'00');g.addColorStop(.76,color+'77');g.addColorStop(1,'#fffaffee');p.fillStyle=g;p.beginPath();p.moveTo(0,32);p.quadraticCurveTo(159,25,245,28);p.quadraticCurveTo(256,32,245,36);p.quadraticCurveTo(159,39,0,32);p.fill();disc(p,243,32,12,radial(p,243,32,12,[[0,'#fffaff'],[.4,color],[1,color+'00']]));return c}
function atlas(id,dark){
 const a={};switch(id){
 case 'frutiger':a.main=bubble();a.small=glint('#b3f5ff');break;
 case 'fluent':a.main=aurora(dark?'#38edcf':'#adf9e7');a.second=aurora(dark?'#9576fd':'#c9b3ff');a.small=glint('#d4f5ff');break;
 case 'ancient-forest':a.main=glow(dark?'#c8ff87':'#e7d77d');a.small=glow('#ffd18b');break;
 case 'volcanic-lava':a.main=ember('#ff8b39');a.small=glow('#ffba65','#fff2b7');break;
 case 'golden-autumn':a.main=maple(dark);a.small=glow('#f7c05c');break;
 case 'lunar-surface':a.main=glint(dark?'#c0e2ff':'#f5f5ff');a.small=glow('#b2d2ef');break;
 case 'christmas-eve':a.main=flake(dark);a.small=glow('#ffd79b');break;
 case 'holy-light-temple':a.main=glint(dark?'#f5d28a':'#fff0bc');a.small=glow(dark?'#b8d9ff':'#eac27a');break;
 case 'starry-universe':a.main=glint(dark?'#b9a8ff':'#f5e0ff');a.small=glow('#c5d6ff');a.trail=trail('#a5b9ff');break;
 }return a;
}
function blit(p,img,x,y,s,alpha,rot=0,stretch=1){
 if(!img||alpha<=0)return;p.globalAlpha=Math.min(1,alpha);
 if(rot){p.save();p.translate(x,y);p.rotate(rot);p.drawImage(img,-s*stretch/2,-s/2,s*stretch,s);p.restore()}
 else p.drawImage(img,x-s*stretch/2,y-s/2,s*stretch,s);
}
function draw(p,id,now,w,h,dark){
 if(!supported.has(id)||!p||!Number.isFinite(now)||w<1||h<1)return false;
 const key=id+'/'+dark;if(key!==active){sprites=atlas(id,dark);active=key}
 const a=sprites,t=now/1000,wide=w>=700,margin=28;
 p.save();
 if(id==='fluent'){
  for(let i=0;i<4;i++){const f=i/4;blit(p,i%2?a.second:a.main,w*(.15+f*.95)+Math.sin(t*.07+i)*w*.11,h*(.17+f*.13)+Math.sin(t*.1+i)*h*.035,Math.min(h*.22,180),dark?.43:.34,-.17+Math.sin(t*.09+i)*.15,2.8)}
 }
 const count=({frutiger:12,fluent:12,'ancient-forest':26,'volcanic-lava':26,'golden-autumn':16,'lunar-surface':12,'christmas-eve':26,'starry-universe':25,'holy-light-temple':20})[id]+(wide?8:0);
 for(let i=0;i<count;i++){
  const n=i+1,u=rnd(n*3),v=rnd(n*7),z=rnd(n*11),phase=rnd(n*13)*TAU,tw=.65+.35*Math.sin(t*(.7+z)+phase);
  let x=u*w,y=v*h,sz,alpha,img=a.main,rot=0;
  if(id==='frutiger'){sz=14+z*43;y=h+margin-fract(v+t*(.009+z*.012))*(h+2*margin);x+=Math.sin(t*.48+phase)*12;alpha=.48+z*.22;if(i%5===0){img=a.small;sz*=.48;alpha*=tw}}
  else if(id==='fluent'){sz=10+z*18;x=fract(u+t*.006)*w;y+=Math.sin(t*.3+phase)*12;img=a.small;alpha=(dark?.47:.33)*tw}
  else if(id==='ancient-forest'){sz=11+z*22;x+=Math.sin(t*.31+phase)*(8+z*17);y+=Math.cos(t*.25+phase)*18;alpha=(dark?.85:.56)*tw*tw;if(i%4===0){img=a.small;sz*=.65}}
  else if(id==='volcanic-lava'){sz=13+z*25;y=h+margin-fract(v+t*(.015+z*.035))*(h+2*margin);x+=Math.sin(t*.71+phase)*9+z*16;rot=.18*Math.sin(t*.5+phase);alpha=(dark?.85:.66)*tw;if(i%5===0){img=a.small;sz*=.52;rot=0}}
  else if(id==='golden-autumn'){sz=13+z*29;y=fract(v+t*(.012+z*.018))*(h+2*margin)-margin;x+=Math.sin(t*.54+phase)*(12+z*22);rot=phase+t*(z-.5)*.6;alpha=dark?.8:.75;if(i%5===0){img=a.small;sz*=.48;alpha*=tw;rot=0}}
  else if(id==='lunar-surface'){
   // No atmospheric dust, snowfall or haze on the Moon. Only localized
   // optical glints from the sunlit surface and fictional equipment beacons.
   y=h*(.25+.72*v);sz=8+z*15;alpha=(dark?.58:.35)*Math.pow(tw,4);if(i%4===0){img=a.small;alpha*=.6}
  }
  else if(id==='christmas-eve'){sz=11+z*23;y=fract(v+t*(.009+z*.016))*(h+2*margin)-margin;x+=Math.sin(t*.43+phase)*(8+z*11);rot=phase+(z-.5)*t*.28;alpha=(dark?.85:.72)*(0.65+z*.35);if(i%6===0){img=a.small;sz*=.68;y=v*h;alpha*=tw;rot=0}}
  else if(id==='holy-light-temple'){sz=8+z*20;y=h+margin-fract(v+t*(.004+z*.007))*(h+2*margin);x+=Math.sin(t*.18+phase)*(8+z*12);alpha=(dark?.75:.55)*tw*tw;if(i%3===0){img=a.small;sz*=.75}}
  else {y=v*h;sz=9+z*22;alpha=(dark?.82:.56)*tw*tw;if(i%3===0){img=a.small;sz*=.7}}
  blit(p,img,x,y,sz,alpha,rot);
 }
 if(id==='starry-universe'){
  const cycle=t%19;if(cycle<2.6){const f=cycle/2.6;blit(p,a.trail,w*(.12+.72*f),h*(.12+.23*f),24,Math.sin(Math.PI*f)*(dark?.76:.5),.38,4)}
 }
 p.restore();return true;
}
 globalThis.LinguaThemeMotionRC12=Object.freeze({draw});
})();
