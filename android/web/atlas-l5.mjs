import {studyClock,dayKey,aggregate,needsMatrix,prerequisite,concepts} from './study-l5.mjs';
import {recall,DAY} from './review-l3.mjs';
const languages={ro:'罗马尼亚语',en:'英语',ja:'日语',fr:'法语',de:'德语',ko:'韩语',he:'希伯来语'};
const labels={...languages,math:'数学',ai:'人工智能',chem:'化学'};
const name=code=>labels[code]||code;
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cut=(s,n)=>Array.from(s||'').length<=n?s:Array.from(s).slice(0,n-1).join('')+'…';
const duration=ms=>ms>=3600000?Math.floor(ms/3600000)+' 时 '+Math.floor(ms/60000)%60+' 分':ms>=60000?Math.floor(ms/60000)+' 分':Math.floor(ms/1000)+' 秒';
const pct=(n,total)=>total?Math.round(100*n/total)+'%':'—';
const svg=(w,h,title,body)=>`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">${body}</svg>`;
const action=(key,text,opts='')=>`<button type="button" data-l5="${key}" ${opts}>${esc(text)}</button>`;
const tally=(rows,state)=>rows.filter(l=>state.completed[l.id]).length;
function radar(rows,state){
 const names=Object.keys(languages);
 const point=(i,r)=>[155+Math.sin(i*Math.PI*2/7)*r,120-Math.cos(i*Math.PI*2/7)*r];
 const poly=r=>names.map((_,i)=>point(i,r)).join(' ');
 let grid=[20,40,60,80].map(r=>`<polygon points="${poly(r)}" class="gridline"/>`).join('');
 const dots=names.map((lang,i)=>{
  const group=rows.filter(r=>r.lang===lang),n=tally(group,state);
  const [x,y]=point(i,109),[u,v]=point(i,80);
  grid+=`<path d="M155 120 L${u} ${v}" class="gridline"/><text x="${x}" y="${y}">${name(lang)}<tspan x="${x}" dy="13">${group.length?n+'/'+group.length:'暂无'}</tspan></text>`;
  return point(i,group.length?80*n/group.length:0);
 });
 return svg(310,240,'七语正式课程完成率',grid+`<polygon points="${dots.join(' ')}" class="area"/>`+dots.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`).join(''));
}
function forecast(cards,now){
 const learned=cards.filter(c=>c.fsrs6?.stability>0&&c.lastReviewed);
 if(!learned.length)return '<p>首次评分后显示预计记忆曲线。</p>';
 const probs=Array.from({length:31},(_,d)=>learned.reduce((sum,c)=>sum+recall(c.fsrs6.stability,(now-c.lastReviewed)/DAY+d),0)/learned.length);
 const line=probs.map((p,d)=>[12+d*9.5,110-p*100]).join(' ');
 return svg(310,125,'未来 30 天不再复习时的平均预计记忆概率',`<path d="M12 10h285 M12 60h285 M12 110h285" class="gridline"/><polygon class="area" points="12,110 ${line} 297,110"/>`)+
 '<div class="s5-row">'+[0,7,30].map(d=>`<span>${d?d+' 天后':'现在'} · ${pct(probs[d],1)}</span>`).join('')+'</div><small>基于 '+learned.length+' 张已评分卡，假定此后不再复习。</small>';
}
function stats(rows,state,log,hour,selected){
 const now=Date.now(),today=dayKey(now,hour),{days,hours}=aggregate(log.spans,state,hour,now);
 const formal=rows.filter(l=>l.track!=='extension'&&l.kind!=='review'&&l.resourceType!=='review');
 const dates=Array.from({length:28},(_,i)=>dayKey(now,hour,i-27));
 const key=dates.includes(selected)?selected:today;
 const read=k=>days.get(k)||{ms:0,errors:0,completed:0,reviews:0};
 const r=read(key);
 const cell=(label,v)=>`<div><small>${label}</small><strong>${v}</strong></div>`;
 const heat=dates.map(k=>{
  const v=read(k).ms,level=v===0?0:v<600000?1:v<1800000?2:v<3600000?3:4;
  return action('date',String(+k.slice(-2)),`data-key="${k}" data-level="${level}" aria-pressed="${key===k}" aria-label="${k} · ${duration(v)}"`);
 }).join('');
 const recent=dates.slice(-7),max=Math.max(1,...recent.flatMap(k=>[read(k).reviews,read(k).errors]));
 const bars=recent.map(k=>{
  const a=read(k);
  return `<div><small>${a.reviews}/${a.errors}</small><div class="s5-pair"><i style="height:${a.reviews*100/max}%"></i><i style="height:${a.errors*100/max}%"></i></div><small>${k.slice(5)}</small></div>`;
 }).join('');
 const groups=Array.from({length:6},(_,i)=>hours.slice(4*i,4*i+4).reduce((a,b)=>a+b,0));
 return `<div class="s5-row"><strong>${key===today?'今天 · ':''}${key}</strong><label>换日 <select aria-label="换日时间" id="s5-day"><option value="0">00:00</option><option value="7" ${hour===7?'selected':''}>07:00</option></select></label></div>
 ${log.failed?'<p role="alert">本机计时存储异常，时长可能不完整。</p>':''}
 <div class="s5-kpi">${cell('学习时长',duration(r.ms))}${cell('完成课程',r.completed+' 节')}${cell('复习评分',r.reviews+' 次')}${cell('答错',r.errors+' 次')}</div>
 <section><h3>近 28 个学习日</h3><div class="s5-heat">${heat}</div><small>点日期看详情 · 颜色越深，学习越久。换日仅影响统计。</small></section>
 <section><h3>近 7 日 · 复习 / 答错</h3><div class="s5-bars">${bars}</div><small>每列左侧为评分次数，右侧为错答次数。</small></section>
 <section><h3>正式课程 · ${pct(tally(formal,state),formal.length)}</h3><p>已完成 ${tally(formal,state)} / ${formal.length} 节</p>
 ${radar(formal,state)}
 <div class="s5-row">${['math','ai','chem'].map(lang=>{const group=formal.filter(l=>l.lang===lang);return '<span>'+name(lang)+' · '+(group.length?tally(group,state)+'/'+group.length:'暂无')+'</span>'}).join('')}</div></section>
 <section><h3>FSRS 记忆曲线</h3>${forecast(state.flashcards||[],now)}</section>
 <section><h3>累计学习时段</h3>${groups.map((v,i)=>`<div class="s5-slot"><span>${String(i*4).padStart(2,'0')}–${String(i*4+4).padStart(2,'0')} 时</span><meter min="0" max="${Math.max(1,...groups)}" value="${v}"></meter><span>${duration(v)}</span></div>`).join('')}</section>
 <small>时长来自本机前台阅读和复习，90 秒无操作会暂停。错题按本机错答时间计，旧题仅纳入保留的时间。课程和评分来自当前学习档案。所有日期按设备当地时间计算。</small>`;
}
function graph(group,l,terms,termStart,state,zoom){
 const index=group.findIndex(x=>x.id===l.id);
 const first=Math.max(0,Math.min(index-1,group.length-3));
 const courses=group.slice(first,first+3);
 const position=[0,1,2];
 if(courses.length===3){
  const mid=index-first;
  [position[mid],position[1]]=[1,mid];
 }
 const left=i=>170+(position[i]-(courses.length-1)/2)*112;
 const x=left(index-first);
 const shown=terms.slice(termStart,termStart+4);
 const cx=i=>i%2===0?92:248,cy=i=>230+Math.floor(i/2)*60;
 const byId=new Map(state.flashcards.map(c=>[c.id,c]));
 const dots=Array.from({length:66},(_,i)=>`<circle cx="${(i*67+21)%340}" cy="${(i*i*11+33)%320}" r="${i%5===0?1.2:.65}" opacity=".${i%6+2}"/>`).join('');
 const path=(x1,y1,x2,y2)=>`<path d="M${x1} ${y1} C${x1} ${(y1+y2)/2} ${x2} ${(y1+y2)/2} ${x2} ${y2}"/>`;
 const links=courses.map((_,i)=>path(170,45,left(i),137)).join('')+shown.map((_,i)=>path(x,145,cx(i),cy(i))).join('');
 const star=(k,i,X,Y,title,sub,css)=>`<button type="button" data-l5="${k}" data-i="${i}" class="s5-node ${css}" style="left:${X/3.4}%;top:${Y/3.3}%" aria-label="${esc(title+' · '+sub)}"><b>${esc(cut(title,k==='term'?9:6))}</b><small>${esc(sub)}</small></button>`;
 return `<div class="s5-pan"><div class="s5-space" style="width:${zoom}%">
 ${svg(340,330,'星图连线',`<g fill="white">${dots}</g><g stroke="#9ce4ff" stroke-width="1.4" fill="none">${links}</g>`)}
 ${star('subject',0,170,45,name(l.lang),tally(group,state)+' / '+group.length,'s5-root')}
 ${courses.map((c,i)=>star('course',first+i,left(i),137,c.title,(state.completed[c.id]?'✓ 完成':'未完成'),(index===first+i?'s5-active ':'')+(state.completed[c.id]?'s5-done':''))).join('')}
 ${shown.map((term,i)=>{
  const card=byId.get(l.lang+':'+term.normalize('NFC'));
  const probability=card?.fsrs6?.stability?recall(card.fsrs6.stability,(Date.now()-card.lastReviewed)/DAY):null;
  const status=probability!==null?(probability<.9?'待巩固 ':'预计记得 ')+pct(probability,1):card?.lastReviewed?'✓ 已复习':card?'已制卡':'定位原文';
  return star('term',termStart+i,cx(i),cy(i),term,status,'s5-concept'+(probability!==null&&probability<.9?' s5-weak':card?.lastReviewed?' s5-done':''));
 }).join('')}
 ${shown.length?'':'<span class="s5-empty">本课暂无概念词条</span>'}</div></div>`;
}
export function createAtlas(api){
 const clock=studyClock();
 let dialog,body,mode,token=0,lang,id,zoom=100,offset=0,asList=false,selected='',hour=0,terms=[],group=[],target=null;
 try{if(localStorage.getItem('ld.dayStart')==='7')hour=7}catch{}
 function close(){if(dialog?.open)dialog.close();token++;clock.cover(false)}
 function visit(l,term){
  if(!l||api.busy())return;
  close();api.jump({id:l.id,query:term||l.title,term:term||l.title});
 }
 function init(){
  if(dialog)return;
  dialog=document.createElement('dialog');dialog.id='ld-atlas';dialog.setAttribute('aria-label','知识星图与学习统计');
  dialog.innerHTML=`<header>${action('map','知识星图')}${action('stats','学习统计')}${action('close','关闭')}</header><div class="s5-body"></div>`;
  body=dialog.lastElementChild;document.body.append(dialog);
  dialog.onclose=()=>{if(!dialog.open){token++;clock.cover(false)}};
  dialog.onchange=e=>{
   const v=e.target.value;
   if(e.target.id==='s5-day'){hour=+v;selected='';try{localStorage.setItem('ld.dayStart',v)}catch{api.toast('换日设置未保存')}draw();return}
   if(e.target.id==='s5-lang'){lang=v;id=null}else if(e.target.id==='s5-lesson')id=v;else return;
   offset=0;draw();
  };
  dialog.onclick=e=>{
   const b=e.target.closest('[data-l5]');if(!b)return;
   const k=b.dataset.l5,i=+b.dataset.i;
   if(k==='close')return close();
   if(k==='term')return visit(group.find(c=>c.id===id),terms[i]);
   if(k==='course')return visit(group[i]);
   if(k==='prereq')return visit(target,target.term);
   if(k==='subject')asList=true;
   if(k==='map'||k==='stats'){mode=k;body.scrollTop=0}
   if(k==='date')selected=b.dataset.key;
   if(k==='list')asList=!asList;
   if(k==='plus'||k==='minus')zoom=Math.min(200,Math.max(100,zoom+(k==='plus'?25:-25)));
   if(k==='next'||k==='prev')offset+=k==='next'?4:-4;
   if(k==='focus'){id=group[i].id;offset=0;asList=false}
   draw();
  };
 }
 async function draw(){
  const ticket=++token,current=()=>ticket===token&&dialog.open;
  for(const b of dialog.querySelectorAll('header button'))if(b.dataset.l5!=='close')b.setAttribute('aria-pressed',String(b.dataset.l5===mode));
  const rows=api.rows(),state=api.state();
  try{
   if(mode==='stats'){
    const log=await clock.read();if(current())body.innerHTML=stats(rows,state,log,hour,selected);return;
   }
   if(!rows.length){body.textContent='本机还没有课程。同步或导入后即可查看星图。';return}
   const langs=[...new Set(rows.map(l=>l.lang))];
   if(!langs.includes(lang))lang=langs[0];
   const list=rows.filter(l=>l.lang===lang);
   const focus=list.find(l=>l.id===id)||list.find(l=>!state.completed[l.id])||list[0];
   const lesson=await api.load(focus.id);
   if(!current())return;
   if(!lesson)throw Error('未找到课程');
   const link=needsMatrix(lesson)?await prerequisite(rows,api.load,()=>!current()):null;
   if(!current())return;
   group=list;id=focus.id;terms=concepts(lesson);target=link;
   if(offset>=terms.length||offset<0)offset=0;
   const option=(v,t,on)=>`<option value="${esc(v)}" ${on?'selected':''}>${esc(t)}</option>`;
   const controls=`<div class="s5-pick"><select id="s5-lang" aria-label="学科">${langs.map(v=>option(v,name(v),v===lang)).join('')}</select><select id="s5-lesson" aria-label="中心课程">${list.map(c=>option(c.id,(state.completed[c.id]?'✓ ':'')+c.title,c.id===id)).join('')}</select></div>`;
   const branch=link?`<aside><small>前置知识 · 数学</small>${action('prereq','矩阵乘法 ↗')}<p>${esc(link.title)}</p></aside>`:needsMatrix(lesson)?'<aside>前置知识 · 矩阵乘法<p>本机暂无匹配数学课，同步后再查看。</p></aside>':'';
   const items=!asList?'':list.map((l,i)=>`<section>${action('course',(state.completed[l.id]?'✓ 已完成 · ':'未完成 · ')+l.title,'data-i="'+i+'"')}${l.id===id?'<div class="s5-terms">'+(terms.map((t,j)=>action('term',t,'data-i="'+j+'"')).join('')||'暂无词条')+'</div>':action('focus','查看概念','data-i="'+i+'"')}</section>`).join('');
   const pager=terms.length>4?`<div class="s5-row">${action('prev','上一组',offset?'':'disabled')}${offset+1}–${Math.min(terms.length,offset+4)} / ${terms.length}${action('next','下一组',offset+4>=terms.length?'disabled':'')}</div>`:'';
   body.innerHTML=controls+`<div class="s5-row">${action('list',asList?'切换星图':'课程列表')}${asList?'':action('minus','−','aria-label="缩小"')+zoom+'%'+action('plus','＋','aria-label="放大"')}</div>`+
    branch+(asList?items:graph(group,lesson,terms,offset,state,zoom)+pager+'<small>选择中心课程展开概念，点击课程或概念打开原文。放大后可拖动查看。</small>');
  }catch{if(current())body.textContent='读取本机数据失败，请关闭后重试。'}
 }
 function open(tab,lesson){
  if(api.busy())return;
  init();mode=tab;selected='';offset=0;zoom=100;asList=false;
  if(lesson){lang=lesson.lang;id=lesson.id}
  clock.cover(true);body.textContent='正在读取本机记录…';dialog.showModal();body.scrollTop=0;draw();
 }
 function mount(content,page,lesson){
  clock.mount(page==='cards'||(page==='lesson'&&!!lesson));
  const make=(title,tab,cls)=>{
   const b=document.createElement('button');b.className=cls;b.textContent=title;b.type='button';
   b.onclick=()=>open(tab,lesson);return b;
  };
  if(page==='home'||page==='library'){
   const row=document.createElement('div');row.className='s5-entry';
   row.append(make('知识星图','map','btn secondary'),make('学习统计','stats','btn secondary'));
   content.querySelector('.lk-entry')?.after(row);
  }
  if(page==='lesson'&&lesson){
   const tools=content.querySelector('.lk-tools');
   if(tools&&!tools.querySelector('[data-atlas-open]')){
    const b=make('星图','map','ldr-mode');b.dataset.atlasOpen='';tools.append(b);
   }
  }
 }
 return {mount};
}
