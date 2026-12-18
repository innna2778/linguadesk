/* Local, opt-in ambience. No external assets, microphone, or course storage. */
(function(){
'use strict';
const KEY='linguadesk-immersion-v1';
const themes={
 'frutiger':{name:'绿洲晨露 · 清透水晶键乐',motion:'上浮气泡与水面波纹',hues:['#e6ffff','#a6fff0','#b7edff'],filter:1450,tone:0},
 'fluent':{name:'极光浮梦 · 极慢柔光合成器',motion:'流动极光与微光薄雾',hues:['#a7fce7','#c6b5ff','#b1d9ff'],filter:420,tone:98},
 'aero':{name:'晴空海岸 · 明亮电子钢琴',motion:'海面波光与漂移云雾',hues:['#e6faff','#c1edff','#8bddff'],filter:1100,tone:0},
 'ancient-forest':{name:'森林秘境 · 木笛与拨弦',motion:'缓缓飞舞的萤火虫',hues:['#d4ff9a','#ffe9a0','#8fd99d'],filter:950,tone:0},
 'volcanic-lava':{name:'余烬之歌 · 低音氛围和声',motion:'上升的火星',hues:['#ffda91','#ff9056','#ff603a'],filter:190,tone:0},
 'golden-autumn':{name:'秋日暖阳 · 柔和钢琴',motion:'旋转落叶',hues:['#e4a038','#fbd17d','#c96c38'],filter:1050,tone:0},
 'lunar-surface':{name:'月面静默 · 稀疏太空长音',motion:'静谧月尘',hues:['#d9efff','#b9d0ee','#ffffff'],filter:220,tone:55},
 'christmas-eve':{name:'雪夜星愿 · 八音盒铃音',motion:'缓缓飘雪',hues:['#ffffff','#d7efff','#fff0c9'],filter:620,tone:0},
 'starry-universe':{name:'星海巡游 · 梦幻琶音',motion:'闪烁星光与流星',hues:['#e1e6ff','#b8baff','#9bdcff'],filter:340,tone:65.41}
};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function normalize(o){return {motion:o?.motion!==false,volume:Number.isFinite(o?.volume)?clamp(o.volume,0,1):.35}}
let settings;try{settings=normalize(JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{settings=normalize(null)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(settings))}catch{}}
const root=document.documentElement,reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
const theme=()=>root.dataset.theme||'frutiger';
let speaking=false,speechGeneration=0,activeAudio=false,focus=false,ctx=null,master=null,bed=null,timer=0,audioTheme='',audioGen=0;
const $=id=>document.getElementById(id);
function level(){if(!activeAudio||document.hidden)return 0;return settings.volume*.36*(speaking?0.035:1)}
function gainUpdate(){if(master&&ctx&&ctx.state!=='closed'){const g=master.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(level(),t,.12)}}
function beginSpeech(){const token=++speechGeneration;speaking=true;gainUpdate();return ()=>{if(token===speechGeneration){speaking=false;gainUpdate()}}}
function endSpeech(){speechGeneration++;speaking=false;gainUpdate()}
// Original, locally synthesized instrumental scores; no recordings, network,
// borrowed melodies, or external playback service. Each theme has a distinct
// tempo, harmony, motif and timbre. Pitches are MIDI notes; beats are quarter notes.
const scores={
 frutiger:{bpm:76,voice:'glass',pad:'warm',chords:[[62,66,69,73],[59,62,66,69],[55,59,62,66],[57,61,64,69]],motif:[[0,1,12,1.2],[.75,2,12,.8],[1.5,3,12,1.1],[2.75,2,12,.9]],texture:.045},
 fluent:{bpm:57,voice:'halo',pad:'halo',chords:[[52,55,59,66],[48,52,55,62],[55,59,62,69],[50,54,57,64]],motif:[[.5,3,12,2.6],[2.75,1,12,1.5]],texture:.012},
 aero:{bpm:88,voice:'keys',pad:'warm',chords:[[60,64,67,71],[65,69,72,76],[57,60,64,67],[55,59,62,69]],motif:[[0,2,12,.85],[1,1,12,.9],[1.75,0,12,.9],[2.5,3,0,.85],[3.25,2,12,.7]],texture:.065},
 'ancient-forest':{bpm:66,voice:'flute',pad:'warm',chords:[[50,53,57,60],[55,58,62,65],[53,57,60,64],[48,52,55,62]],motif:[[.25,0,24,1.4],[1.75,2,12,.95],[3,1,24,1]],texture:.025,pluck:true},
 'volcanic-lava':{bpm:51,voice:'ember',pad:'ember',chords:[[45,52,60,64],[41,48,57,60],[43,50,58,62],[40,47,55,59]],motif:[[0,1,12,2.25],[2.5,2,12,1.5]],texture:.025},
 'golden-autumn':{bpm:72,voice:'felt',pad:'warm',chords:[[53,57,60,64],[50,53,57,60],[55,58,62,65],[48,52,55,62]],motif:[[0,2,12,1.3],[1,3,12,.8],[2,1,12,1.2],[3.25,0,12,.7]],texture:.012,pluck:true},
 'lunar-surface':{bpm:45,voice:'halo',pad:'lunar',chords:[[47,54,61,66],[43,50,57,62],[45,52,59,64],[42,49,56,61]],motif:[[0,3,12,3.8],[3,1,12,2.2]],texture:.006},
 'christmas-eve':{bpm:80,voice:'bell',pad:'warm',chords:[[55,59,62,66],[52,55,59,62],[48,52,55,59],[50,54,57,62]],motif:[[0,1,24,1.1],[.75,0,24,.75],[1.5,2,24,1.05],[2.5,3,12,1.2],[3.5,1,12,.65]],texture:.018},
 'starry-universe':{bpm:60,voice:'star',pad:'halo',chords:[[49,56,64,68],[45,52,61,64],[52,59,68,71],[47,54,63,66]],motif:[[0,0,12,1.6],[.5,1,12,1.3],[1,2,12,1.6],[1.75,3,12,1.4],[2.5,2,12,1.5],[3.25,1,12,1.4]],texture:.009}
};
const instruments={
 warm:{attack:.85,release:1.2,parts:[[1,'sine',1],[2,'sine',.16],[1.003,'triangle',.12]]},
 halo:{attack:1.05,release:1.9,parts:[[1,'sine',1],[1.006,'sine',.35],[2,'sine',.13]]},
 lunar:{attack:1.2,release:2.4,parts:[[1,'sine',1],[1.5,'sine',.16],[2.004,'sine',.12]]},
 glass:{attack:.018,release:.85,parts:[[1,'sine',1],[2,'sine',.24],[3.01,'sine',.09]]},
 keys:{attack:.025,release:.6,parts:[[1,'triangle',.8],[2,'sine',.23],[3,'sine',.07]]},
 flute:{attack:.20,release:.66,parts:[[1,'sine',1],[2,'sine',.15],[3,'sine',.07]]},
 ember:{attack:.45,release:1.4,parts:[[1,'sine',1],[2,'triangle',.21],[3,'sine',.08]]},
 felt:{attack:.025,release:.9,parts:[[1,'sine',1],[2,'sine',.29],[3,'sine',.12],[4.02,'sine',.035]]},
 bell:{attack:.012,release:1.5,parts:[[1,'sine',1],[2,'sine',.20],[2.76,'sine',.07],[4.1,'sine',.035]]},
 star:{attack:.09,release:1.55,parts:[[1,'sine',1],[2,'sine',.20],[3.005,'sine',.065]]}
};
const midi=n=>440*Math.pow(2,(n-69)/12);
function disposeMusic(session){
 if(!session||session.disposed)return;session.disposed=true;
 for(const n of session.oscs){try{n.stop()}catch{}try{n.disconnect()}catch{}}
 for(const n of session.nodes){try{n.disconnect()}catch{}}
 session.oscs.clear();session.nodes.clear();
}
function stopBed(fade=false){
 clearInterval(timer);timer=0;const old=bed;bed=null;audioTheme='';
 if(!old)return;
 if(fade&&ctx?.state==='running'&&!document.hidden){
  const t=ctx.currentTime;old.gain.gain.cancelScheduledValues(t);old.gain.gain.setTargetAtTime(0,t,.065);
  setTimeout(()=>disposeMusic(old),330);
 }else disposeMusic(old);
}
function note(session,pitch,start,duration,amp,voice,pan=0){
 const instrument=instruments[voice],len=Math.max(.10,duration),attack=Math.min(instrument.attack,len*.5),release=instrument.release,end=start+len+release;
 const env=ctx.createGain();env.gain.setValueAtTime(.0001,start);env.gain.exponentialRampToValueAtTime(amp,start+attack);env.gain.exponentialRampToValueAtTime(amp*.43,start+len);env.gain.exponentialRampToValueAtTime(.0001,end);
 const output=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain();if(output.pan)output.pan.value=pan;
 env.connect(output);output.connect(session.gain);session.nodes.add(env);session.nodes.add(output);
 let remaining=instrument.parts.length;
 for(const [ratio,type,weight] of instrument.parts){
  const osc=ctx.createOscillator(),mix=ctx.createGain();osc.type=type;osc.frequency.value=midi(pitch)*ratio;mix.gain.value=weight;osc.connect(mix);mix.connect(env);
  session.oscs.add(osc);session.nodes.add(mix);osc.onended=()=>{try{osc.disconnect();mix.disconnect()}catch{}session.oscs.delete(osc);session.nodes.delete(mix);if(--remaining===0){try{env.disconnect();output.disconnect()}catch{}session.nodes.delete(env);session.nodes.delete(output)}};
  osc.start(start);osc.stop(end+.015);
 }
}
function startBed(){
 stopBed(true);const id=theme(),spec=themes[id],score=scores[id];if(!ctx||!master||!spec||!score||!activeAudio||document.hidden||ctx.state!=='running')return;
 audioTheme=id;const t=ctx.currentTime,gain=ctx.createGain();gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(1,t+.7);gain.connect(master);
 const session={gain,oscs:new Set(),nodes:new Set([gain]),disposed:false};bed=session;
 // Very quiet texture under the distinct musical score, not the same noise bed
 // presented as music. Generate locally without fetching any assets.
 if(score.texture>0){
  const size=ctx.sampleRate*4,buf=ctx.createBuffer(1,size,ctx.sampleRate),data=buf.getChannelData(0);let brown=0;
  for(let i=0;i<size;i++){const white=Math.random()*2-1;brown=(brown+.025*white)/1.025;data[i]=(brown*3+white*.05)*Math.min(1,i/1000,(size-1-i)/1000)}
  const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),ng=ctx.createGain();noise.buffer=buf;noise.loop=true;filter.type='lowpass';filter.frequency.value=spec.filter;ng.gain.value=score.texture;
  noise.connect(filter);filter.connect(ng);ng.connect(gain);noise.start();session.oscs.add(noise);session.nodes.add(filter);session.nodes.add(ng);
 }
 const beat=60/score.bpm,barLength=beat*4;let bar=0,next=t+.04;
 function schedule(){
  if(bed!==session||session.disposed||ctx.state!=='running'||document.hidden||!activeAudio)return;
  // Avoid a burst of late notes if the browser throttles a timer.
  if(next<ctx.currentTime-.25){next=ctx.currentTime+.04}
  while(next<ctx.currentTime+.50){
   const chord=score.chords[bar%score.chords.length],variation=Math.floor(bar/score.chords.length)%2;
   chord.forEach((pitch,i)=>note(session,pitch,next+i*beat*.035,barLength*.91,i===0?.043:.031,score.pad,(i-1.5)*.22));
   if(score.pluck)for(let i=0;i<4;i++)note(session,chord[i%3],next+beat*(i+.12),beat*.72,.035,'felt',-.28);
   for(const [offset,index,oct,duration] of score.motif){
    const degree=variation&&offset>=2?(index+1)%chord.length:index;
    note(session,chord[degree]+oct,next+offset*beat,duration*beat,.071,score.voice,(index-1.5)*.18);
   }
   next+=barLength;bar++;
  }
 }
 schedule();timer=setInterval(schedule,125);gainUpdate();
}
async function toggleAudio(want){
 const gen=++audioGen;
 if(!want){activeAudio=false;gainUpdate();stopBed();updateControls();return}
 if(!themes[theme()]){status('请选择支持主题音乐的主题');return}
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio){updateControls();status('此浏览器不支持主题音乐');return}
 try{if(!ctx||ctx.state==='closed'){ctx=new Audio();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)}
 await ctx.resume();if(gen!==audioGen||!themes[theme()]){updateControls();return;}if(ctx.state!=='running')throw Error('audio blocked');activeAudio=true;startBed();updateControls();status('主题音乐已开启');
 }catch{if(gen!==audioGen)return;activeAudio=false;stopBed();updateControls();status('主题音乐无法播放，请再次点击或检查浏览器音频权限')}
}
function status(t){const node=$('immersion-status');if(node)node.textContent=t}
// System fullscreen is independent of the in-app focus mode.
// The installed PWA also requests display: fullscreen through its manifest.
const fullscreenDisplay=window.matchMedia('(display-mode: fullscreen)');
let fullscreenPending=false,fullscreenOwned=false,fullscreenLeaving=false,fullscreenSuppressed=false,fullscreenAutoAttempted=false;
const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
const manifestFullscreen=()=>fullscreenDisplay.matches&&!fullscreenElement();
function fullscreenAvailable(){
 const request=root.requestFullscreen||root.webkitRequestFullscreen;
 return !!request&&(root.requestFullscreen?document.fullscreenEnabled!==false:document.webkitFullscreenEnabled!==false);
}
function updateFullscreenControl(){
 const b=$('system-fullscreen');if(!b)return;
 if(manifestFullscreen()){b.disabled=true;b.textContent='应用已全屏';return}
 if(fullscreenElement()){b.disabled=!fullscreenOwned;b.textContent=fullscreenOwned?'退出系统全屏':'系统已全屏';return}
 b.disabled=fullscreenPending||!fullscreenAvailable();
 b.textContent=fullscreenPending?'正在进入全屏…':fullscreenAvailable()?'进入系统全屏':'设备不支持网页全屏';
}
function fullscreenFailed(){
 fullscreenPending=false;updateFullscreenControl();
 status('当前浏览器未允许系统全屏，学习功能仍可使用。');
}
function enterSystemFullscreen(){
 if(fullscreenElement()||manifestFullscreen()||fullscreenPending)return;
 if(!fullscreenAvailable()){fullscreenFailed();return}
 const request=root.requestFullscreen||root.webkitRequestFullscreen;
 fullscreenPending=true;updateFullscreenControl();
 try{
  const result=root.requestFullscreen?request.call(root,{navigationUI:'hide'}):request.call(root);
  if(result&&typeof result.then==='function')result.then(()=>{
   if(fullscreenPending){fullscreenPending=false;fullscreenOwned=fullscreenElement()===root}
   updateFullscreenControl();
  },fullscreenFailed);
 }catch{fullscreenFailed()}
}
function exitSystemFullscreen(){
 if(!fullscreenOwned||fullscreenLeaving||fullscreenElement()!==root)return;
 const exit=document.exitFullscreen||document.webkitExitFullscreen;if(!exit)return;
 fullscreenLeaving=true;fullscreenSuppressed=true;
 try{
  const result=exit.call(document);if(result&&typeof result.catch==='function')result.catch(()=>{fullscreenLeaving=false;updateFullscreenControl()});
 }catch{fullscreenLeaving=false;updateFullscreenControl()}
}
function systemFullscreenChanged(){
 const element=fullscreenElement();
 if(fullscreenPending&&element===root){fullscreenPending=false;fullscreenOwned=true}
 else if(fullscreenOwned&&element!==root){
  // A user who leaves fullscreen with Back/Escape is not immediately forced back.
  fullscreenOwned=false;fullscreenLeaving=false;fullscreenSuppressed=true;
 }
 updateFullscreenControl();
}
// Request once on a safe trusted interaction. Do not consume activation intended
// for Drive/OAuth popups, file pickers, audio, links, dialogs or form controls.
function autoFullscreen(e){
 if(!e.isTrusted||fullscreenAutoAttempted||fullscreenSuppressed||fullscreenPending||fullscreenElement()||manifestFullscreen()||!fullscreenAvailable())return;
 if(document.querySelector('dialog[open]'))return;
 const target=e.target;if(!target||typeof target.closest!=='function')return;
 const interactive=target.closest('button,a,input,select,textarea,label,summary,[contenteditable],[role="button"]');
 const safe='#nav button[data-page],.bottomnav button[data-page],#sidebar-toggle,#immersion-focus,#immersion-exit,[data-open],[data-recent-expand],[data-filter],[data-more],[data-data-tab],.ldr-mode,.ldr-turn,.ldr-tab,.ldr-marker';
 if(interactive&&!interactive.matches(safe))return;
 fullscreenAutoAttempted=true;enterSystemFullscreen();
}
function explicitFullscreen(){
 if(fullscreenOwned&&fullscreenElement()===root){exitSystemFullscreen();return}
 if(fullscreenElement()||manifestFullscreen())return;
 const dialog=$('theme-dialog');if(dialog?.open)dialog.close();
 fullscreenSuppressed=false;fullscreenAutoAttempted=true;enterSystemFullscreen();
}
function setFocus(on){focus=!!on;root.dataset.immersionFocus=focus?'on':'off';const b=$('immersion-focus');if(b){b.setAttribute('aria-pressed',String(focus));b.title=focus?'退出沉浸模式 (Esc)':'进入沉浸模式';b.setAttribute('aria-label',b.title);b.querySelector('span').textContent=focus?'退出沉浸':'沉浸';}const exit=$('immersion-exit');if(exit)exit.hidden=!focus;const scrim=$('sidebar-scrim');if(focus&&scrim&&!scrim.hidden){scrim.click()}updateControls()}
function updateControls(){const spec=themes[theme()],m=$('immersion-motion'),a=$('immersion-audio'),v=$('immersion-volume'),desc=$('immersion-description'),q=$('immersion-quick-audio');if(m){m.checked=settings.motion&&!reduce.matches;m.disabled=!spec||reduce.matches}if(a){a.checked=activeAudio;a.disabled=!spec}if(v){v.value=String(Math.round(settings.volume*100));v.disabled=!spec}const f=$('immersion-focus-setting');if(f)f.checked=focus;if(desc)desc.textContent=spec?((root.dataset.mode==='dark'&&theme()==='aero')?'原有海面波光 · 星砂微闪':(root.dataset.mode==='dark'&&theme()==='frutiger')?'漂浮气泡 · 翡翠流萤':spec.motion)+' · '+spec.name+(reduce.matches?' · 系统已减少动态效果':''):'九套主题均支持环境动效与独立主题音乐。';if(q){q.disabled=!spec;q.setAttribute('aria-pressed',String(activeAudio));q.setAttribute('aria-label',activeAudio?'关闭主题音乐':'开启主题音乐');q.title=activeAudio?'关闭主题音乐':'开启主题音乐';q.textContent=activeAudio?'♫':'♪'}}
let canvas,paint,w=0,h=0,particles=[],frame=0,last=0,nextMeteor=0,meteor=null,visualTheme='';
function resize(){if(!canvas||!paint)return;w=window.innerWidth;h=window.innerHeight;const d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.max(1,Math.round(w*d));canvas.height=Math.max(1,Math.round(h*d));paint.setTransform(d,0,0,d,0,0);particles=[]}
function edgeX(){return Math.random()<.7?Math.random()*Math.min(w*.23,250):w*(.88+Math.random()*.12)}
function seed(id){const count=Math.min(w<700?26:48,Math.round(w/24)+12);particles=Array.from({length:count},()=>({x:edgeX(),y:Math.random()*h,r:.7+Math.random()*2.4,v:7+Math.random()*16,phase:Math.random()*Math.PI*2,spin:Math.random()*2-1}));visualTheme=id;meteor=null;nextMeteor=performance.now()+5000+Math.random()*5000}
function draw(now){
 frame=0;const id=theme(),spec=themes[id];if(!paint||!spec||!settings.motion||reduce.matches||document.hidden)return;
 // Cap drawing to about 30fps; idle while the tab is hidden.
 if(last&&now-last<31){frame=requestAnimationFrame(draw);return;}
 if(visualTheme!==id||!particles.length)seed(id);const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;paint.clearRect(0,0,w,h);const dark=root.dataset.mode==='dark';
 particles.forEach((p,i)=>{
  const flicker=.55+.45*Math.sin(now*.0018+p.phase);paint.save();paint.fillStyle=spec.hues[i%3];paint.strokeStyle=spec.hues[i%3];
  if(id==='frutiger'){
   const r=p.r*2.5+2;p.y-=dt*p.v*.7;p.x+=Math.sin(now*.0008+p.phase)*dt*8;
   paint.globalAlpha=(dark?.56:.70)*flicker;paint.lineWidth=1;paint.beginPath();paint.arc(p.x,p.y,r,0,Math.PI*2);paint.stroke();
   paint.fillStyle='#ffffff';paint.globalAlpha*=.8;paint.beginPath();paint.ellipse(p.x-r*.28,p.y-r*.37,r*.30,r*.11,-.5,0,Math.PI*2);paint.fill();
  }else if(id==='fluent'){
   p.x+=dt*(3+p.v*.23);p.y+=Math.sin(now*.0004+p.phase)*dt*4;paint.globalAlpha=(dark?.55:.32)*flicker;paint.shadowBlur=7;paint.shadowColor=spec.hues[i%3];paint.beginPath();paint.arc(p.x,p.y,p.r*.8,0,Math.PI*2);paint.fill();
  }else if(id==='aero'){
   p.x+=dt*(6+p.v*.30);paint.globalAlpha=(dark?.40:.60)*flicker;paint.lineWidth=1;paint.beginPath();paint.moveTo(p.x,p.y);paint.quadraticCurveTo(p.x+4,p.y-1,p.x+8+p.r*2,p.y);paint.stroke();
  }else if(id==='ancient-forest'||id==='starry-universe'){
   if(id==='ancient-forest'){p.x+=Math.cos(now*.0006+p.phase)*dt*9;p.y+=Math.sin(now*.0005+p.phase)*dt*7}
   paint.globalAlpha=(dark?.72:.45)*flicker;paint.shadowColor=spec.hues[i%3];paint.shadowBlur=dark?9:3;paint.beginPath();paint.arc(p.x,p.y,p.r*.72,0,Math.PI*2);paint.fill();
   if(id==='starry-universe'&&i%7===0){paint.lineWidth=.7;paint.beginPath();paint.moveTo(p.x-4,p.y);paint.lineTo(p.x+4,p.y);paint.moveTo(p.x,p.y-4);paint.lineTo(p.x,p.y+4);paint.stroke()}
  }else{
   const up=id==='volcanic-lava';p.y+=(up?-1:1)*dt*p.v*(id==='golden-autumn'?1.3:1);p.x+=Math.sin(now*.0008+p.phase)*dt*8;
   paint.globalAlpha=dark?.60:.49;
   if(id==='golden-autumn'){paint.translate(p.x,p.y);paint.rotate(p.phase+now*.001*p.spin);paint.beginPath();paint.moveTo(0,-p.r*2);paint.quadraticCurveTo(p.r*2.5,0,0,p.r*2);paint.quadraticCurveTo(-p.r*2.5,0,0,-p.r*2);paint.fill()}
   else {if(up){paint.shadowBlur=7;paint.shadowColor=spec.hues[i%3]}paint.beginPath();paint.arc(p.x,p.y,id==='lunar-surface'?p.r*.55:p.r*.8,0,Math.PI*2);paint.fill()}
  }
  paint.restore();if(p.y<-20||p.y>h+20||p.x<-20||p.x>w+20){p.x=id==='aero'||id==='fluent'?-10:edgeX();p.y=id==='aero'?h*(.55+Math.random()*.4):id==='fluent'?Math.random()*h:id==='volcanic-lava'||id==='frutiger'?h+10:-10}
 });
 if(id==='frutiger'||id==='aero'){
  // The seven wide closed ripples look artificial at night. Keep all other original particles.
  if(!dark)for(let i=0;i<7;i++){const phase=now*.00065+i*1.2,x=w*(.78+.19*Math.sin(i*2.8)),y=h*(.62+i*.045);paint.save();paint.globalAlpha=(dark?.17:.23)*(.5+.5*Math.sin(phase));paint.strokeStyle='#e0ffff';paint.lineWidth=1.2;paint.beginPath();paint.ellipse(x,y,12+i*5+4*Math.sin(phase),2+i*.4,0,0,Math.PI*2);paint.stroke();paint.restore()}
  if(id==='aero'){paint.save();paint.globalAlpha=dark?.065:.12;const x=w*(.75+.09*Math.sin(now*.00007)),y=h*.22;const g=paint.createRadialGradient(x,y,0,x,y,Math.max(1,w*.23));g.addColorStop(0,'#effaff');g.addColorStop(1,'#effaff00');paint.fillStyle=g;paint.fillRect(0,0,w,h*.48);paint.restore()}
  // Accent the original scene rather than replacing the particle system.
  if(dark)globalThis.LinguaNightEffects?.draw(paint,id,now,w,h);
 }
 if(id==='fluent'){
  for(let i=0;i<3;i++){paint.save();paint.globalAlpha=dark?.12:.075;paint.strokeStyle=spec.hues[i];paint.lineWidth=8+i*7;paint.beginPath();const shift=Math.sin(now*.00021+i)*h*.045;paint.moveTo(w*.68,-20);paint.bezierCurveTo(w*.94,h*.17+shift,w*.69,h*.34+shift,w+30,h*.51+i*15);paint.stroke();paint.restore()}
 }
 if(id==='starry-universe'){
  if(now>nextMeteor){meteor={x:w*(.6+Math.random()*.38),y:Math.random()*h*.22,birth:now};nextMeteor=now+9000+Math.random()*9000}
  if(meteor){const age=(now-meteor.birth)/1000;if(age>1.2)meteor=null;else{const x=meteor.x-age*210,y=meteor.y+age*130;paint.save();paint.globalAlpha=Math.sin(Math.PI*age/1.2)*.7;const grad=paint.createLinearGradient(x,y,x+64,y-40);grad.addColorStop(0,'#e8f4ff');grad.addColorStop(1,'#d1c8ff00');paint.strokeStyle=grad;paint.lineWidth=1.6;paint.beginPath();paint.moveTo(x,y);paint.lineTo(x+64,y-40);paint.stroke();paint.restore()}}
 }
 frame=requestAnimationFrame(draw)
}
function motionUpdate(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;if(paint)paint.clearRect(0,0,w,h);const on=!!paint&&!!themes[theme()]&&settings.motion&&!reduce.matches&&!document.hidden;if(canvas)canvas.hidden=!on;if(on&&paint)frame=requestAnimationFrame(draw)}
function themeChanged(){if(visualTheme!==theme())visualTheme='';motionUpdate();if(activeAudio){if(themes[theme()]){if(audioTheme!==theme())startBed()}else {audioGen++;activeAudio=false;gainUpdate();stopBed()}}updateControls()}
function bind(){
 canvas=$('immersion-canvas');paint=canvas?.getContext('2d');resize();
 $('immersion-focus')?.addEventListener('click',()=>setFocus(!focus));
 $('immersion-exit')?.addEventListener('click',()=>setFocus(false));
 $('immersion-focus-setting')?.addEventListener('change',e=>{const on=e.target.checked;if(on){const dialog=$('theme-dialog');if(dialog?.open)dialog.close()}setFocus(on);if(on&&e.isTrusted&&!fullscreenSuppressed&&!fullscreenAutoAttempted&&!fullscreenElement()&&!manifestFullscreen()&&fullscreenAvailable()){fullscreenAutoAttempted=true;enterSystemFullscreen()}});
 $('immersion-quick-audio')?.addEventListener('click',()=>toggleAudio(!activeAudio));
 $('immersion-audio')?.addEventListener('change',e=>toggleAudio(e.target.checked));
 $('immersion-motion')?.addEventListener('change',e=>{settings.motion=e.target.checked;save();motionUpdate();updateControls()});
 $('immersion-volume')?.addEventListener('input',e=>{settings.volume=clamp(Number(e.target.value)/100,0,1);save();gainUpdate()});
 window.addEventListener('resize',resize,{passive:true});reduce.addEventListener?.('change',()=>{motionUpdate();updateControls()});
 new MutationObserver(themeChanged).observe(root,{attributes:true,attributeFilter:['data-theme','data-mode']});
 document.addEventListener('visibilitychange',()=>{motionUpdate();if(document.hidden){gainUpdate();stopBed();if(ctx?.state==='running')ctx.suspend().catch(()=>{})}else if(activeAudio&&ctx){ctx.resume().then(()=>{if(activeAudio&&!document.hidden)startBed()}).catch(()=>{activeAudio=false;updateControls()})}});
 $('system-fullscreen')?.addEventListener('click',explicitFullscreen);
 document.addEventListener('click',autoFullscreen,{passive:true});
 fullscreenDisplay.addEventListener?.('change',updateFullscreenControl);
 document.addEventListener('fullscreenchange',systemFullscreenChanged);
 document.addEventListener('webkitfullscreenchange',systemFullscreenChanged);
 document.addEventListener('fullscreenerror',fullscreenFailed);
 document.addEventListener('webkitfullscreenerror',fullscreenFailed);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focus&&!document.querySelector('dialog[open]')){setFocus(false);$('immersion-focus')?.focus()}});
 window.addEventListener('pagehide',()=>{audioGen++;activeAudio=false;gainUpdate();stopBed();updateControls();if(ctx?.state==='running')ctx.suspend().catch(()=>{});if(frame)cancelAnimationFrame(frame);frame=0});
 window.addEventListener('pageshow',motionUpdate);
 setFocus(false);updateControls();updateFullscreenControl();motionUpdate();
}
window.LinguaImmersion={beginSpeech,endSpeech,isSpeaking:()=>speaking,get:()=>({...settings,activeAudio,focus}),setFocus};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();
