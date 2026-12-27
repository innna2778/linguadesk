/* Android-only appearance preferences; no lesson store, widget or cloud coupling. */
const KEY='linguadesk-android-glass-v1';
const themes=['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple'];
const names=['绿洲晨露','极光浮梦','晴空海岸','森林秘境','余烬之歌','秋日暖阳','月面静默','雪夜星愿','星海巡游','圣光神殿'];
const root=document.documentElement;
const $=id=>document.getElementById(id);
const validColor=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
const int=(v,max,fallback)=>typeof v==='number'&&Number.isFinite(v)?Math.round(Math.max(0,Math.min(max,v))):fallback;
let profiles={};
try{
  const raw=JSON.parse(localStorage.getItem(KEY)||'{}');
  for(const theme of themes)for(const mode of ['light','dark']){
    const k=theme+'/'+mode, p=raw?.[k];
    if(p&&validColor(p.color))profiles[k]={enabled:p.enabled===true,color:p.color.toLowerCase(),transparency:int(p.transparency,100,35),blur:int(p.blur,30,10)};
  }
}catch{}
function currentKey(){return (themes.includes(root.dataset.theme)?root.dataset.theme:'frutiger')+'/'+(root.dataset.mode==='dark'?'dark':'light')}
function defaults(){
  const dark=root.dataset.mode==='dark';
  const surface=getComputedStyle(root).getPropertyValue('--gr-surface').trim();
  return {enabled:false,color:validColor(surface)?surface:dark?'#0b1e32':'#e0fbff',transparency:dark?32:35,blur:matchMedia('(max-width:700px)').matches?10:17};
}
let key='', def, profile, frame=0;
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const luminance=components=>components.map(n=>{const s=n/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4}).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
function paint(){
  frame=0;
  const p=profile, alpha=(100-p.transparency)/100, channels=rgb(p.color);
  const mix=channels.map((n,i)=>n*alpha+rgb(def.color)[i]*(1-alpha));
  // Preserve themed typography except when a strongly contradictory tint
  // needs dark/light copy. At very high transparency the wallpaper can vary.
  const light=luminance(mix)>.179;
  const mismatch=light===(root.dataset.mode==='dark');
  root.style.setProperty('--ld-user-rgb',channels.join(' '));
  root.style.setProperty('--ld-user-alpha',String(alpha));
  root.style.setProperty('--ld-user-opacity',String(100-p.transparency)+'%');
  root.style.setProperty('--ld-user-blur',p.blur+'px');
  root.style.setProperty('--ld-user-ink',mismatch?(light?'#152333':'#f2f7ff'):'var(--gr-ink)');
  root.style.setProperty('--ld-user-muted',mismatch?(light?'#344456':'#d5e0ef'):'var(--muted)');
  root.style.setProperty('--ld-user-rail-ink',alpha>=.5&&light?'#152333':'#f5fcff');
  root.style.setProperty('--ld-user-rail-shadow',alpha>=.5&&light?'0 1px 2px #fff8':'0 1px 3px #000b');
  if(p.enabled)root.dataset.ldGlass='custom';else delete root.dataset.ldGlass;
  $('ld-glass-color-value').textContent=p.color.toUpperCase();
  $('ld-glass-transparency-value').textContent=p.transparency+'%';
  $('ld-glass-blur-value').textContent=p.blur+' px';
  $('ld-glass-diagnostic').hidden=root.dataset.ldPerfBlur!=='off';
}
function sync(){
  if(frame){cancelAnimationFrame(frame);frame=0;}
  key=currentKey();
  def=defaults();
  profile={...(profiles[key]||def)};
  $('ld-glass-enable').checked=profile.enabled;
  $('ld-glass-color').value=profile.color;
  $('ld-glass-transparency').value=profile.transparency;
  $('ld-glass-blur').value=profile.blur;
  const [theme,mode]=key.split('/');
  $('ld-glass-scope').textContent=names[themes.indexOf(theme)]+' · '+(mode==='dark'?'夜间':'日间')+'（独立保存）';
  paint();
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(profiles))}catch{}}
function update(){
  // Input automatically activates customization. Toggling off retains the
  // last custom values for this resolved day/night profile.
  if(key!==currentKey())sync();
  profile={enabled:$('ld-glass-enable').checked,color:$('ld-glass-color').value.toLowerCase(),transparency:Number($('ld-glass-transparency').value),blur:Number($('ld-glass-blur').value)};
  profiles[key]={...profile};
  save();
  if(!frame)frame=requestAnimationFrame(paint);
}
function bind(){
  sync();
  $('ld-glass-enable').addEventListener('change',update);
  for(const id of ['ld-glass-color','ld-glass-transparency','ld-glass-blur']){
    const control=$(id);
    const edit=()=>{$('ld-glass-enable').checked=true;update()};
    control.addEventListener('input',edit);
    control.addEventListener('change',edit);
  }
  $('ld-glass-reset').addEventListener('click',()=>{delete profiles[currentKey()];save();sync()});
  new MutationObserver(records=>{
    if(records.some(r=>r.attributeName==='data-theme'||r.attributeName==='data-mode'))sync();
    else $('ld-glass-diagnostic').hidden=root.dataset.ldPerfBlur!=='off';
  }).observe(root,{attributes:true,attributeFilter:['data-theme','data-mode','data-ld-perf-blur']});
  matchMedia('(max-width:700px)').addEventListener('change',()=>{if(!profiles[currentKey()])sync()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();

