// Reader presentation only. All existing lesson nodes and event handlers are reused.
const MODE='ld.reader.mode.v1', PREFIX='ld.reader.position.v1.';
const icons={frutiger:['🍃','🍃','💧'],fluent:['✨','🌙','✨'],aero:['🐚','🐚','🌊'],'ancient-forest':['🦌','🍂','🦌'],'volcanic-lava':['🔥','🪨','🔥'],'golden-autumn':['🍁','🍁','🏮'],'lunar-surface':['🌕','🌙','🚀'],'christmas-eve':['🎁','🦌','🎁'],'starry-universe':['🪐','⭐','🪐']};
const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const set=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export const percent=(offset,max)=>max>0?Math.round(clamp(offset/max,0,1)*100):0;
export const pagePercent=(index,count)=>count>1?Math.round(index/(count-1)*100):0;
export function groupUnits(units,budget=1000){const groups=[];let group=[],weight=0;for(const unit of units){if(group.length&&(unit.start||weight+unit.weight>budget)){groups.push(group);group=[];weight=0}group.push(unit);weight+=unit.weight}if(group.length)groups.push(group);return groups}
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(cls,text)=>{const b=make('button',cls,text);b.type='button';return b};
const labelOf=n=>(n.querySelector('h3,h4,summary,.ld-grammar-title')?.textContent||'').trim();
const weight=n=>Math.max(150,(n.textContent||'').length+100+n.querySelectorAll('img,svg,table,canvas').length*220);
function pieces(n){
 const split=n.matches('.vocabgrid,.ld-grammar,.math-steps');
 if(!split||n.children.length<2)return [n];
 const out=[];let wrap=null,w=0,count=0;
 for(const child of [...n.children]){
  const size=weight(child);
  if(!wrap||w+size>850||count>=(n.matches('.vocabgrid')?4:2)){wrap=n.cloneNode(false);out.push(wrap);w=0;count=0}
  wrap.append(child);w+=size;count++;
 }
 return out;
}
export function mountReader(root,id){
 if(!root||!id)return ()=>{};
 const head=[...root.children].find(n=>n.matches('.chapter'));if(!head)return ()=>{};
 const ac=new AbortController(),on=(target,event,fn,opts={})=>target.addEventListener(event,fn,{...opts,signal:ac.signal});
 let mode=get(MODE,'vertical')==='horizontal'?'horizontal':'vertical';
 let saved=get(PREFIX+id,{page:0,fraction:0}),current=0,fraction=0,raf=0,timer=0,dragging=false,restoring=true,disposed=false,swipe=null;
 const units=[];let chapter='课程',node=head;
 while(node){const next=node.nextElementSibling;if(node.matches('.chapter')){chapter=node.textContent.replace(/\s*v\d[\d.]*\s*$/,'').trim();units.push({node,label:chapter,weight:80,start:true,heading:true})}else{
  const parts=pieces(node);for(const part of parts){const title=labelOf(part);units.push({node:part,label:chapter,detail:title,weight:weight(part),start:false})}
 }node=next}
 // A heading must stay with its first block even if the block is large.
 const groups=groupUnits(units.map((u,i)=>u.heading?{...u,weight:0}:u));
 for(let i=0;i<groups.length-1;i++){if(groups[i].length===1&&groups[i][0].heading&&!groups[i+1][0].heading){groups[i+1].unshift(groups[i][0]);groups.splice(i,1);i--}}
 const body=make('div','ld-reader-pages');
 const pages=groups.map((group,i)=>{
  const p=make('section','ld-reader-page');p.dataset.readerPage=String(i);p.setAttribute('aria-label',group[0].label+' 第 '+(i+1)+' 页');
  const title=group[0].label+(group[0].heading?'':'（续）');
  if(!group[0].heading){const h=make('h2','ld-reader-continuation',title);p.append(h)}
  for(const u of group)p.append(u.node);
  return {el:p,title,chapter:group[0].label,detail:group.find(u=>u.detail)?.detail||'',first:!!group[0].heading};
 });
 if(!pages.length)return ()=>{};
 // Original split containers are now empty; remove only those. Existing content nodes were moved, not copied.
 for(const n of [...root.children])if(n.matches('.vocabgrid,.ld-grammar,.math-steps')&&!n.children.length)n.remove();
 const bar=make('div','ld-reader-toolbar'),vertical=button('ld-reader-mode','↕ 竖向阅读'),horizontal=button('ld-reader-mode','▤ 横向翻页'),status=make('span','ld-reader-status');
 bar.setAttribute('role','group');bar.setAttribute('aria-label','阅读版式');bar.append(vertical,horizontal,status);
 const rail=make('aside','ld-reader-rail'),railText=make('output','ld-reader-percent','0%'),track=make('div','ld-reader-track'),fill=make('div','ld-reader-fill'),marks=make('div','ld-reader-marks'),range=make('input','ld-reader-range'),thumb=make('span','ld-reader-thumb');
 range.type='range';range.min='0';range.max='1000';range.step='1';range.value='0';range.setAttribute('aria-label','拖动跳转阅读位置');thumb.setAttribute('aria-hidden','true');track.append(fill,marks,range,thumb);rail.append(railText,track,make('span','ld-reader-hint','拖动'));
 const footer=make('nav','ld-reader-footer');footer.setAttribute('aria-label','课程分页导航');
 const controls=make('div','ld-reader-controls'),prev=button('ld-reader-turn',''),next=button('ld-reader-turn',''),pageLabel=make('span','ld-reader-count'),jump=button('ld-reader-jump','跳页');
 prev.setAttribute('aria-label','上一页');next.setAttribute('aria-label','下一页');controls.append(prev,pageLabel,jump,next);
 const strip=make('div','ld-reader-strip');strip.setAttribute('aria-label','快速跳转分页');const tiles=pages.map((p,i)=>{const b=button('ld-reader-tile','');b.append(make('b','',String(i+1)),make('small','',p.detail||p.title));b.title=p.title+(p.detail?' · '+p.detail:'');b.setAttribute('aria-label','第 '+(i+1)+' 页 '+b.title);on(b,'click',()=>go(i));strip.append(b);return b});footer.append(controls,strip);
 const dialog=make('dialog','ld-reader-dialog'),dh=make('h2','','跳转到指定位置'),list=make('div','ld-reader-jump-list'),close=button('btn secondary','关闭');dialog.append(dh,list,close);on(close,'click',()=>dialog.close());
 for(const [i,p] of pages.entries()){const b=button('ld-reader-jump-item',(i+1)+' · '+p.title+(p.detail?' · '+p.detail:''));on(b,'click',()=>{dialog.close();mode==='horizontal'?go(i):scrollPage(i,0)});list.append(b)}
 const chapters=button('ld-reader-chapters','目录');on(chapters,'click',()=>dialog.showModal());rail.append(chapters);on(jump,'click',()=>dialog.showModal());
 for(const p of pages)body.append(p.el);root.append(bar,body,rail,footer,dialog);root.classList.add('ld-reader');
 function scrollMax(){return Math.max(0,document.scrollingElement.scrollHeight-innerHeight)}
 function offset(p){return p.el.getBoundingClientRect().top+window.scrollY}
 function scrollPage(i,f=0){const p=pages[clamp(i,0,pages.length-1)];const y=offset(p)-bar.offsetHeight-8+Math.max(0,p.el.offsetHeight-innerHeight+bar.offsetHeight+footer.offsetHeight+20)*clamp(f,0,1);window.scrollTo({top:clamp(y,0,scrollMax()),behavior:'instant'})}
 function activeFromScroll(){const y=window.scrollY+bar.offsetHeight+20;let i=0;for(let j=1;j<pages.length;j++)if(offset(pages[j])<=y)i=j;else break;return i}
 function localFraction(i){const p=pages[i];const travel=Math.max(0,p.el.offsetHeight-innerHeight+bar.offsetHeight+footer.offsetHeight+20);return travel?clamp((scrollY+bar.offsetHeight+8-offset(p))/travel,0,1):0}
 function persist(){set(PREFIX+id,{page:current,fraction});}
 function schedulePersist(){clearTimeout(timer);timer=setTimeout(persist,180)}
 function updateTheme(){const [handle,back,forward]=icons[document.documentElement.dataset.theme]||icons.frutiger;thumb.textContent=handle;prev.textContent=back+' 上一页';next.textContent='下一页 '+forward}
 function geometry(){const r=root.getBoundingClientRect();root.style.setProperty('--ld-reader-left',Math.max(8,r.left)+'px');root.style.setProperty('--ld-reader-right',Math.max(8,innerWidth-r.right)+'px');const nav=document.querySelector('.bottomnav');root.style.setProperty('--ld-reader-bottom',nav&&getComputedStyle(nav).display!=='none'?nav.getBoundingClientRect().height+'px':'0px')}
 function updateMarks(){const max=scrollMax();marks.replaceChildren();for(const [i,p] of pages.entries())if(p.first){const b=button('ld-reader-mark','');b.title=p.chapter;b.setAttribute('aria-label','跳转 '+p.chapter);b.style.top=percent(offset(p)-bar.offsetHeight,max)+'%';on(b,'click',()=>scrollPage(i));marks.append(b)}}
 function paint(){if(disposed)return;geometry();if(mode==='vertical'){
  current=activeFromScroll();fraction=localFraction(current);
  const max=scrollMax(),v=max?clamp(scrollY/max,0,1):0;
  if(!dragging)range.value=String(Math.round(v*1000));const shown=dragging?Number(range.value)/1000:v;
  const pct=Math.round(shown*100);track.style.setProperty('--ld-reader-progress',String(shown));railText.value=pct+'%';status.textContent='阅读位置 '+pct+'% · '+pages[current].chapter;range.setAttribute('aria-valuetext',pct+'%');
 }else{
  fraction=localFraction(current);status.textContent='第 '+(current+1)+' / '+pages.length+' 页';pageLabel.textContent=status.textContent;prev.disabled=current===0;next.disabled=current===pages.length-1;
  tiles.forEach((b,i)=>{b.classList.toggle('active',i===current);if(i===current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 }
 if(!restoring)schedulePersist();
 }
 function requestPaint(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint()})}
 function applyMode(){root.dataset.readerMode=mode;vertical.setAttribute('aria-pressed',String(mode==='vertical'));horizontal.setAttribute('aria-pressed',String(mode==='horizontal'));rail.hidden=mode!=='vertical';footer.hidden=mode!=='horizontal';for(const [i,p] of pages.entries())p.el.hidden=mode==='horizontal'&&i!==current;geometry();if(mode==='vertical')updateMarks()}
 function revealTile(){const t=tiles[current];strip.scrollLeft=clamp(t.offsetLeft-strip.offsetLeft-strip.clientWidth/2+t.offsetWidth/2,0,Math.max(0,strip.scrollWidth-strip.clientWidth))}
 function go(i,f=0){current=clamp(i,0,pages.length-1);fraction=f;applyMode();scrollPage(current,f);paint();revealTile();persist()}
 function changeMode(m){if(mode===m)return;if(mode==='vertical'){current=activeFromScroll();fraction=localFraction(current)}else fraction=localFraction(current);const i=current,f=fraction;mode=m;set(MODE,m);go(i,f)}
 on(vertical,'click',()=>changeMode('vertical'));on(horizontal,'click',()=>changeMode('horizontal'));on(prev,'click',()=>go(current-1));on(next,'click',()=>go(current+1));
 on(range,'pointerdown',()=>{dragging=true});on(range,'input',()=>{window.scrollTo({top:scrollMax()*Number(range.value)/1000,behavior:'instant'});paint()});on(window,'pointerup',()=>{if(dragging){dragging=false;paint()}});on(window,'pointercancel',()=>{dragging=false;paint()});
 on(window,'scroll',requestPaint,{passive:true});on(window,'resize',()=>{geometry();if(mode==='vertical')updateMarks();requestPaint()},{passive:true});on(body,'toggle',()=>{if(mode==='vertical')updateMarks();requestPaint()},{capture:true});
 on(body,'pointerdown',e=>{if(mode!=='horizontal'||e.button!==0||e.target.closest('button,a,input,textarea,select,label,summary,table,[role=button],.ld-grammar-table-wrap'))return;swipe={x:e.clientX,y:e.clientY,id:e.pointerId}});
 on(body,'pointerup',e=>{if(!swipe||swipe.id!==e.pointerId)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6&&!window.getSelection()?.toString())go(current+(dx<0?1:-1))});on(body,'pointercancel',()=>{swipe=null});
 on(document,'keydown',e=>{if(mode!=='horizontal'||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,button,a,[contenteditable=true],table,[tabindex]'))return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(current+(e.key==='ArrowRight'?1:-1))}});
 const themeObserver=new MutationObserver(updateTheme);themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(mode==='vertical')updateMarks();requestPaint()}):null;resizeObserver?.observe(body);
 current=clamp(Number.isInteger(saved.page)?saved.page:0,0,pages.length-1);fraction=clamp(Number(saved.fraction)||0,0,1);updateTheme();applyMode();if(current||fraction||mode==='horizontal')scrollPage(current,fraction);restoring=false;paint();if(mode==='horizontal')revealTile();
 return (sameLesson=false)=>{if(disposed)return;if(sameLesson){if(mode==='vertical')current=activeFromScroll();fraction=localFraction(current);persist()}else persist();disposed=true;clearTimeout(timer);cancelAnimationFrame(raf);ac.abort();themeObserver.disconnect();resizeObserver?.disconnect();if(dialog.open)dialog.close()};
}
