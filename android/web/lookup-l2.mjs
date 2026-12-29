// Derived exclusively from the visible local catalogue. No network or database migration.
const fold=s=>String(s??'').normalize('NFC').toLowerCase().replace(/\s+/gu,' ').trim();
const forms=new Map([
 ['a fi','不定式'],['sunt','第一人称单数或第三人称复数'],['ești','第二人称单数'],
 ['este','第三人称单数'],['suntem','第一人称复数'],['sunteți','第二人称复数']
]);
function conjugation(lang,q){
 if(lang!=='ro'||!forms.has(q))return null;
 const tense=q==='a fi'?'不定式':'直陈式现在时 · '+forms.get(q);
 return {lang,term:q,meaning:'是',detail:'a fi · '+tense+'\neu sunt · tu ești · el/ea este · noi suntem · voi sunteți · ei/ele sunt'};
}
const favKey='ld.lookup.favorites.1';
const key=r=>JSON.stringify([r.lang,fold(r.term)]);
const subjects={math:'数学',ai:'人工智能',chem:'化学',ro:'罗马尼亚语'};
const node=(tag,text,cls)=>{
 const n=document.createElement(tag);
 if(text!=null)n.textContent=text;
 if(cls)n.className=cls;
 return n;
};
const button=(label,action,cls='')=>{
 const b=node('button',label,cls);b.type='button';b.onclick=action;return b;
};
function readFavorites(){
 try{return new Map(JSON.parse(localStorage.getItem(favKey)||'[]'))}catch{return new Map()}
}
export function indexLesson(l){
 const rows=[];
 const add=(type,text,fields={})=>{
  if(typeof text!=='string'||!text.trim())return;
  const value=text.normalize('NFC').trim();
  rows.push({id:l.id,title:l.title,lang:l.lang,type,value,search:fold(value),...fields});
 };
 add('课程',[l.title,l.subtitle].filter(Boolean).join(' · '));
 for(const v of l.vocab||[])if(typeof v.term==='string'){
  const {term,meaning,detail}=v;
  add('词条',[term,meaning,detail].filter(Boolean).join(' · '),{term,meaning,detail});
 }
 for(const d of l.dialogue||[])add('例句',[d.text,d.translation].filter(Boolean).join(' · '),{anchor:d.text});
 // Include teaching blocks even when the transcript omits an example.
 function section(value,depth=0){
  if(depth>6)return;
  if(typeof value==='string'){add('讲解',value);return}
  if(Array.isArray(value)){for(const v of value)section(v,depth+1);return}
  if(value&&typeof value==='object')for(const [k,v] of Object.entries(value)){
   if(!/^(id|url|src|svg|html|audio|type|className|style|lang|kind)$/i.test(k))section(v,depth+1);
  }
 }
 for(const k of ['grammar','richSections','pronounce','steps','examples','concepts'])section(l[k]);
 const seen=new Set();
 for(const text of [l.sourceContent,l.sourceRaw])if(typeof text==='string'){
  for(const line of text.split(/\r?\n/)){
   const k=fold(line);
   if(!k||seen.has(k))continue;
   seen.add(k);add('正文',line);
  }
 }
 return rows;
}
function hits(rows,q,lang){
 const needle=fold(q);
 if(!needle)return [];
 const out=[],seen=new Set();
 for(const r of rows){
  if(lang&&lang!==r.lang)continue;
  const i=r.search.indexOf(needle);
  if(i<0)continue;
  const score=fold(r.term)===needle?0:r.type==='词条'?1:r.type==='课程'?2:r.type==='例句'?3:4;
  const id=JSON.stringify([r.id,r.type,r.search]);
  if(seen.has(id))continue;
  seen.add(id);
  out.push({...r,score,at:i});
 }
 return out.sort((a,b)=>a.score-b.score);
}
function wordAt(x,y,view,lang){
 const selection=window.getSelection();
 if(selection?.rangeCount&&!selection.isCollapsed&&view.contains(selection.anchorNode)&&view.contains(selection.focusNode)){
  const range=selection.getRangeAt(0);
  if([...range.getClientRects()].some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))
   return selection.toString().trim().slice(0,120);
 }
 const pos=document.caretPositionFromPoint?.(x,y),range=pos?null:document.caretRangeFromPoint?.(x,y);
 const n=pos?.offsetNode??range?.startContainer,i=pos?.offset??range?.startOffset;
 if(n?.nodeType!==3||!view.contains(n))return '';
 const text=n.data;
 if(n.parentElement.matches('.word'))return n.parentElement.textContent.trim().slice(0,120);
 if(Intl.Segmenter&&typeof Intl.Segmenter.prototype.segment==='function'){
  const segs=new Intl.Segmenter(({math:'zh',ai:'zh',chem:'zh'})[lang]||'und',{granularity:'word'}).segment(text);
  const here=segs.containing?.(i);
  const s=here?.isWordLike?here:i>0?segs.containing?.(i-1):null;
  if(s?.isWordLike)return s.segment;
 }
 return [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].find(m=>m.index<=i&&i<=m.index+m[0].length)?.[0]||'';
}
function longPress(view,lang,open){
 let hold;
 function cancel(){clearTimeout(hold?.timer);hold=null}
 view.addEventListener('pointerdown',e=>{
  if(hold){cancel();return}
  if(!e.isPrimary||e.button!==0||e.target.closest('button,input,textarea,select,a,summary,svg,canvas,.ldr-toolbar,.ldr-rail,.ldr-footer,.ld-tex,.math-formula,[contenteditable]'))return;
  const {clientX:x,clientY:y}=e;
  hold={x,y,timer:setTimeout(()=>{
   cancel();
   if(!view.isConnected||document.querySelector('dialog[open]'))return;
   const word=wordAt(x,y,view,lang);
   if(word){window.getSelection()?.removeAllRanges();open(word,lang)}
  },440)};
 });
 view.addEventListener('pointermove',e=>{
  if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>8)cancel();
 });
 for(const event of ['pointerup','pointercancel','pointerleave'])view.addEventListener(event,cancel);
}
function texts(view){
 const walker=document.createTreeWalker(view,NodeFilter.SHOW_TEXT);
 const list=[];
 while(walker.nextNode()){
  const n=walker.currentNode;
  if(n.data.trim()&&!n.parentElement.closest('button,select,script,style,svg,.ldr-toolbar,.ldr-rail,.ldr-footer,.ldr-continuation'))list.push(n);
 }
 return list;
}
function snapshot(view,id){
 const bar=view.querySelector('.ldr-toolbar')?.getBoundingClientRect();
 const edge=bar&&bar.top<innerHeight/3?bar.bottom+8:0;
 const list=texts(view);
 let best=null;
 for(const n of list){
  const r=document.createRange();r.selectNodeContents(n);
  const rect=r.getBoundingClientRect();
  if(!rect.height||rect.bottom<edge||rect.top>innerHeight||n.parentElement.closest('[inert]'))continue;
  const quote=fold(n.data);
  best={quote,occ:list.filter(t=>fold(t.data)===quote).indexOf(n),y:rect.top};
  break;
 }
 return {id,best,scroll:scrollY,page:view.querySelector('[data-reader-page=current]')?.dataset.key,
  opened:[...view.querySelectorAll('details')].map(d=>d.open)};
}
function reveal(view,target,notify){
 const list=texts(view);
 let n,start=0,len=0;
 if(target.opened){
  view.querySelectorAll('details').forEach((d,i)=>d.open=!!target.opened[i]);
  const a=target.best;
  if(a)n=list.filter(t=>fold(t.data)===a.quote)[a.occ];
 }else{
  const query=fold(target.term||target.anchor||target.query);
  const context=fold(target.anchor||target.value);
  const related=context&&list.find(t=>fold(t.data).includes(context));
  const exact=related||list.find(t=>fold(t.data)===query);
  n=exact||list.find(t=>fold(t.data).includes(query))||list.find(t=>fold(t.data).includes(fold(target.query)));
  if(n){
   const text=n.data.toLowerCase();
   const from=related?Math.max(0,text.indexOf(context)):0;
   start=text.indexOf(query,from);len=query.length;
   if(start<0){start=text.indexOf(fold(target.query));len=fold(target.query).length}
   if(start<0){start=0;len=n.length}
  }
 }
 for(let p=n?.parentElement;p&&p!==view;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
 const page=n?.parentElement.closest('.ldr-page')?.dataset.key??target.page;
 const first=view.querySelector('.ldr-page')?.dataset.key;
 view.lookupPage?.(page??first);
 let top=target.opened?target.scroll:0;
 if(n){
  const range=document.createRange();range.selectNodeContents(n);
  if(!target.opened){
   start=Math.min(start,n.length);
   range.setStart(n,start);range.setEnd(n,Math.min(n.length,start+len));
   if(globalThis.CSS?.highlights)CSS.highlights.set('ld-hit',new Highlight(range));
  }
  const bar=view.querySelector('.ldr-toolbar');
  const offset=bar?bar.offsetHeight+(parseFloat(getComputedStyle(bar).top)||0)+20:100;
  top=scrollY+range.getBoundingClientRect().top-(target.opened?target.best.y:offset);
 }else if(!target.opened||target.best){
  view.lookupPage?.(first);top=0;notify('原段落已变化，已返回课程开头');
 }
 window.scrollTo({top:Math.max(0,top),behavior:'instant'});
}
export function createLookup(api){
 const modal=node('dialog');modal.id='ld-lookup';modal.setAttribute('aria-label','离线全局检索');
 const field=node('input');field.type='search';field.placeholder='搜索词语、概念、例句或正文';field.maxLength=120;
 field.setAttribute('aria-label','检索内容');
 const scope=node('select');scope.setAttribute('aria-label','语言或学科');
 const note=node('small');note.setAttribute('role','status');
 const list=node('div',null,'lk-list');
 const favorites=readFavorites();
 let saved=false,cache,rows=[],pending,stack=[],generation=0,limit=30;
 const name=lang=>subjects[lang]||api.name(lang);
 const head=node('div',null,'lk-row'),filters=node('div',null,'lk-row');
 const fav=button('我的收藏',()=>{saved=!saved;refresh()});
 head.append(node('strong','全局检索'),node('small','本机离线'),button('关闭',()=>modal.close()));
 filters.append(scope,fav);
 modal.append(head,field,filters,note,list);
 document.body.append(modal);
 modal.addEventListener('close',()=>{if(!modal.open)generation++});
 function card(r){
  const box=node('article'),actions=node('div',null,'lk-row');
  const fi=conjugation(r.lang,fold(r.term));
  const term=r.term;
  const meaning=r.meaning||fi?.meaning||'';
  const info=node('small',[name(r.lang),r.title||'内置词典',r.type].filter(Boolean).join(' · '));
  box.append(info);
  if(term){
   const title=node('strong',term);title.dir='auto';box.append(title,node('p',meaning||'本机未收录释义'));
   if(fi)box.append(node('p',fi.detail));
   if(r.detail&&r.detail!==fi?.detail)box.append(node('p',String(r.detail).slice(0,500)));
   if(api.canSay?api.canSay(term,r.lang):!['chem','math','ai'].includes(r.lang))actions.append(button('朗读',()=>api.say(term,r.lang)));
   const id=key(r);
   actions.append(button(favorites.has(id)?'取消收藏':'收藏',()=>{
    const next=new Map(favorites);
    if(next.has(id))next.delete(id);
    else next.set(id,{lang:r.lang,term,meaning,detail:r.detail,id:r.id,title:r.title,type:'词条'});
    try{localStorage.setItem(favKey,JSON.stringify([...next]))}catch{note.textContent='本机空间不足，未保存';return}
    favorites.clear();for(const [k,v] of next)favorites.set(k,v);
    paint();
   }));
   if(meaning){
    const b=button(api.has(r.lang,term)?'已制卡':'加入复习',async()=>{
     b.disabled=true;
     try{await api.add(r.lang,term,meaning,[fi?.detail,r.detail].filter((d,i,a)=>d&&a.indexOf(d)===i).join('\n'));paint()}
     catch{b.disabled=false;note.textContent='保存失败或正在同步，请稍后重试'}
    });
    b.disabled=api.has(r.lang,term);actions.append(b);
   }
  }else{
   const value=r.value.replace(/\s+/gu,' '),i=Math.max(0,r.at-32);
   const p=node('p',i?'…':'');p.dir='auto';
   p.append(value.slice(i,r.at),node('mark',value.slice(r.at,r.at+fold(field.value).length)),value.slice(r.at+fold(field.value).length,r.at+145),value.length>r.at+145?'…':'');box.append(p);
  }
  if(r.id)actions.append(button('定位原文',()=>go({...r,query:field.value.trim()}),'lk-primary'));
  box.append(actions);return box;
 }
 function paint(){
  const q=fold(field.value),lang=scope.value;
  fav.setAttribute('aria-pressed',String(saved));
  list.replaceChildren();
  const results=saved?[...favorites.values()].filter(r=>(!lang||lang===r.lang)&&fold([r.term,r.meaning].join(' ')).includes(q)):hits(rows,q,lang);
  const fi=conjugation(lang||'ro',q);
  if(!saved&&fi&&!results.some(r=>r.lang==='ro'&&fold(r.term)===q))
   results.unshift({...fi,lang:'ro',type:'词条'});
  note.textContent=!q&&!saved?'长按课文查词，或输入关键词搜索本机课程':results.length?'找到 '+results.length+' 条'+(saved?' · 收藏仅保存在本机':''):saved?'没有匹配的收藏':'本机暂无匹配，试试切换到全部学科';
  for(const r of results.slice(0,limit))list.append(card(r));
  if(results.length>limit)list.append(button('显示更多',()=>{const y=list.scrollTop;limit+=30;paint();list.scrollTop=y}));
 }
 function refresh(){limit=30;paint();list.scrollTop=0}
 field.oninput=scope.onchange=refresh;
 async function open(q='',lang=''){
  if(modal.open||api.busy())return;
  const token=++generation,source=api.catalog();
  field.value=q;saved=false;
  scope.replaceChildren(new Option('全部学科',''));
  for(const code of new Set(['ro',...source.visible.map(l=>l.lang)]))scope.add(new Option(name(code),code));
  scope.value=lang;
  if(cache!==source.version){rows=[];cache=null}
  modal.showModal();refresh();
  if(q)field.blur();else field.focus();
  if(cache===source.version)return;
  try{
   const index=[];
   for(let i=0;i<source.visible.length;i+=8){
    const batch=await Promise.all(source.visible.slice(i,i+8).map(l=>api.load(l.id)));
    if(token!==generation||!modal.open)return;
    for(const lesson of batch)if(lesson)index.push(...indexLesson(lesson));
    note.textContent='正在索引本机课程 · '+Math.min(i+8,source.visible.length)+' / '+source.visible.length;
   }
   rows=index;cache=source.version;refresh();
  }catch{if(token===generation)note.textContent='本机课程读取失败，请关闭后重试'}
 }
 function go(target){
  if(api.busy())return;
  if(!api.catalog().visible.some(r=>r.id===target.id)){note.textContent='该课程已不在本机，收藏仍保留';return}
  const {id,view}=api.current();
  if(view&&id){stack.push(snapshot(view,id));if(stack.length>20)stack.shift()}
  modal.close();pending=target;
  if(id===target.id&&view)mount(view.parentElement,'lesson',api.current().lesson);
  else api.navigate(target.id);
 }
 function back(){
  if(!stack.length)return false;
  if(api.busy())return true;
  const target=stack.pop();
  pending=target;
  const {id,view,lesson}=api.current();
  if(id===target.id&&view)mount(view.parentElement,'lesson',lesson);
  else api.navigate(target.id);
  return true;
 }
 function mount(content,page,lesson){
  CSS.highlights?.delete('ld-hit');
  if(page!=='lesson'){stack=[];pending=null}
  if(page==='home'||page==='library'){
   content.prepend(button('全局检索  ·  词典与正文',()=>open(),'btn secondary lk-entry'));return;
  }
  if(page!=='lesson'||!lesson)return;
  const view=content.querySelector('.lessonview');if(!view)return;
  const bar=view.querySelector('.ldr-toolbar')||view;
  const atlasButton=bar.querySelector('.lk-tools [data-atlas-open]');
  bar.querySelector('.lk-tools')?.remove();
  const tools=node('div',null,'lk-tools');
  tools.append(button('查词',()=>open(),'ldr-mode'));
  if(stack.length)tools.append(button('返回原段',back,'ldr-mode'));
  if(atlasButton)tools.append(atlasButton);
  if(bar===view)view.prepend(tools);else bar.append(tools);
  if(!view.dataset.lookup){view.dataset.lookup='1';longPress(view,lesson.lang,open)}
  const target=pending;pending=null;
  if(target?.id===lesson.id)requestAnimationFrame(()=>{if(view.isConnected)reveal(view,target,api.notify)});
 }
 return {mount,back,go};
}
