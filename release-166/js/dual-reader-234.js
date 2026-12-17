// Independent reading presentation; never writes lesson or quiz records.
const MODE='ld-reader-mode-v1', POS='ld-reader-position-v1';
const themes={
 frutiger:['🫧','🌿','💧'],fluent:['✨','🌙','🌌'],aero:['🐚','🌊','☀️'],
 'ancient-forest':['🍃','🦌','🍄'],'volcanic-lava':['🔥','🪨','🌋'],
 'golden-autumn':['🍁','🍂','🏮'],'lunar-surface':['🌕','🌘','🚀'],
 'christmas-eve':['🎁','🦌','🎄'],'starry-universe':['🪐','🌙','☄️']
};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
function button(cls,txt,fn){const b=el('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b}
// The settings header may wrap on narrow screens, so measure its real height.
function observeTopbar(){
 const bar=document.querySelector('.shell > main > .topbar');
 if(!bar)return;
 const root=document.documentElement;
 const update=()=>root.style.setProperty('--ld-topbar-height',bar.offsetHeight+'px');
 update();
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(update).observe(bar);
 window.addEventListener('resize',update,{passive:true});
 new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['data-immersion-focus']});
}
if(typeof document!=='undefined'){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',observeTopbar,{once:true});
 else observeTopbar();
}
let cleanup=null;
export function disposeReader(){if(cleanup){cleanup();cleanup=null}}
export function mountReader(view,id){
 disposeReader();if(!view||!id)return;
 const children=[...view.children], first=children.findIndex(n=>n.matches('h2.chapter'));
 if(first<0)return;
 const chapters=[];let chapter;
 for(const n of children.slice(first)){
  if(n.matches('h2.chapter')){chapter={heading:n,title:n.textContent.replace(/\s*v\d[\d.]*\s*$/,'').replace(/^\d+\s*·\s*/,''),nodes:[]};chapters.push(chapter)}
  else chapter?.nodes.push(n);
 }
 const pages=[], host=el('div','ldr-pages'), toolbar=el('div','ldr-toolbar');
 const splitSelectors='.vocabgrid,.ld-grammar,.math-steps';
 const budget=()=>760; // stable page keys across orientation and device size
 // Split only known, non-interactive collection wrappers; move original elements,
 // never clone controls or regenerate lesson HTML.
 function units(ch){
  const out=[];
  for(const node of ch.nodes){
   if(node.matches(splitSelectors)&&node.children.length>1){
    for(const child of [...node.children])out.push({node:child,container:node,weight:Math.max(150,child.textContent.length+90)});
   }else out.push({node,container:null,weight:node.matches('details')?180:Math.max(120,node.textContent.length+80)});
  }
  return out;
 }
 for(const [ci,ch] of chapters.entries()){
  let page=null,total=0,lastContainer=null,wrapper=null,part=0;
  const start=()=>{part++;page=el('section','ldr-page');page.dataset.key=ci+':'+(part-1);page.dataset.title=ch.title+(part>1?' · '+part:'');pages.push(page);host.append(page);total=0;lastContainer=null;wrapper=null;if(part===1)page.append(ch.heading);else {const title=el('h2','chapter ldr-continuation',ch.title+' · 续 '+part);page.append(title)}};
  start();
  for(const u of units(ch)){
   if(total>0&&total+u.weight>budget())start();
   if(u.container){if(lastContainer!==u.container||!wrapper){wrapper=u.container.cloneNode(false);wrapper.removeAttribute('id');page.append(wrapper);lastContainer=u.container}wrapper.append(u.node)}
   else{page.append(u.node);lastContainer=null;wrapper=null}
   total+=u.weight;
  }
  for(const n of ch.nodes)if(n.matches(splitSelectors)&&!n.children.length)n.remove();
 }
 view.append(toolbar,host);view.classList.add('ldr-active');
 const rail=el('aside','ldr-rail'),track=el('div','ldr-track'),fill=el('div','ldr-fill'),thumb=el('div','ldr-thumb'),markers=el('div','ldr-markers'),percent=el('output','ldr-percent'),label=el('div','ldr-label');
 const range=el('input','ldr-range');range.type='range';range.min='0';range.max='1000';range.step='1';range.setAttribute('aria-label','拖动跳转课程阅读位置');
 track.append(fill,markers,thumb,range);rail.append(percent,track,label);view.append(rail);
 const footer=el('nav','ldr-footer');footer.setAttribute('aria-label','课程分页导航');
 const actions=el('div','ldr-actions'), tabs=el('div','ldr-tabs'), count=el('output','ldr-count');
 const prev=button('ldr-turn','',()=>go(index-1)),next=button('ldr-turn','',()=>go(index+1));
 actions.append(prev,count,next);footer.append(actions,tabs);view.append(footer);
 const vertical=button('ldr-mode','▤ 竖向阅读',()=>setMode('vertical')), horizontal=button('ldr-mode','▥ 横向翻页',()=>setMode('paged'));
 const modeGroup=el('div','ldr-modes');modeGroup.setAttribute('role','group');modeGroup.setAttribute('aria-label','页面设置');modeGroup.append(vertical,horizontal);
 const status=el('span','ldr-status');toolbar.append(modeGroup,status);
 const saved=read(POS,{}), initial=saved[id]||{};
 let mode=read(MODE,'vertical')==='paged'?'paged':'vertical', index=clamp(Number(initial.index)||0,0,pages.length-1), fraction=clamp(Number(initial.fraction)||0,0,1), progress=0, ready=false, frame=0, timer=0, dragging=false;
 const tabButtons=pages.map((p,i)=>{const b=button('ldr-tab','',()=>go(i));const ico=el('span','ldr-tab-icon'), t=el('strong','',String(i+1)), title=el('small','',p.dataset.title);b.append(ico,t,title);b.title=p.dataset.title;b.setAttribute('aria-label','第 '+(i+1)+' 页 '+p.dataset.title);tabs.append(b);return b});
 const markerButtons=chapters.map((ch,ci)=>{const pageIndex=pages.findIndex(p=>p.dataset.key===ci+':0');const b=button('ldr-marker',ch.title,()=>go(pageIndex));b.title=ch.title;b.setAttribute('aria-label','跳转至 '+ch.title);markers.append(b);return {b,pageIndex}});
 function paintTheme(){const [main,left,right]=themes[document.documentElement.dataset.theme]||themes.frutiger;thumb.textContent=main;prev.textContent=left+' 上一页';next.textContent='下一页 '+right;for(const [i,b] of tabButtons.entries())b.firstElementChild.textContent=[main,left,right][i%3]}
 const themeObserver=new MutationObserver(paintTheme);themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});paintTheme();
 function topOf(p){return p.getBoundingClientRect().top+window.scrollY}
 function readOffset(){return (document.querySelector('.shell > main > .topbar')?.offsetHeight||0)+toolbar.offsetHeight+24}
 function bounds(){const start=Math.max(0,topOf(host)-readOffset()), end=Math.max(start,topOf(host)+host.getBoundingClientRect().height-window.innerHeight+24);return {start,end}}
 function capture(){
  if(mode==='paged'){const p=pages[index];fraction=clamp((window.scrollY-topOf(p)+readOffset())/Math.max(1,p.offsetHeight),0,1);return}
  const {start,end}=bounds();progress=end>start?clamp((window.scrollY-start)/(end-start),0,1):0;
  const y=window.scrollY+readOffset();
  index=0;for(let i=0;i<pages.length;i++){if(topOf(pages[i])<=y)index=i;else break}
  if(end>start&&progress>=.999)index=pages.length-1;
  fraction=clamp((y-topOf(pages[index]))/Math.max(1,pages[index].offsetHeight),0,1);
 }
 function persist(){
  const all=read(POS,{});delete all[id];all[id]={index,fraction,key:pages[index].dataset.key};
  const keys=Object.keys(all);if(keys.length>250)for(const k of keys.slice(0,keys.length-250))delete all[k];write(POS,all);
 }
 function paint(){
  const pct=mode==='paged'?Math.round(100*(index+1)/pages.length):Math.round(progress*100);
  status.textContent=mode==='paged'?'第 '+(index+1)+' / '+pages.length+' 页':'阅读位置 '+pct+'%';
  percent.textContent=pct+'%';label.textContent=pages[index].dataset.title;
  range.value=String(Math.round(progress*1000));range.setAttribute('aria-valuetext',pct+'% · '+pages[index].dataset.title);
  track.style.setProperty('--ldr-progress',(progress*100)+'%');
  if(mode==='vertical'){const {start,end}=bounds();for(const {b,pageIndex} of markerButtons)b.style.top=(end>start?clamp((topOf(pages[pageIndex])-readOffset()-start)/(end-start),0,1)*100:0)+'%'}
  count.textContent='第 '+(index+1)+' / '+pages.length+' 页';
  prev.disabled=index===0;next.disabled=index===pages.length-1;
  tabButtons.forEach((b,i)=>{b.setAttribute('aria-current',i===index?'page':'false');b.classList.toggle('is-current',i===index)});
 }
 function saveSoon(){clearTimeout(timer);timer=setTimeout(persist,180)}
 const footerObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(!footer.hidden)document.documentElement.style.setProperty('--ld-reader-footer-height',footer.offsetHeight+'px')}):null;
 footerObserver?.observe(footer);
 function onScroll(){if(!ready||dragging)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{capture();paint();saveSoon()})}
 function restore(){const p=pages[index];if(!p)return;const target=topOf(p)+fraction*p.offsetHeight-readOffset();window.scrollTo(0,Math.max(0,target))}
 function apply(){view.dataset.readerMode=mode;vertical.setAttribute('aria-pressed',String(mode==='vertical'));horizontal.setAttribute('aria-pressed',String(mode==='paged'));rail.hidden=mode!=='vertical';footer.hidden=mode!=='paged';pages.forEach((p,i)=>p.hidden=mode==='paged'&&i!==index);paint()}
 function showTab(){const b=tabButtons[index];if(mode==='paged'&&b){const left=b.offsetLeft-tabs.offsetLeft;tabs.scrollLeft=left-tabs.clientWidth/2+b.offsetWidth/2}}
 function setMode(nextMode){if(mode===nextMode)return;capture();persist();mode=nextMode;write(MODE,mode);apply();restore();capture();paint();showTab();persist()}
 function go(i){i=clamp(i,0,pages.length-1);index=i;fraction=0;apply();window.scrollTo(0,Math.max(0,topOf(pages[i])-readOffset()));capture();paint();showTab();persist()}
 function scrub(v){if(mode!=='vertical')return;const {start,end}=bounds();window.scrollTo(0,start+(end-start)*v);capture();paint();saveSoon()}
 range.addEventListener('input',()=>scrub(Number(range.value)/1000));
 range.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging=true;range.focus({preventScroll:true});range.setPointerCapture?.(e.pointerId);e.preventDefault();const r=track.getBoundingClientRect();scrub(clamp((e.clientY-r.top)/r.height,0,1))});
 range.addEventListener('pointermove',e=>{if(!dragging)return;const r=track.getBoundingClientRect();scrub(clamp((e.clientY-r.top)/r.height,0,1))});
 function endDrag(){if(!dragging)return;dragging=false;capture();paint();persist()}
 window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);
 let gesture=null;
 const interactive='button,input,textarea,select,a,summary,details,table,[role="button"],[contenteditable],.ld-grammar-table-wrap,.ld-tex';
 function touchStart(e){if(mode!=='paged'||e.touches.length!==1||e.target.closest(interactive)){gesture=null;return}const t=e.touches[0];gesture={x:t.clientX,y:t.clientY}}
 function touchEnd(e){if(!gesture)return;const t=e.changedTouches[0],dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;gesture=null;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6)go(index+(dx<0?1:-1))}
 function touchCancel(){gesture=null}
 host.addEventListener('touchstart',touchStart,{passive:true});host.addEventListener('touchend',touchEnd,{passive:true});host.addEventListener('touchcancel',touchCancel,{passive:true});
 function keys(e){if(mode!=='paged'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest?.(interactive)||document.querySelector('dialog[open]'))return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(index+(e.key==='ArrowRight'?1:-1))}}
 window.addEventListener('keydown',keys);window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',onScroll);window.addEventListener('pagehide',persist);
 if(initial.key){const found=pages.findIndex(p=>p.dataset.key===initial.key);if(found>=0)index=found}
 apply();frame=requestAnimationFrame(()=>{if(initial.key||initial.index||initial.fraction)restore();else window.scrollTo(0,0);ready=true;capture();paint();showTab()});
 cleanup=()=>{if(ready){capture();persist()}clearTimeout(timer);cancelAnimationFrame(frame);themeObserver.disconnect();footerObserver?.disconnect();document.documentElement.style.removeProperty('--ld-reader-footer-height');window.removeEventListener('pointerup',endDrag);window.removeEventListener('pointercancel',endDrag);window.removeEventListener('keydown',keys);window.removeEventListener('scroll',onScroll);window.removeEventListener('resize',onScroll);window.removeEventListener('pagehide',persist)};
}
