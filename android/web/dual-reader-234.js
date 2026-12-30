// Independent reading presentation; never writes lesson or quiz records.
const MODE='ld-reader-mode-v1', POS='ld-reader-position-v1';
const themes={
 frutiger:['🫧','🌿','💧'],fluent:['✨','🌙','🌌'],aero:['🐚','🌊','☀️'],
 'ancient-forest':['🍃','🦌','🍄'],'volcanic-lava':['🔥','🪨','🌋'],
 'golden-autumn':['🍁','🍂','🏮'],'lunar-surface':['🌕','🌘','🚀'],
 'christmas-eve':['🎁','🦌','🎄'],'starry-universe':['🪐','🌙','☄️'],'holy-light-temple':['🏛️','☀️','✨']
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
// A chemistry block can be just a connective and one equation. Treat adjacent
// continuations as one topic, then pack whole topics without cloning live nodes.
function chemistryPages(chapters,deck,pages) {
 const topics=[], aliases=new Map();
 for(const [ci,ch] of chapters.entries()){
  const title=ch.title.trim(), base=title.replace(/\s*[（(]续(?:\s*\d+)?[）)]$/u,'').trim();
  const prev=topics.at(-1);
  const card=ch.nodes.find(n=>n.matches('.ld-grammar-card'));
  const sub=title.match(/^\*\*([^*]+)\*\*$/u);
  if(card && prev?.card && (sub || (base!==title && prev.title===base))){
   if(sub)prev.card.append(el('h3','ld-chem-subheading',sub[1]));
   prev.card.append(...card.childNodes);
   ch.heading.remove();card.remove();
   prev.nodes.push(...ch.nodes.filter(n=>n!==card));
   prev.ids.push(ci);
  }else topics.push({title:base,ids:[ci],heading:ch.heading,card,nodes:[...ch.nodes]});
 }
 const groups=[];
 for(const topic of topics){
  const vocab=topic.nodes.filter(n=>n.matches('.vocabgrid'));
  const body=topic.nodes.filter(n=>!vocab.includes(n));
  const weight=body.reduce((sum,n)=>sum+n.textContent.trim().length+
   n.querySelectorAll('.ld-grammar-formula').length*65+(n.matches('figure')?260:0),45);
  const last=groups.at(-1);
  if(topic.card && last?.pack && !vocab.length && last.weight+weight<=720 && last.title===last.first){
   last.nodes.push(topic.heading,...body);
   last.ids.push(...topic.ids);last.weight+=weight;
   last.title=last.first+' / '+topic.title;
  }else groups.push({first:topic.title,title:topic.title,ids:[...topic.ids],nodes:[topic.heading,...body],
    pack:!!topic.card&&!vocab.length,weight});
  if(vocab.length)groups.push({title:'概念词卡',ids:[],vocabOf:topic.ids[0],
   nodes:[el('h2','chapter','概念词卡'),...vocab]});
 }
 const markers=[];
 for(const [i,g] of groups.entries()){
  const p=el('section','ldr-page');
  p.dataset.key='chem-'+(g.ids.length?g.ids[0]:'terms-'+g.vocabOf);
  p.dataset.title=g.title;
  for(const id of g.ids)aliases.set(id+':0',i);
  if(g.vocabOf!==undefined)aliases.set(g.vocabOf+':1',i);
  p.append(...g.nodes);pages.push(p);deck.append(p);
  markers.push({title:g.title,pageIndex:i});
 }
 return {markers,aliases};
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
 const pages=[], host=el('div','ldr-pages'), deck=el('div','ldr-deck'), toolbar=el('div','ldr-toolbar');
 host.append(deck);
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
 const packed=/^chem-(?:chat-|extra-)/.test(id) && view.classList.contains('chemistry')
    ?chemistryPages(chapters,deck,pages):null;
 if(!packed) for(const [ci,ch] of chapters.entries()){
  let page=null,total=0,lastContainer=null,wrapper=null,part=0;
  const start=()=>{part++;page=el('section','ldr-page');page.dataset.key=ci+':'+(part-1);page.dataset.title=ch.title+(part>1?' · '+part:'');pages.push(page);deck.append(page);total=0;lastContainer=null;wrapper=null;if(part===1)page.append(ch.heading);else {const title=el('h2','chapter ldr-continuation',ch.title+' · 续 '+part);page.append(title)}};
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
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let turn=null,turnFrame=0,gesture=null,clickUntil=0;
 const warmed=new WeakSet();
 const tabButtons=pages.map((p,i)=>{const b=button('ldr-tab','',()=>go(i));const ico=el('span','ldr-tab-icon'), t=el('strong','',String(i+1)), title=el('small','',p.dataset.title);b.append(ico,t,title);b.title=p.dataset.title;b.setAttribute('aria-label','第 '+(i+1)+' 页 '+p.dataset.title);tabs.append(b);return b});
 const markerButtons=(packed?.markers||chapters).map((ch,ci)=>{const pageIndex=ch.pageIndex??pages.findIndex(p=>p.dataset.key===ci+':0');const b=button('ldr-marker',ch.title,()=>go(pageIndex));b.title=ch.title;b.setAttribute('aria-label','跳转至 '+ch.title);markers.append(b);return {b,pageIndex}});
 function paintTheme(){const [main,left,right]=themes[document.documentElement.dataset.theme]||themes.frutiger;thumb.textContent=main;prev.textContent=left+' 上一页';next.textContent='下一页 '+right;for(const [i,b] of tabButtons.entries())b.firstElementChild.textContent=[main,left,right][i%3]}
 const themeObserver=new MutationObserver(paintTheme);themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});paintTheme();
 let geometry=null,paintedIndex=-1,paintedPct=-1,paintedMode="",markersDirty=true;
 function invalidate(){geometry=null;markersDirty=true}
 function topOf(p){return p.getBoundingClientRect().top+window.scrollY}
 function readOffset(){return (document.querySelector('.shell > main > .topbar')?.offsetHeight||0)+toolbar.offsetHeight+24}
 function bounds(){return measure()}
 function measure(){
  if(geometry)return geometry;
  const offset=readOffset(),top=topOf(host),start=Math.max(0,top-offset),end=Math.max(start,top+host.getBoundingClientRect().height-window.innerHeight+24);
  const items=mode==='vertical'?pages.map(p=>({top:topOf(p),height:p.offsetHeight})):null;
  return geometry={start,end,offset,items};
 }
 function capture(){
  if(mode==='paged'){const p=pages[index];fraction=clamp((window.scrollY-topOf(p)+readOffset())/Math.max(1,p.offsetHeight),0,1);return}
  const {start,end}=bounds();progress=end>start?clamp((window.scrollY-start)/(end-start),0,1):0;
  const {items,offset}=measure(),y=window.scrollY+offset;
  let lo=0,hi=items.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(items[mid].top<=y)lo=mid;else hi=mid-1}index=lo;
  if(end>start&&progress>=.999)index=pages.length-1;
  fraction=clamp((y-items[index].top)/Math.max(1,items[index].height),0,1);
 }
 function persist(){
  const all=read(POS,{});delete all[id];all[id]={index,fraction,key:pages[index].dataset.key};
  const keys=Object.keys(all);if(keys.length>250)for(const k of keys.slice(0,keys.length-250))delete all[k];write(POS,all);
 }
 function paint(){
  const pct=mode==='paged'?Math.round(100*(index+1)/pages.length):Math.round(progress*100);
  if(paintedMode!==mode||paintedPct!==pct||paintedIndex!==index){
   status.textContent=mode==='paged'?'第 '+(index+1)+' / '+pages.length+' 页':'阅读位置 '+pct+'%';
   percent.textContent=pct+'%';label.textContent=pages[index].dataset.title;
   range.setAttribute('aria-valuetext',pct+'% · '+pages[index].dataset.title);
   paintedMode=mode;paintedPct=pct;
  }
  const value=String(Math.round(progress*1000));if(range.value!==value)range.value=value;
  track.style.setProperty('--ldr-progress',(progress*100)+'%');
  if(mode==='vertical'&&markersDirty){const {start,end,items,offset}=measure();for(const {b,pageIndex} of markerButtons)b.style.top=(end>start?clamp((items[pageIndex].top-offset-start)/(end-start),0,1)*100:0)+'%';markersDirty=false}
  if(paintedIndex!==index){count.textContent='第 '+(index+1)+' / '+pages.length+' 页';prev.disabled=index===0;next.disabled=index===pages.length-1;tabButtons.forEach((b,i)=>{b.setAttribute('aria-current',i===index?'page':'false');b.classList.toggle('is-current',i===index)});paintedIndex=index}
 }
 function saveSoon(){clearTimeout(timer);timer=setTimeout(persist,180)}
 const footerObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(!footer.hidden)document.documentElement.style.setProperty('--ld-reader-footer-height',footer.offsetHeight+'px')}):null;
 footerObserver?.observe(footer);
 function onScroll(){if(!ready||dragging||turn||frame)return;frame=requestAnimationFrame(()=>{frame=0;if(turn)return;capture();paint();saveSoon()})}
 const geometryObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{invalidate();onScroll()}):null;
 for(const n of [host,toolbar,view,...pages])geometryObserver?.observe(n);
 const resizeReader=()=>{invalidate();onScroll()};
 const detailsReader=()=>{invalidate();onScroll()};host.addEventListener('toggle',detailsReader,true);host.addEventListener('load',detailsReader,true);
 function restore(){const p=pages[index];if(!p)return;const target=topOf(p)+fraction*p.offsetHeight-readOffset();window.scrollTo(0,Math.max(0,target))}
 // Pages are original live DOM nodes. Keep only the current and adjacent
 // pages laid out; adjacent ones are inert and offscreen, never duplicate IDs.
 function warmPage(p){
  if(warmed.has(p))return;warmed.add(p);
  for(const img of p.querySelectorAll('img')){if(img.loading==='lazy')img.loading='eager';try{img.decode?.().catch(()=>{})}catch{}}
 }
 function syncPages(){invalidate();
  pages.forEach((p,i)=>{
   const active=mode==='vertical'||i===index,neighbor=mode==='paged'&&Math.abs(i-index)===1;
   p.hidden=!active&&!neighbor;p.inert=!active;
   if(active)p.removeAttribute('aria-hidden');else p.setAttribute('aria-hidden','true');
   if(mode==='paged'){
    p.dataset.readerPage=i===index?'current':i<index?'before':'after';
    if(active||neighbor)warmPage(p);
   }else delete p.dataset.readerPage;
  });
 }
 function apply(){view.dataset.readerMode=mode;vertical.setAttribute('aria-pressed',String(mode==='vertical'));horizontal.setAttribute('aria-pressed',String(mode==='paged'));rail.hidden=mode!=='vertical';footer.hidden=mode!=='paged';syncPages();paint()}
 function showTab(){const b=tabButtons[index];if(mode==='paged'&&b){const left=b.offsetLeft-tabs.offsetLeft;tabs.scrollLeft=left-tabs.clientWidth/2+b.offsetWidth/2}}
 function resetTurn(){
  if(turnFrame)cancelAnimationFrame(turnFrame);turnFrame=0;
  if(turn){
   for(const p of [turn.from,turn.to].filter(Boolean)){
    p.style.removeProperty('--ldr-page-x');p.style.removeProperty('--ldr-page-y');delete p.dataset.turnRole;delete p.dataset.turnEdge;
   }
  }
  turn=null;delete deck.dataset.turning;deck.style.removeProperty('min-height');
 }
 function releaseGesture(g){
  try{if(g&&host.hasPointerCapture(g.id))host.releasePointerCapture(g.id)}catch{}
 }
 function cancelTurn(){
  const g=gesture;gesture=null;releaseGesture(g);
  resetTurn();syncPages();
 }
 function setMode(nextMode){
  if(mode===nextMode)return;
  cancelTurn();capture();persist();mode=nextMode;write(MODE,mode);apply();restore();capture();paint();showTab();persist()
 }
 // Search uses the reader's own page state, including inert neighbours.
 view.lookupPage=key=>{
  const i=pages.findIndex(p=>p.dataset.key===key);
  if(i<0)return;
  cancelTurn();invalidate();jump(i);
 };
 function jump(i){
  index=i;fraction=0;apply();window.scrollTo(0,Math.max(0,topOf(pages[i])-readOffset()));capture();paint();showTab();persist()
 }
 function beginTurn(i,dir){
  resetTurn();syncPages();
  const from=pages[index],to=i>=0&&i<pages.length&&i!==index?pages[i]:null;
  const width=Math.max(1,deck.getBoundingClientRect().width);
  // Align the incoming page's heading to the currently visible reading area
  // even when the outgoing page has been scrolled vertically.
  const y=clamp(window.scrollY+readOffset()-topOf(deck),0,Math.max(0,from.offsetHeight-1));
  turn={index:i,dir,from,to,width,p:0};
  deck.dataset.turning='true';
  from.dataset.turnRole='outgoing';from.dataset.turnEdge=dir>0?'right':'left';
  if(to){
   to.hidden=false;to.inert=true;to.setAttribute('aria-hidden','true');to.dataset.readerPage=dir>0?'after':'before';to.dataset.turnRole='incoming';
   to.style.setProperty('--ldr-page-y',y+'px');warmPage(to);
   // Only the viewport-sized portion is required for the preview. Long
   // incoming pages must not expand the entire document before commitment.
   const height=Math.max(from.offsetHeight,y+Math.min(to.offsetHeight,Math.max(200,window.innerHeight-readOffset())));
   deck.style.minHeight=height+'px';
   for(const p of pages)if(p!==from&&p!==to)p.hidden=true;
  }
  paintTurn(0);
 }
 function paintTurn(p){
  if(!turn)return;
  turn.p=clamp(p,0,1);
  const d=turn.dir*turn.width;
  turn.from.style.setProperty('--ldr-page-x',(-d*turn.p)+'px');
  if(turn.to)turn.to.style.setProperty('--ldr-page-x',(d*(1-turn.p))+'px');
 }
 function finishTurn(commit,velocity=0){
  if(!turn)return;
  if(turnFrame)cancelAnimationFrame(turnFrame);turnFrame=0;
  const t=turn,target=commit&&t.to?1:0,start=t.p;
  const complete=()=>{
   if(turn!==t)return;
   const destination=t.index;
   resetTurn();
   if(target===1){jump(destination)}
   else{syncPages();paint()}
  };
  if(reduced.matches||Math.abs(target-start)<.003){complete();return}
  const duration=clamp(130+Math.abs(target-start)*160-Math.min(Math.abs(velocity)*36,65),95,300);
  let started=null;
  const tick=now=>{
   if(turn!==t)return;
   if(started===null)started=now;
   const elapsed=clamp((now-started)/duration,0,1);
   paintTurn(start+(target-start)*(1-Math.pow(1-elapsed,3)));
   if(elapsed<1)turnFrame=requestAnimationFrame(tick);else complete();
  };
  turnFrame=requestAnimationFrame(tick);
 }
 function go(i){
  i=clamp(i,0,pages.length-1);
  if(mode!=='paged'){jump(i);return}
  if(i===index){if(turn)cancelTurn();return}
  cancelTurn();capture();beginTurn(i,i>index?1:-1);finishTurn(true);
 }
 function scrub(v){if(mode!=='vertical')return;const {start,end}=bounds();window.scrollTo(0,start+(end-start)*v);capture();paint();saveSoon()}
 range.addEventListener('input',()=>scrub(Number(range.value)/1000));
 range.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging=true;range.focus({preventScroll:true});range.setPointerCapture?.(e.pointerId);e.preventDefault();const r=track.getBoundingClientRect();scrub(clamp((e.clientY-r.top)/r.height,0,1))});
 range.addEventListener('pointermove',e=>{if(!dragging)return;const r=track.getBoundingClientRect();scrub(clamp((e.clientY-r.top)/r.height,0,1))});
 function endDrag(){if(!dragging)return;dragging=false;capture();paint();persist()}
 window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);
 const interactive='button,input,textarea,select,a,summary,[role="button"],[contenteditable],.ldr-tabs';
 const scrollRegion='.ld-tex,.ld-grammar-table-wrap,.ipa-reading,.ld-grammar-formula,.math-formula';
 // Choose the owner once at touch-down. Overflowing formulas and tables get
 // exclusive horizontal control even when they reach either scroll boundary.
 function horizontalScroller(target){
  const canScroll=n=>n.scrollWidth>n.clientWidth+2&&/^(auto|scroll)$/.test(getComputedStyle(n).overflowX);
  for(let n=target;n&&n!==host;n=n.parentElement){
   if(n.matches(scrollRegion)&&canScroll(n))return n;
   if(n.matches('.ld-grammar-formula,.math-formula')){
    const nested=[...n.querySelectorAll('.ld-tex')].find(canScroll);
    if(nested)return nested;
   }
  }
  return null;
 }
 function pointerStart(e){
  clickUntil=0;
  if(gesture){if(gesture.id!==e.pointerId)abortSwipe();return}
  if(!ready||mode!=='paged'||!e.isPrimary||e.button!==0||!['touch','pen'].includes(e.pointerType)||e.target.closest(interactive)||document.querySelector('dialog[open]'))return;
  // Interrupt an in-flight animation at a stable committed page, so a new
  // gesture cannot accidentally commit a second page.
  if(turn)cancelTurn();
  const scroller=horizontalScroller(e.target);
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,active:false,scroller,startScroll:scroller?.scrollLeft||0,samples:[{x:e.clientX,t:e.timeStamp}]};
 }
 function pointerMove(e){
  const g=gesture;if(!g||e.pointerId!==g.id)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.active){
   if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.25){gesture=null;return}
   if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.5)return;
   g.active=true;
   if(!g.scroller){capture();clearTimeout(timer);cancelAnimationFrame(frame);frame=0}
   try{host.setPointerCapture(e.pointerId)}catch{}
  }
  if(e.cancelable)e.preventDefault();
  if(g.scroller){g.scroller.scrollLeft=g.startScroll-dx;return}
  const dir=dx<0?1:-1;
  if(!turn||dir!==turn.dir)beginTurn(index+dir,dir);
  const distance=Math.abs(dx)/turn.width;
  paintTurn(turn.to?distance:Math.min(.10,distance*.24));
  g.samples.push({x:e.clientX,t:e.timeStamp});
  g.samples=g.samples.filter(s=>e.timeStamp-s.t<=130).slice(-8);
 }
 function pointerEnd(e){
  const g=gesture;if(!g||e.pointerId!==g.id)return;
  gesture=null;releaseGesture(g);
  if(!g.active)return;
  if(e.cancelable)e.preventDefault();
  clickUntil=performance.now()+450;
  if(g.scroller){g.scroller.scrollLeft=g.startScroll-(e.clientX-g.x);return}
  if(!turn)return;
  const dx=e.clientX-g.x,dir=dx<0?1:-1;
  if(dir!==turn.dir)beginTurn(index+dir,dir);
  const distance=Math.abs(dx)/turn.width;paintTurn(turn.to?distance:Math.min(.10,distance*.24));
  const sample=g.samples[0],dt=e.timeStamp-(sample?.t??e.timeStamp);
  const velocity=dt>0&&dt<=160?(e.clientX-sample.x)/dt:0;
  const forwardVelocity=-dir*velocity;
  const commit=!!turn.to&&(distance>=.34||(Math.abs(dx)>=32&&forwardVelocity>.42));
  finishTurn(commit,forwardVelocity);
 }
 function abortSwipe(e){
  // Touch starts with implicit capture on the original child. Transferring
  // capture to host emits a bubbling lostpointercapture FROM that child,
  // which is not a cancellation. Only actual loss of host capture counts.
  if(e?.type==='lostpointercapture'&&e.target!==host)return;
  if(e&&gesture?.id!==e.pointerId)return;
  const g=gesture;gesture=null;releaseGesture(g);
  if(g?.active){clickUntil=performance.now()+450;if(!g.scroller)finishTurn(false)}
 }
 function suppressSwipeClick(e){if(e.detail!==0&&performance.now()<clickUntil){e.preventDefault();e.stopImmediatePropagation();clickUntil=0}}
 function otherPointer(e){if(gesture&&e.pointerId!==gesture.id)abortSwipe()}
 host.addEventListener('pointerdown',pointerStart);
 host.addEventListener('lostpointercapture',abortSwipe);
 host.addEventListener('click',suppressSwipeClick,true);
 window.addEventListener('pointerdown',otherPointer,true);
 window.addEventListener('pointermove',pointerMove,{passive:false});
 window.addEventListener('pointerup',pointerEnd,{passive:false});
 window.addEventListener('pointercancel',abortSwipe);
 let observedWidth=deck.getBoundingClientRect().width;
 const turnObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{
  const width=deck.getBoundingClientRect().width;
  if(Math.abs(width-observedWidth)>2){observedWidth=width;if(turn||gesture)cancelTurn()}
 }):null;
 turnObserver?.observe(deck);
 function suspendTurn(){if(document.hidden)cancelTurn()}
 document.addEventListener('visibilitychange',suspendTurn);
 function keys(e){if(mode!=='paged'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest?.(interactive+','+scrollRegion)||document.querySelector('dialog[open]'))return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(index+(e.key==='ArrowRight'?1:-1))}}
 window.addEventListener('keydown',keys);window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',resizeReader);window.addEventListener('pagehide',persist);
 if(initial.key){
  const current=pages.findIndex(p=>p.dataset.key===initial.key);
  if(current>=0)index=current;
  else if(packed){
   const old=String(initial.key).split(':')[0];
   index=packed.aliases.get(initial.key)??packed.aliases.get(old+':0')??index;
   fraction=0;
  }
 }
 apply();frame=requestAnimationFrame(()=>{frame=0;if(initial.key||initial.index||initial.fraction)restore();else window.scrollTo(0,0);ready=true;capture();paint();showTab()});
 cleanup=()=>{geometryObserver?.disconnect();host.removeEventListener('toggle',detailsReader,true);host.removeEventListener('load',detailsReader,true);cancelTurn();if(ready){capture();persist()}clearTimeout(timer);cancelAnimationFrame(frame);themeObserver.disconnect();footerObserver?.disconnect();turnObserver?.disconnect();document.removeEventListener('visibilitychange',suspendTurn);host.removeEventListener('pointerdown',pointerStart);host.removeEventListener('lostpointercapture',abortSwipe);host.removeEventListener('click',suppressSwipeClick,true);window.removeEventListener('pointerdown',otherPointer,true);window.removeEventListener('pointermove',pointerMove);window.removeEventListener('pointerup',pointerEnd);window.removeEventListener('pointercancel',abortSwipe);document.documentElement.style.removeProperty('--ld-reader-footer-height');window.removeEventListener('pointerup',endDrag);window.removeEventListener('pointercancel',endDrag);window.removeEventListener('keydown',keys);window.removeEventListener('scroll',onScroll);window.removeEventListener('resize',resizeReader);window.removeEventListener('pagehide',persist)};
}
