import {quizItems,gradeLessonQuiz,quizProgress,recoverCompletion,recordQuizAttempt,mergeAnswerRecords,subjectProgress,progressBar,lessonStatus,completionHeader} from './learning-progress-241.js';
import {inspirationHtml,dismissToday} from './daily-inspiration-241.js';
import {MATH_MODULES,mathModule,moduleNumber,moduleProgress,independentMath} from './math-modules-240.js';
import {readMathModulePublished} from './math-module-publication-240.js';
import {readAiPublished} from './ai-publication-239.js';
import {readChemPublished} from './chem-publication-235.js';
import {chemistryBody,selectedChem} from './chemistry-235.js';
import {mountFormulaTypesetting,renderMathText,renderFormulaField} from './math-typeset-12.js';
import {mountReader,disposeReader} from './dual-reader-234.js';
import {createForegroundSync} from './foreground-sync-204.js';
import {loadRecent,saveRecent,seedRecent,recordRecent,recentRows} from './recent-courses-202.js';
import {renderIllustrations} from './lesson-illustrations-20.js';
import {speakVoice,bindVoiceSettings} from './voice-settings-233.js';
import {mountMathLabs} from './math-labs-21.js';
import {mountPronunciation,stopInteractiveAudio,disposePronunciation} from './pronunciation-233.js';
import {renderKoreanSyllables} from './korean-syllables-235.js';
import {renderGrammar} from './grammar-panel-201.js';
import {renderReading,renderArchive} from './reading-layout.js';
import {LANGUAGE_META} from './lessons.js?v=aero8';
import {isChatOriginal,originalCatalog,vocabularyEntries,courseKey} from './course-policy.js';
import {richSectionsFor,renderRichSentences,renderRichPronunciation} from './rich-sections.js';
import {loadState,saveState,normalizeState,emptyState,dateLocal,rotationLanguage,nextLesson,makeCard,dueCards,reviewCard,validateLesson,htmlSafe as e,STORAGE_KEY,DRIVE_CONFIG_KEY,SYNC_KEY as LEGACY_SYNC_KEY} from './engine.js?v=aero8';
import * as drive from './drive-v2-204.js';
import {BASE_MANIFEST_ID,readPublished,checkConflict} from './publication-pub4.js';
import {openLocalStore,visibleCatalog,equal} from './storage-v2.js';
import {migrateCloudV2,loadVerifiedManifest,readSubject} from './cloud-v2.js';
import {initQueue,queueItems,enqueueLessons,pendingCount,queueExport,flushLessonQueue} from './publish-queue-chem235.js';

let store=null,catalogRows=[],activeLesson=null,lessonLoad=0,listLimit=50,syncBusy=false,importing=false,v2Report=null;
let selectedMathModule='all',retakeQuiz=false,answerSaving=false,lastHomeDay='',hiddenBannerDay='';
let state=emptyState(),page='home',selectedLanguage='all',lessonId=null,cardRevealed=false,quizInput='',questionResult=null,activeQuizIndex=0,quizResults={},timer=null,connected=false;
let authConfig=JSON.parse(localStorage.getItem(DRIVE_CONFIG_KEY)||'{}');
const AUTO_SYNC_KEY='linguadesk_foreground_sync_v1';
let autoSyncEnabled=false, syncNotice='';
try{autoSyncEnabled=localStorage.getItem(AUTO_SYNC_KEY)==='1';}catch{}
let publicationReadDraft=null, focusAfterSync=false;
const warmGoogle=()=>void drive.prepareAuthorization().catch(()=>{});

const SYNC_KEY='linguadesk_sync_v2_preview';
let syncMeta=JSON.parse(localStorage.getItem(SYNC_KEY)||'{}');
let recentBatch=loadRecent(localStorage),recentExpanded=false;
function notePulled(rows){const next=recordRecent(recentBatch,rows);if(next!==recentBatch){recentBatch=saveRecent(localStorage,next);recentExpanded=false;}}
async function initRecent(){try{const visible=lessons();if(recentRows(recentBatch,visible).length)return;const ids=new Set(visible.map(l=>l.id));const next=seedRecent(null,(await store.fullState()).customLessons.filter(l=>ids.has(l.id)));if(next)recentBatch=saveRecent(localStorage,next);else recentBatch=null;}catch(err){console.warn('Latest courses display initialization:',err);}}
const $=id=>document.getElementById(id);
// App v1.3: the Google Drive target is pinned by ID, not selected by duplicated name.
// When the original chat lesson is archived, prefer it over the shorter bundled reconstruction.
const lessons=()=>visibleCatalog(catalogRows);
const snapshot=async()=>({app:'LinguaDesk',schemaVersion:1,catalogVersion:'1.2.0',state:await store.fullState(),lessonArchive:[]});
async function reloadLocal(){state=normalizeState({...await store.progress(),customLessons:[]});catalogRows=await store.summaries();
 // Recover only courses with actual saved correct answers; don't infer mastery from scroll position.
 const candidates=new Set(Object.keys(state.answers).filter(k=>state.answers[k]?.correct===true).map(k=>k.replace(/::\d+$/,'')));
 let recovered=false;for(const row of catalogRows){if(!state.completed[row.id]&&candidates.has(row.id)){const l=await store.getCourse(row.id);if(l&&recoverCompletion(state,l))recovered=true;}}
 if(recovered){state.updatedAt=Date.now();await store.saveProgress(state);}
 if(page==='lesson'&&lessonId){activeLesson=await store.getCourse(lessonId);resetQuiz(activeLesson);}}
function resetQuiz(l){retakeQuiz=false;quizResults={};questionResult=null;quizInput='';activeQuizIndex=l?Math.max(0,quizProgress(state,l).next):0;}
async function replaceLocal(next){await store.replaceState(next);await reloadLocal();}
const allSubjects=Object.keys(LANGUAGE_META);
const courseLabel=l=>independentMath(l)?mathModule(l).code+'-'+String(moduleNumber(l)).padStart(2,'0'):l.lang==="ai"?String(l.series||"AI01").toUpperCase()+"-"+String(l.number).padStart(2,"0"):l.lang==="chem"&&l.track==="extension"? "化学拓展 · "+String(l.series).toUpperCase()+"-"+String(l.extensionNumber).padStart(2,"0"):l.lang==="chem"?String(l.series||"CH01").toUpperCase()+"-"+String(l.number).padStart(2,"0"):l.resourceType==='review'||(l.lang==='math'&&l.track==='extension'&&/^review-/.test(l.series||''))?`关联复习 ${String(l.extensionNumber??'').padStart(2,'0')}`:l.track==='extension'?`课外拓展 ${String(l.extensionNumber??'').padStart(2,'0')}`:`第 ${l.number??'–'} 课`;
const getLesson=id=>activeLesson?.id===id?activeLesson:null;
const save=async()=>{state.updatedAt=Date.now();$('asidestatus').textContent='正在保存至数据库';try{await store.saveProgress(state);$('asidestatus').textContent='已保存到 IndexedDB';updateBadge()}catch(err){$('asidestatus').textContent='保存失败 · 请保留页面';await reloadLocal().catch(()=>{});questionResult=null;quizResults={};toast('本机保存失败：'+err.message);render();throw err}};
const toast=(msg)=>{const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('show'),3200)};
const langName=lang=>LANGUAGE_META[lang]?.label||lang;
const targetAttrs=lang=>`lang="${e(lang)}" dir="${lang==='he'?'rtl':'auto'}"`;
function updateBadge(){connected=drive.isAuthorized();const due=dueCards(state.flashcards).length;$('due-pill').textContent=due?String(due):'';$('sync-indicator').textContent=(connected?'已连接 Google Drive':'离线保存')+' · 2.4.1'+(pendingCount()?' · 待同步 '+pendingCount()+' 课':'');}
function badge(lang,other=''){return `<span class="tag">${e(langName(lang))}</span>${other?` <span class="tag gold">${e(other)}</span>`:''}`}
function createBackNavigation({history,standalone,apply,dismiss=()=>false,warn=()=>{}}){
  const key='linguaDeskBack1';
  const home={page:'home',lessonId:null};
  const valid=r=>r&&['home','library','cards','data','lesson'].includes(r.page)&&(r.page!=='lesson'||typeof r.lessonId==='string');
  const same=(a,b)=>a.page===b.page&&a.lessonId===b.lessonId;
  let stack=[home],current=home;
  const show=r=>{current=r;apply(r);};
  function init(){
    try{
      if(standalone){
        if(history.state?.[key]!=='guard'){
          history.replaceState({[key]:'base'},'');
          history.pushState({[key]:'guard'},'');
        }
      }else{
        history.replaceState({[key]:'route',route:home},'');
      }
    }catch(error){warn(error);}
  }
  function go(route){
    if(!valid(route)||same(current,route))return;
    if(standalone){
      if(route.page==='home')stack=[home];
      else{
        if(current.page==='lesson'&&route.page==='library')stack.pop();
        if(!same(stack[stack.length-1]||home,route))stack.push(route);
      }
    }else{
      try{history.pushState({[key]:'route',route},'');}catch(error){warn(error);}
    }
    show(route);
  }
  function onPop(event){
    const entry=event.state;
    if(!standalone){
      if(entry?.[key]==='route'&&valid(entry.route)&&!same(current,entry.route))show(entry.route);
      return;
    }
    if(entry?.[key]!=='base')return;
    // Traverse the existing guard rather than inserting entries after Back.
    // Chromium can mark freshly pushed entries skippable after a history traversal.
    try{history.forward();}catch(error){warn(error);}
    if(dismiss())return;
    if(stack.length>1){stack.pop();show(stack[stack.length-1]);}
    else if(!same(current,home))show(home);
  }
  return {init,go,onPop};
}
function showRoute(route){disposeReader();const version=++lessonLoad;page=route.page;lessonId=route.lessonId;activeLesson=null;resetQuiz(null);window.scrollTo({top:0,behavior:'instant'});render();if(page==='lesson'){store.getCourse(lessonId).then(l=>{if(version!==lessonLoad)return;resetQuiz(l);activeLesson=l;render();if(!l)toast('课程正文未找到')}).catch(err=>{if(version===lessonLoad)toast('课程读取失败：'+err.message)})}}
const backNavigation=createBackNavigation({
  history:window.history,
  standalone:window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
  apply:showRoute,
  dismiss:()=>{const dialogs=document.querySelectorAll('dialog[open]');const dialog=dialogs[dialogs.length-1];if(!dialog)return false;dialog.close();return true;},
  warn:err=>console.warn('LinguaDesk back navigation:',err)
});
function navigate(where){if(where==='data')warmGoogle();backNavigation.go({page:where,lessonId:null})}
function openLesson(id){backNavigation.go({page:'lesson',lessonId:id})}
function statusLabel(l){const label=lessonStatus(state,l);return '<span class="ld-mastery-label">'+(label==='已完成'?'✓ ':'')+e(label)+'</span>';}
function openLabel(l){const label=lessonStatus(state,l);return label==='已完成'?'复习课程 ↗':label==='学习中'?'继续学习 ↗':'开始学习 ↗';}
function lessonCard(l,desc=''){return `<article class="lesson-card"><div class="row">${badge(l.lang,l.kind==='review'?'历史回顾':l.lang==='math'?(mathModule(l)?.label||'数学专题'):l.lang==='chem'?'化学专题':l.lang==='ai'?'人工智能专题':'新课')}<span class="small muted">${l.minutes||8} 分钟</span></div><h3>${e(l.title)}</h3><p>${e(l.subtitle||'')}${desc?` · ${e(desc)}`:''}</p><div class="foot"><span class="small muted">${courseLabel(l)} · ${statusLabel(l)}</span><button class="btn secondary" data-open="${e(l.id)}">${openLabel(l)}</button></div></article>`}
function latestCourses(){
 const rows=recentRows(recentBatch,lessons()),total=rows.length;
 const stamp=recentBatch?.mode==='pulled'?new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(recentBatch.at)):'';
 const detail=recentBatch?.mode==='pulled'?'上次新增或更新 '+total+' 节 · '+stamp:'最近发布 · '+(rows[0]?.publicationDate||'')+' · '+total+' 节';
 const shown=recentExpanded?rows:rows.slice(0,6);
 return `<section aria-label="最新同步课程" style="margin-top:22px"><div class="row wrap"><h2 class="blocktitle">最新同步课程</h2>${total?`<span class="small muted">${e(detail)}</span>`:''}</div>${total?`<div class="grid2">${shown.map(l=>`<article class="lesson-card"><div class="row wrap">${badge(l.lang,recentBatch.mode==='pulled'?'新同步':'最近发布')}<span class="small muted">${e(l.publicationDate||'发布日期未记录')}</span></div><h3>${e(courseLabel(l))} · ${e(l.title)}</h3><p> ${e(l.subtitle||'')}</p><div class="foot"><span class="small muted">${e(l.minutes||8)} 分钟 · ${statusLabel(l)}</span><button class="btn secondary" data-open="${e(l.id)}">${openLabel(l)}</button></div></article>`).join('')}</div>${total>6?`<div class="controlrow" style="margin-top:10px"><button class="btn secondary" data-recent-expand="1" aria-expanded="${recentExpanded}">${recentExpanded?'收起':'展开全部 '+total+' 节'}</button></div>`:''}${recentBatch.mode==='published'?'<p class="small muted">升级前未保存拉取批次，暂按本机课程发布日期显示。</p>':''}`:'<div class="notice">尚无新课同步记录。拉取云端新课后，这里会显示实际新增的课程。</div>'}</section>`;
}
function home(){const rotating=rotationLanguage(state.settings),primary=nextLesson(lessons(),'ro',state.completed),secondary=nextLesson(lessons(),rotating,state.completed);
lastHomeDay=dateLocal();
const total=lessons().length,finished=lessons().filter(l=>state.completed[l.id]).length,due=dueCards(state.flashcards).length;
return `${hiddenBannerDay===lastHomeDay?'':inspirationHtml(localStorage)}
<div class="grid3" style="margin-top:18px"><div class="stat"><span class="small muted">已收录课程</span><strong>${lessons().length}</strong></div><div class="stat"><span class="small muted">已完成课程</span><strong>${finished}/${total}</strong>${progressBar(finished,total,'已完成课程 '+finished+'/'+total)}</div><div class="stat"><span class="small muted">待复习单词卡</span><strong>${due}</strong></div></div>
${latestCourses()}
<div class="row wrap"><h2 class="blocktitle">今天建议</h2><span class="small muted">待学罗语 + 本机语言推荐 · ${langName(rotating)}</span></div><div class="grid2">${primary?lessonCard(primary,'下一节待学罗语课程'):`<div class="notice"><strong>罗马尼亚语新课已完成</strong><br>课程库仍可反复复习。新课按七语轮换发布，连接云端后可同步。</div>`}${secondary?lessonCard(secondary,'当前轮换语言'):`<div class="notice"><strong>${langName(rotating)} 暂无未学新课</strong><br>可去课程库重温或导入新课。</div>`}</div>
<div class="row wrap"><h2 class="blocktitle">最近归档的聊天原课</h2><button class="btn ghost" data-page="library">打开全部课程 →</button></div><div class="gridlist">${lessons().slice(-6).reverse().map(l=>`<button class="shortcard" data-open="${e(l.id)}">${badge(l.lang,l.track==='extension'?'课外拓展':mathModule(l)?.label||'聊天原课')}<strong>${l.track==='extension'?'':courseLabel(l)+' · '}${e(l.title)}</strong><small>${e(l.subtitle)}</small>${statusLabel(l)}</button>`).join('')||'<div class="empty">尚无聊天原课，请从同步页面导入或恢复。</div>'}</div>
<div class="notice" style="margin-top:20px"><strong>课程来源：</strong>只收录具有聊天来源及原课文字的课程。内置示例和重编专题不再进入课库；历史答题及复习卡保持不变。</div>`}
function mathModuleNavigation(){
 const rows=lessons();
 return `<section class="panel" aria-label="数学模块"><style>.ld-math-module-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px}.ld-math-module-grid .shortcard{text-align:left;min-width:0;white-space:normal}.ld-math-module-grid .shortcard[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.ld-math-module-grid progress{accent-color:currentColor}</style><div class="row wrap"><h2 class="blocktitle">数学模块</h2><span class="small muted">三个模块独立进度 · 每日各一课</span></div><div class="ld-math-module-grid">${MATH_MODULES.map(m=>{const p=moduleProgress(rows,state.completed,m.id);return `<button class="shortcard ${selectedMathModule===m.id?'active':''}" data-math-module="${m.id}" aria-pressed="${selectedMathModule===m.id}"><strong>${e(m.label)}</strong><small>${e(m.description)}</small><progress value="${p.completed}" max="${m.total}" aria-label="已掌握 ${p.completed}/${m.total}" style="width:100%"></progress><small>已发布 ${p.published}/${m.total} · 已掌握 ${p.completed}</small></button>`}).join('')}</div><div class="filters"><button class="filter ${selectedMathModule==='all'?'active':''}" data-math-module="all">全部数学课程</button></div></section>`;
}
function subjectProgressPanel(){
 const rows=lessons().filter(l=>l.lang===selectedLanguage),p=subjectProgress(rows,state.completed);
 return '<section class="panel ld-subject-progress" aria-label="'+e(langName(selectedLanguage))+'学习进度"><div class="row wrap"><strong>'+e(langName(selectedLanguage))+'学习进度</strong><span class="small">'+p.count+'/'+p.total+' 课 · '+(p.total?Math.round(100*p.count/p.total):0)+'%</span></div>'+progressBar(p.count,p.total,'已完成 '+p.count+'/'+p.total+' 课')+'<p class="small muted">以已收录的正式课程为基数；课外拓展独立记录。</p></section>';
}
function library(){let filtered=lessons().filter(l=>selectedLanguage==='all'||(selectedLanguage==='extension'?l.track==='extension':l.lang===selectedLanguage));if(selectedLanguage==='math'&&selectedMathModule!=='all')filtered=filtered.filter(l=>mathModule(l)?.id===selectedMathModule);const q=String(window._search||'').trim().toLowerCase();if(q)filtered=filtered.filter(l=>`${l.title}${l.subtitle}${l.vocab.map(v=>v.term+' '+v.meaning).join(' ')}`.toLowerCase().includes(q));filtered.sort((a,b)=>allSubjects.indexOf(a.lang)-allSubjects.indexOf(b.lang)||Number(a.track==='extension')-Number(b.track==='extension')||(a.extensionNumber??a.number??0)-(b.extensionNumber??b.number??0));return `<div class="eyebrow">PERSONAL ARCHIVE</div><h1 class="title">课程档案</h1><p class="sub">收录聊天原课与课外拓展。拓展课独立编号，不计入每日正式课程。</p><div class="filters"><button class="filter ${selectedLanguage==='all'?'active':''}" data-filter="all">全部 (${lessons().length})</button><button class="filter ${selectedLanguage==='extension'?'active':''}" data-filter="extension">课外拓展 (${lessons().filter(l=>l.track==='extension').length})</button>${Object.entries(LANGUAGE_META).map(([k,m])=>`<button class="filter ${selectedLanguage===k?'active':''}" data-filter="${k}">${e(m.label)} (${lessons().filter(l=>l.lang===k).length})</button>`).join('')}</div>${selectedLanguage==='math'?mathModuleNavigation():Object.hasOwn(LANGUAGE_META,selectedLanguage)?subjectProgressPanel():''}<input class="search" id="search" placeholder="搜索语言、科学公式、概念或课程名…" value="${e(window._search||'')}" aria-label="搜索课程"><div class="gridlist" id="library-list">${filtered.slice(0,listLimit).map(l=>`<button class="shortcard" data-open="${e(l.id)}">${badge(l.lang,l.track==='extension'?'课外拓展':mathModule(l)?.label||'聊天原课')}<strong>${e(l.title)}</strong><small>${courseLabel(l)} · ${e(l.subtitle||'')}</small>${statusLabel(l)}</button>`).join('')||`<div class="empty">${!q&&['ko','he'].includes(selectedLanguage)?e(langName(selectedLanguage))+'首课尚未收录。这里不会用示例课占位。':!q&&selectedLanguage==='math'&&selectedMathModule!=='all'?'该模块首课尚未正式发布。':'没有找到课程。'}</div>`}</div>${filtered.length>listLimit?`<div class="controlrow"><button class="btn secondary" data-more="1">加载更多 · ${Math.min(listLimit,filtered.length)}/${filtered.length}</button></div>`:''}` }
function speech(text,lang){stopInteractiveAudio();speakVoice(text,lang,{onError:toast,onStatus:toast})}
// Keep the original IPA intact in source data; use a conservative display fallback
// for combining tie bars / non-syllabic marks missing in some Android fonts.
export function displayIpa(ipa){return String(ipa).normalize('NFC').replace(/[\u0361\u035c\u032f]/g,'')}
export function formatVocabDetail(detail){
  const source=String(detail||'');
  const parts=source.match(/^\s*(\/[^\/\r\n]+\/)(?:[；;]\s*)?([\s\S]*)$/);
  if(!parts)return `<span class="vocab-note">${renderReading(source)}</span>`;
  const original=parts[1];
  return `<span class="ipa-reading" title="原始IPA：${e(original)}">${e(displayIpa(original))}</span>${parts[2]?`<span class="vocab-note">${renderReading(parts[2])}</span>`:''}`;
}
function isSaved(lang,term){return state.flashcards.some(c=>c.id===`${lang}:${term.normalize('NFC')}`)}

const isFullMath5=l=>l?.id==='math-chat-05'&&l.sourceRawSha256==='7c54cf6ef5e9d84f7d6d8a0af1eb777db9595ee0be765abecd2eae57cf0b2df8';
function math5DisplayText(s){const pairs=[["e^(−λΔt₁)e^(−λΔt₂)=e^(−λ(Δt₁+Δt₂))","e^{-\\lambda\\Delta t_1}e^{-\\lambda\\Delta t_2}=e^{-\\lambda(\\Delta t_1+\\Delta t_2)}"],["x_new=x_old+(X−x_old)α","x_{\\mathrm{new}}=x_{\\mathrm{old}}+(X-x_{\\mathrm{old}})\\alpha"],["x(t)=X+(x₀−X)e^(−λt)","x(t)=X+(x_0-X)e^{-\\lambda t}"],["e^(−σ ln n)=n^(−σ)","e^{-\\sigma\\ln n}=n^{-\\sigma}"],["y′=ky₀e^(kt)=ky","y'=ky_0e^{kt}=ky"],["d(t)=d₀e^(−λt)","d(t)=d_0e^{-\\lambda t}"],["y(t)=y₀e^(kt)","y(t)=y_0e^{kt}"],["ζ(s)=Σ n^(−s)","\\zeta(s)=\\sum_{n=1}^{\\infty}n^{-s}"],["100e^(−0.2t)","100e^{-0.2t}"],["dx/dt=λ(X−x)","\\frac{dx}{dt}=\\lambda(X-x)"],["α=1−e^(−λΔt)","\\alpha=1-e^{-\\lambda\\Delta t}"],["100e^(0.2t)","100e^{0.2t}"],["y=y₀e^(−λt)","y=y_0e^{-\\lambda t}"],["e^(−λT)=1/2","e^{-\\lambda T}=\\frac12"],["T₁/₂=ln 2/λ","T_{1/2}=\\frac{\\ln 2}{\\lambda}"],["e^(−s ln n)","e^{-s\\ln n}"],["dy/y=k dt","\\frac{dy}{y}=k\\,dt"],["ln y=kt+C","\\ln y=kt+C"],["y=Ae^(kt)","y=Ae^{kt}"],["dy/dt=ky","\\frac{dy}{dt}=ky"],["y(0)=y₀","y(0)=y_0"],["Re(s)>1","\\operatorname{Re}(s)>1"],["y=y₀/2","y=\\frac{y_0}{2}"],["ln 2/k","\\frac{\\ln 2}{k}"],["d′=−λd","d'=-\\lambda d"],["s=σ+it","s=\\sigma+it"],["d=X−x","d=X-x"],["y₀>0","y_0>0"],["y₀=0","y_0=0"],["e^k","e^k"],["eˣ","e^x"]];const keys=new Map(pairs);const pattern=new RegExp(pairs.map(([k])=>Array.from(k).map(ch=>'\\.^$*+?()[]{}|'.includes(ch)?'\\'+ch:ch).join('')).join('|'),'gu');return s.replace(pattern,m=>'\\('+keys.get(m)+'\\)');}
function math5Section(l,n){const raw=l.sourceRaw||l.sourceContent||'';const parts=raw.split(/^## (\d{2}) · /m);const i=parts.findIndex((x,j)=>j%2===1&&x===n);return i<0?'':renderArchive('## '+math5DisplayText(parts[i+1].trim()));}
function math5Blueprint(){
const nodes=[{x:8,y:10,w:135,t:'Delta Seconds',sub:'Float'},{x:188,y:10,w:144,t:'Lambda',sub:'Float'},{x:101,y:66,w:138,t:'Multiply × −1',sub:'−λΔt'},{x:101,y:122,w:138,t:'Exp → 1 − x',sub:'Alpha'},{x:101,y:178,w:138,t:'Lerp (Vector)',sub:'Current → Target'}];
return '<div class="panel"><h3>Blueprint 逻辑示意</h3><svg viewBox="0 0 340 230" width="100%" role="img" aria-label="Delta Seconds 与 Lambda 相乘取负，Exp 后以 1 减去结果，作为 Lerp Vector 的 Alpha">'+nodes.map(n=>'<rect x="'+n.x+'" y="'+n.y+'" width="'+n.w+'" height="40" rx="5" fill="#293847" stroke="#71849B"/><rect x="'+n.x+'" y="'+n.y+'" width="'+n.w+'" height="18" rx="4" fill="#46645E"/><text x="'+(n.x+n.w/2)+'" y="'+(n.y+12.5)+'" font-size="10.5" fill="white" text-anchor="middle">'+n.t+'</text><text x="'+(n.x+n.w/2)+'" y="'+(n.y+31)+'" font-size="10" fill="#D7E3EF" text-anchor="middle">'+n.sub+'</text>').join('')+'<path d="M75 50 V58 H151 V66 M260 50 V58 H189 V66 M170 106 V122 M170 162 V178" stroke="#85CB9D" stroke-width="2" fill="none"/></svg><p>数学模型对应的蓝图逻辑示意，并非实际编辑器截图。</p></div>';
}
function math5Body(l){
const steps=[['第一步：分离变量','dy/y = k dt'],['第二步：对两边积分','∫(1/y)dy = ∫k dt；ln y = kt + C'],['第三步：取指数','y = e^(kt+C) = Ae^(kt)'],['第四步：代入初始条件','y(0)=y₀=A；y(t)=y₀e^(kt)']];
return '<h2 class="chapter">02 · 从变化率推导指数函数</h2>'+math5Section(l,'02')+'<div class="math-steps">'+steps.map(([label,formula],i)=>'<article class="math-step"><span class="math-number">'+(i+1)+'</span><div><div class="small muted">'+e(label)+'</div><div class="math-formula math-main">'+e(formula)+'</div></div></article>').join('')+'</div><h2 class="chapter">03 · 指数增长、衰减与半衰期</h2><div data-ld-math-lab="exp-growth-decay"></div>'+math5Section(l,'03')+'<h2 class="chapter">04 · UE5 摄像机指数平滑</h2>'+math5Section(l,'04')+'<div data-ld-math-lab="camera-exp-smoothing"></div>'+math5Blueprint()+'<h2 class="chapter">05 · 与黎曼猜想的联系</h2>'+math5Section(l,'05')+'<h2 class="chapter">06 · 今日测验</h2>'+renderQuizzes(l)+'<p class="small muted">下一课：素数分布与素数定理。</p><details class="panel"><summary>查看完整归档文字</summary><div class="rich-source-text">'+renderArchive(l.sourceRaw||l.sourceContent)+'</div><pre class="rich-source-raw">'+e(l.sourceRaw||l.sourceContent)+'</pre></details>';
}
function mountLessonMath(content,current){const slots=content.querySelectorAll('[data-ld-math-lab]');if(slots.length){for(const slot of slots)mountMathLabs(slot,current,slot.dataset.ldMathLab);}else mountMathLabs($('ld-math-labs'),current);}
function mathLesson(l){const stages=l.derivation||[];return `<div class="lessonview mathematics"><button class="back" data-math="1">← 返回数学专题</button><div class="row wrap">${badge('math',l.resourceType==='review'?'关联复习':mathModule(l)?.label||'聊天原课')}<span class="small muted">约 ${l.minutes||8} 分钟 · ${courseLabel(l)}</span></div><h1 class="title">${e(l.title)}</h1><p class="sub">${e(l.subtitle)}</p>
<div class="math-clarify">${l.resourceType==='review'?'关联主课：第 '+e(l.reviewOf?.split('-').at(-1)||'')+' 课 · 不计入正式教学编号':'本课属于已归档的聊天原课，具体来源见课程档案。'}</div>
<h2 class="chapter">01 · 概念卡片</h2><div class="vocabgrid">${vocabularyEntries(l).map(({v,i})=>`<article class="vocab math-vocab"><div class="word math-formula">${renderMathText(v.term)}</div><p>${renderReading(v.meaning)}</p>${v.detail?`<small>${renderReading(v.detail)}</small>`:''}<div class="actions"><button class="iconbtn ${isSaved(l.lang,v.term)?'saved':''}" data-addcard="${e(l.id)}:${i}" title="保存为数学复习卡" aria-label="加入概念复习卡">${isSaved(l.lang,v.term)?'✓':'＋'}</button></div></article>`).join('')}</div>
${isFullMath5(l)?math5Body(l):`<h2 class="chapter">02 · 核心知识 <small class="ld-render-version">v2.3.8 Math</small></h2>${renderGrammar(l,'',{math:true})}<div id="ld-math-labs"></div>${renderIllustrations(l,'grammar')}
<h2 class="chapter">03 · 分步推理与例题</h2><div class="math-steps">${stages.map((x,i)=>`<article class="math-step"><span class="math-number">${i+1}</span><div><div class="small muted">${e(x.label)}</div><div class="math-formula math-main">${renderFormulaField(x.formula)}</div><p>${renderReading(x.explanation)}</p></div></article>`).join('')}</div>
<h2 class="chapter">04 · 检查是否理解</h2>${renderQuizzes(l)}${renderArchivedSource(l)}
`}
<div class="controlrow"><button class="btn secondary" data-math="1">数学专题目录</button><button class="btn secondary" data-page="cards">复习概念卡 →</button></div></div>`}
// Full-fidelity lesson presentation: render only our typed, escaped JSON blocks.
// The archived DIL source is displayed as TEXT, never executed or inserted as HTML.
function renderRichGrammar(l){return renderGrammar(l,renderRichSentences(l));}
function renderArchivedSource(l){
  if(!l.sourceContent&&!l.sourceRaw)return '';
  const full=!!l.sourceRaw;
  const intro=full?'完整的文字版课程（图示已由上方卡片重建）':'课程文字整理版（不是逐字聊天原课）';
  const plain=l.sourceContent?`<details class="panel" style="margin-top:20px"><summary style="cursor:pointer"><strong>${intro}</strong></summary><div class="rich-source-text">${renderArchive(l.sourceContent)}</div><details class="ld-archive-original"><summary>查看未经排版的存档原文</summary><pre class="rich-source-raw">${e(l.sourceContent)}</pre></details></details>`:'';
  const raw=full?`<details class="panel" style="margin-top:10px"><summary style="cursor:pointer"><strong>查看 ChatGPT 原始消息（仅文本存档，原交互控件不可执行）</strong></summary><pre class="rich-source-raw">${e(l.sourceRaw)}</pre></details>`:'';
  return plain+raw;
}
function lesson(){const l=getLesson(lessonId);if(!l)return `<div class="empty">${catalogRows.some(x=>x.id===lessonId)?'正在从本机数据库加载课程…':'课程不存在。'} <button data-page="library">回课程库</button></div>`;if(l.lang==='math'&&!independentMath(l))return mathLesson(l);if(independentMath(l)||['chem','ai'].includes(l.lang))return chemistryBody(l,{badge,courseLabel,renderQuizzes,renderArchivedSource,isSaved});return `<div class="lessonview"><button class="back" data-page="library">← 返回课程库</button><div class="row wrap">${badge(l.lang,l.track==='extension'?'课外拓展':mathModule(l)?.label||'聊天原课')}<span class="small muted">约 ${l.minutes||8} 分钟 · ${courseLabel(l)}</span></div><h1 class="title">${e(l.title)}</h1><p class="sub">${e(l.subtitle)}</p>
<h2 class="chapter">01 · 今日表达</h2><div class="vocabgrid">${vocabularyEntries(l).map(({v,i})=>`<article class="vocab"><div class="word" ${targetAttrs(l.lang)}>${e(v.term)}</div><p>${renderReading(v.meaning)}</p>${v.detail?`<small class="vocab-detail">${formatVocabDetail(v.detail)}</small>`:''}<div class="actions"><button class="iconbtn" data-speak="${encodeURIComponent(v.term)}" data-lang="${l.lang}" title="播放系统发音" aria-label="朗读 ${e(v.term)}">▶</button><button class="iconbtn ${isSaved(l.lang,v.term)?'saved':''}" data-addcard="${e(l.id)}:${i}" title="加入复习卡" aria-label="添加卡片">${isSaved(l.lang,v.term)?'✓':'＋'}</button></div></article>`).join('')}</div>
<h2 class="chapter">02 · 语法要点 <small class="ld-render-version">v2.0.1</small></h2>${renderRichGrammar(l)}${renderIllustrations(l,'grammar')}
<h2 class="chapter">03 · 场景对话</h2>${l.dialogue.map(line=>`<div class="dialogline"><span class="circle">${e(line.speaker||'·')}</span><div style="flex:1"><strong ${targetAttrs(l.lang)}>${e(line.text)}</strong><div class="trans">${renderReading(line.translation)}</div></div><button class="iconbtn" data-speak="${encodeURIComponent(line.text)}" data-lang="${l.lang}" title="朗读这句" aria-label="朗读句子">▶</button></div>`).join('')}
${l.pronounce?.length?`<h2 class="chapter">04 · 发音专项</h2>${l.pronounce.filter(p=>l.lang==='ko'||!(richSectionsFor(l).listen||[]).some(x=>x.text===p.text)).map(p=>`<div class="panel row wrap" style="margin-bottom:10px"><div><b ${targetAttrs(l.lang)}>${e(p.text)}</b><div class="small muted" style="margin-top:7px">${renderReading(p.ipa)}</div></div><button class="btn secondary" data-speak="${encodeURIComponent(p.text)}" data-lang="${l.lang}">▶ 点击朗读</button>${l.lang==='ko'?renderKoreanSyllables(p):''}</div>`).join('')}<p class="small muted">所有朗读共享「语音设置」：自动优先同语言系统音色；罗马尼亚语可试用 Piper Mihai，eSpeak 为应急音色。Piper 首次需联网，IPA 可作发音参考。</p>`:''}
<div id="ld-pronunciation-lab"></div>${renderRichPronunciation(l)}${renderIllustrations(l,'pronunciation')}${renderArchivedSource(l)}<h2 class="chapter">${l.pronounce?.length?'05':'04'} · 互动测验</h2>${renderQuizzes(l)}<div class="controlrow"><button class="btn secondary" data-page="library">返回课程库</button><button class="btn secondary" data-page="cards">复习卡片 →</button></div></div>`}
function quizReviewHtml(l,items){
 const p=quizProgress(state,l);
 return `<div class="testcard ld-complete-card"><h3>✓ 本课已完成</h3><p>学习完成记录已保存。${p.count===p.total&&p.total?'全部 '+p.total+' 题已答对。':'无需再次通过测验。'}</p>${progressBar(p.total,p.total,'已完成 100%')}<div class="controlrow"><button class="btn secondary" data-quiz-retake="1">重新练习</button></div><details><summary>查看题目与参考答案</summary><ol class="ld-quiz-review-list">${items.map(q=>`<li><strong>${renderReading(q.prompt)}</strong><p>答案：${renderReading(Array.isArray(q.correctChoices)?q.correctChoices.join('、'):q.answer)}</p>${q.explanation?`<p class="small muted">${renderReading(q.explanation)}</p>`:''}</li>`).join('')}</ol></details></div>`;
}
function renderQuizzes(l){
 const items=quizItems(l),p=quizProgress(state,l);
 if(p.complete&&!retakeQuiz)return quizReviewHtml(l,items);
 if(!items.length)return '<div class="notice">本课暂无随堂测验。</div>';
 const passed=retakeQuiz?items.map((_,i)=>quizResults[i]===true):p.passed;
 const count=passed.filter(Boolean).length;
 if(retakeQuiz&&count===items.length)return `<div class="testcard ld-complete-card"><h3>✓ 本次复习全部答对</h3><p>原有完成记录保持不变。</p>${progressBar(count,items.length,'复习进度 100%')}<button class="btn secondary" data-quiz-exit="1">结束复习</button></div>`;
 if(!questionResult&&passed[activeQuizIndex])activeQuizIndex=Math.max(0,passed.findIndex(x=>!x));
 const i=Math.min(activeQuizIndex,items.length-1),q=items[i],result=questionResult;
 const multi=q.type==='multi'&&Array.isArray(q.correctChoices),selected=multi?selectedChem(q,quizInput):[];
 return `<div class="testcard"><div class="row wrap"><span class="small muted">${retakeQuiz?'复习练习 · ':''}第 ${i+1}/${items.length} 题 · 已答对 ${count}/${items.length} 题</span>${retakeQuiz?'<button class="btn ghost" data-quiz-exit="1">结束复习</button>':''}</div>${progressBar(count,items.length,'测验进度 '+count+'/'+items.length)}<h3>${renderReading(q.prompt)}</h3>${q.choices?.length?q.choices.map(c=>`<label class="choice"><input type="${multi?'checkbox':'radio'}" name="${multi?'chem-q':'q'}" value="${e(c)}" ${(multi?selected.includes(c):quizInput===c)?'checked':''}><span>${renderMathText(c)}</span></label>`).join(''):`<input class="answer" id="free-answer" placeholder="在这里作答" value="${e(quizInput)}">`}${q.hint?`<details class="panel"><summary>查看提示</summary><p>${renderReading(q.hint)}</p></details>`:''}<div class="row wrap" style="margin-top:15px"><button class="btn" data-grade="${e(l.id)}" ${(multi?selected.length:quizInput)?'':'disabled'}>提交并批改</button><span class="small muted">${retakeQuiz?'复习不改变历史完成状态':'答对所有题目即完成课程'}</span></div>${result?`<div class="feedback ${result.correct?'good':'bad'}">${result.correct?'✓ 回答正确。':'还需巩固。'} ${renderReading(result.explanation)}</div>`:''}${passed[i]&&count<items.length?`<div class="controlrow"><button class="btn secondary" data-nextquiz="1">下一题 →</button></div>`:''}</div>`;
}
function cards(){const due=dueCards(state.flashcards),card=due[0];return `<div class="eyebrow">SPACED REVIEW</div><h1 class="title">复习卡片</h1><p class="sub">语言词条可尝试系统语音；数学概念卡保留公式和解释。点击卡片翻面，标记「记住」或「再复习」，复习日期将保存在本机并可同步。</p><div class="grid3" style="margin:20px 0"><div class="stat"><span class="small muted">卡片总数</span><strong>${state.flashcards.length}</strong></div><div class="stat"><span class="small muted">今天待复习</span><strong>${due.length}</strong></div><div class="stat"><span class="small muted">已有复习记录</span><strong>${state.flashcards.filter(x=>x.lastReviewed).length}</strong></div></div>${card?`<div class="cardface" data-flip="1" role="button" tabindex="0"><span class="tag">${e(langName(card.lang))}</span><div class="word" ${targetAttrs(cardRevealed?"zh-CN":card.lang)}>${e(cardRevealed?card.back:card.front)}</div><p>${e(cardRevealed?'点下方按钮记录结果':'点卡片翻面查看中文释义')}</p>${cardRevealed&&card.hint?`<span class="small muted">${renderReading(card.hint)}</span>`:''}</div><div class="controlrow">${['math','chem','ai'].includes(card.lang)?'':`<button class="btn secondary" data-speak="${encodeURIComponent(card.front)}" data-lang="${card.lang}">▶ 朗读</button>`}${cardRevealed?`<button class="btn secondary" data-review="fail">没记住 · 10 分钟后</button><button class="btn" data-review="pass">记住了 ✓</button>`:`<button class="btn" data-flip="1">显示答案</button>`}</div>`:`<div class="empty"><b>当前没有待复习卡片</b>从课程词汇卡点击＋添加，系统将按照记忆情况安排复习。</div>`}`}
const DATA_TABS=[['migration','分科迁移'],['backup','本机备份'],['cloud','云端档案'],['queue','同步队列'],['info','同步说明']];
let dataTab='cloud',dataImportDraft='';
function dataPage(){
const panels={
migration:()=>`<section class="panel" style="margin:0"><h2>v2.0 分科数据库</h2><p class="small muted">本机正文按课存入 IndexedDB，列表按轻量索引分页。旧本机 JSON 保留为迁移备份。历史课程由已验证快照保存，新课通过独立科目增量分片发布。旧主档暂保留用于学习进度兼容同步。</p><div class="ld-subject-grid">${Object.entries(LANGUAGE_META).map(([lang,m])=>`<div class="stat"><span class="small muted">${e(m.label)}</span><strong>${lessons().filter(l=>l.lang===lang).length}</strong></div>`).join('')}</div><div class="controlrow"><button class="btn" data-v2-migrate="1" ${connected&&!syncBusy?'':'disabled'}>构建并验证云端分科快照</button></div><p class="small muted" id="v2-status">${v2Report?e(v2Report):'已绑定历史分科快照；增量分片可独立下载。'}</p><div class="ld-subject-actions">${Object.entries(LANGUAGE_META).map(([lang,m])=>`<button class="btn secondary" data-v2-subject="${e(lang)}" ${connected&&!syncBusy?'':'disabled'}>校验并下载${e(m.label)}分片</button>`).join('')}</div><p class="small muted">2.0 与旧版使用独立本机档案。请不要同时答题或修改学习记录；正式切换前请从两版分别备份。</p></section>`,
backup:()=>`<section class="panel"><h2 style="margin-top:0">本机备份</h2><p class="muted small">导出 JSON 包含测验结果、复习卡、自定义课程，及原课来源信息（不再导出内置课程）。建议升级前后各留一份备份。</p><div class="controlrow" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn" data-export="1">↓ 导出 JSON</button><label class="btn secondary" style="cursor:pointer">↑ 从 JSON 恢复<input type="file" accept=".json,application/json" id="json-import" hidden></label></div><hr class="divide"><h3>添加旧聊天课程</h3><p class="small muted">粘贴符合课程结构的 JSON；文字笔记可保存，但原聊天私有组件无法直接复制成可运行按钮。</p><div class="formrow"><textarea id="import-area" placeholder='粘贴 1 节课程的 JSON 或包含 lessons 数组的 JSON'>${e(dataImportDraft)}</textarea></div><button class="btn secondary" data-import="1">导入互动课程</button><div class="controlrow" style="justify-content:flex-start"><button class="btn ghost" data-template="1">复制课程导入模板</button></div></section>`,
cloud:()=>`<section class="panel"><h2 style="margin-top:0">Google Drive 云端档案</h2><p class="small" style="font-weight:700">运行版本：2.3.10 · 人工智能专题</p><div class="notice small">只有在你部署到 HTTPS 网页并配置 Google Cloud Web OAuth 客户端后，云端同步才会启用。未配置前课程和进度仍保留在此浏览器本机。</div><div class="formrow"><label class="formlabel" for="clientid">Web OAuth Client ID</label><input id="clientid" placeholder="123456789-xxxx.apps.googleusercontent.com" value="${e(dataClientDraft??authConfig.clientId??'')}"><div class="help">公开的 OAuth 客户端标识（不是 API 密钥，也不是密码）。需在 Google Cloud 控制台授权当前 HTTPS 网站的 JavaScript 来源。</div></div><label class="small"><input type="checkbox" id="pub-read" ${(publicationReadDraft??authConfig.publicationRead===true)?'checked':''}> 允许跨应用只读读取新课（Google Drive 只读权限）</label><p class="help">发布器与学习台由不同授权应用创建文件；要同步自动发布的新课，请保留此选项。仅增加读取权限，不增加全盘写入权限。</p><hr class="divide"><div class="controlrow" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn" data-sync="1" ${syncBusy?'disabled':''}>⇄ 手动同步</button><button class="btn ghost" data-disconnect="1" ${connected?'':'disabled'}>断开本次授权</button></div>
<label class="small"><input type="checkbox" id="foreground-sync" ${autoSyncEnabled?'checked':''}> 前台自动同步</label>
<p class="help">开着学习台且 Google 授权有效时，切回页面或约每 15 分钟检查一次新课和学习进度；学习和编辑时顺延。不在后台运行，也不会自行弹出授权窗口。</p>
<p id="sync-result" class="small muted" role="status" aria-live="polite">${e(syncNotice||(!connected&&autoSyncEnabled?'自动同步暂停：请先点一次「手动同步」。':''))}</p><p id="cloudstatus" class="small muted">${e(syncMeta.lastSync?`上次成功同步：${new Date(syncMeta.lastSync).toLocaleString('zh-CN')}`:'尚未同步')}<br>学习进度兼容档：${e(drive.CANONICAL_FILE_ID)}<br>本机聊天课：${lessons().length} 节 / 当前课程：${lessons().length} 节</p><div class="help">Google Drive 保持使用旧版“LinguaDesk · 语言学习档案”文件夹和 linguadesk-data.json；新版备份不再包含内置课程；默认使用 drive.file 最小文件权限；跨应用新课读取可选择额外只读权限。多设备冲突时先选择保留哪一版，不会静默覆盖。</div></section>`,
queue:()=>`<section class="panel" style="margin:0"><h2 style="margin-top:0">新课同步队列 · ${pendingCount()} 节待处理</h2><p class="small muted">单课 JSON 优先保存在本机同步队列，自动尝试写入对应科目的独立增量分片。失败保留、可重试，成功必须经过云端回读验证。</p><div class="controlrow" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn" data-queue-retry="1" ${connected&&pendingCount()?'':'disabled'}>↻ 重试待同步课程</button><button class="btn secondary" data-queue-export="1" ${pendingCount()?'':'disabled'}>↓ 导出待同步 JSON</button><label class="btn secondary" style="cursor:pointer">↑ 从单课 JSON 加入队列<input type="file" accept=".json,application/json" id="queue-file-import" hidden></label></div><div class="gridlist">${queueItems().slice().reverse().slice(0,25).map(item=>'<div class="notice small"><strong>'+e(item.lesson.id)+' · '+e(item.lesson.title||'课程')+'</strong> · '+(item.status==='synced'?'已回读验证':item.status==='failed'?'同步失败，可重试':item.status==='syncing'?'上传中':'待同步')+(item.error?'<p class="small">'+e(item.error)+'</p>':'')+'</div>').join('')||'<p class="small muted">目前没有本机队列。聊天中发布但尚未导入 App 的课程，需要先下载其 JSON 再点击上方导入。</p>'}</div><p class="help">手动同步会优先重试待处理课；队列独立保存，不会因云端学习记录刷新而被删除。</p></section>`,
info:()=>`<p class="small"><strong>运行版本：v2.3.8 Math</strong> · <a href="legacy-v166.html">旧版回退入口（仅应急，请勿同时修改）</a></p><p class="sub">默认离线保存。Google Drive 连接使用你自己的 Google OAuth 项目；应用不接收你的谷歌密码，授权由 Google 官方弹窗处理。</p><div class="notice" style="margin-top:20px"><strong>课程归档与同步说明</strong><br>当前正式课库只显示已经导入的聊天原课（${lessons().length} 节）；已退役的内置示例课不会参与课程列表。新课程可在上方粘贴课程 JSON 导入。Google Drive 同步需要先完成 OAuth 授权，再点击「手动同步」。同课号内容冲突时停止；学习进度继续通过兼容档合并。</div>`};
return `<style>
.ld-data-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:16px 0;position:static;padding:8px 0}
.ld-data-tabs .btn{min-width:0;white-space:normal;padding:10px 5px;font-size:clamp(12px,3.1vw,15px);line-height:1.4;border:1px solid currentColor}
.ld-data-tabs .btn[aria-selected="true"]{font-weight:750}
.ld-subject-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}
.ld-subject-grid .stat{min-width:0;padding:12px}.ld-subject-grid .stat strong{font-size:24px}
.ld-subject-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}
.ld-subject-actions .btn{min-width:0;white-space:normal;padding:10px 6px;font-size:13px}
@media(max-width:500px){.ld-data-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}.ld-subject-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style><div class="eyebrow">DATA &amp; BACKUP · v2.0</div><h1 class="title">数据与同步</h1><div class="ld-data-tabs" role="tablist" aria-label="数据与同步分类">${DATA_TABS.map(([id,label])=>`<button type="button" id="ld-tab-${id}" role="tab" aria-selected="${dataTab===id}" aria-controls="ld-data-panel" class="btn ${dataTab===id?'':'secondary'}" data-data-tab="${id}">${label}${id==='queue'&&pendingCount()?' ('+pendingCount()+')':''}</button>`).join('')}</div><div id="ld-data-panel" role="tabpanel" aria-labelledby="ld-tab-${dataTab}">${panels[dataTab]()}</div>`;}
let dataClientDraft=null;
function addCompletionHeader(content,l){if(l)content.querySelector('.lessonview > .sub')?.insertAdjacentHTML('afterend',completionHeader(state,l));}
function render(){disposeReader();const content=$('content');try{connected=drive.isAuthorized();const html=page==='home'?home():page==='library'?library():page==='lesson'?lesson():page==='cards'?cards():dataPage();disposePronunciation();stopInteractiveAudio();content.innerHTML=html;if(page==='lesson'){const current=getLesson(lessonId);addCompletionHeader(content,current);try{mountFormulaTypesetting(content);mountLessonMath(content,current);mountPronunciation($('ld-pronunciation-lab'),current)}catch(labErr){console.warn('Interactive lesson unavailable; static lesson remains usable.',labErr);}try{mountReader(content.querySelector('.lessonview'),current?.id)}catch(readerErr){console.warn('Reader enhancement unavailable; restoring original reader:',readerErr);disposeReader();disposePronunciation();content.innerHTML=html;addCompletionHeader(content,current);try{mountFormulaTypesetting(content);mountLessonMath(content,current);mountPronunciation($('ld-pronunciation-lab'),current)}catch(fallbackErr){console.warn('Static lesson fallback:',fallbackErr);}}}document.querySelectorAll('[data-page]').forEach(btn=>{if(btn.closest('#nav,.bottomnav')){const active=btn.dataset.page===(page==='lesson'?'library':page);btn.classList.toggle('active',active);if(active)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current')}});updateBadge();}catch(err){console.error('LinguaDesk page render failed:',err);content.innerHTML='<div class="notice" role="alert"><strong>页面暂时无法加载</strong><br>本次页面切换没有修改学习记录。请刷新页面后重试。</div>';}}
function saveLocalFile(text,name,type='application/json'){const blob=new Blob([text],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function importLessons(input){
 if(importing||syncBusy)throw Error('另一项数据操作正在进行');importing=true;
 try{const payload=JSON.parse(input);const entries=payload?.type==='courses'&&Array.isArray(payload.items)?payload.items:Array.isArray(payload)?payload:(Array.isArray(payload.lessons)?payload.lessons:(payload.lesson?[payload.lesson]:[payload]));
 if(!entries.length||entries.some(l=>!validateLesson(l)||!isChatOriginal(l)))throw Error('课程 JSON 结构或来源不完整，本次没有入队。');
 const toAdd=[];const seen=new Map();for(const l of entries){const previous=seen.get(l.id);if(previous){if(!equal(previous,l))throw Error('导入文件内同 ID 不同内容：'+l.id);continue}seen.set(l.id,l);
 const row=catalogRows.find(x=>x.id===l.id||x.original&&courseKey(x)===courseKey(l));if(row){const existing=await store.getCourse(row.id);if(!equal(existing,l))throw Error('本机同编号课程内容不同，禁止覆盖：'+l.id);}else toAdd.push(l);}
 const count=await enqueueLessons([...seen.values()]);await store.addCourses(toAdd);if(toAdd.length){state.updatedAt=Date.now();await store.saveProgress(state);catalogRows=await store.summaries();}render();toast('课程已进入同步队列：'+count+' 节');
 }finally{importing=false;}
 if(connected&&pendingCount())void syncQueued().catch(ex=>toast('待同步课程仍保留：'+ex.message));
}
async function syncQueued(){if(syncBusy||importing)return;syncBusy=true;try{await retryPending();await pullPublished();}finally{syncBusy=false;render();}}
async function mirrorCloud(){const r=await migrateCloudV2(drive,{onStatus:msg=>{v2Report='正在验证 '+msg;const el=$('v2-status');if(el)el.textContent=v2Report;}});v2Report='已完整回读 · 索引 ID '+r.manifestId+' · 新建 '+r.created+' 分片 / 复用 '+r.reused+' 分片；历史快照已验证（不包含之后的增量新课）';localStorage.setItem('linguadesk_v2_mirror_enabled','1');localStorage.setItem('linguadesk_v2_manifest_id',r.manifestId);toast('分科快照已验证');return r;}
async function pullPublished(lang=null){
 const local=(await store.fullState()).customLessons;const rows=lang==='ai'?await readAiPublished(drive,{local}):lang==='chem'?await readChemPublished(drive,{local}):await readPublished(drive,{lang,local,allowRevisions:true});if(lang===null)rows.push(...await readChemPublished(drive,{local}),...await readAiPublished(drive,{local}));if(lang===null||lang==='math')rows.push(...await readMathModulePublished(drive,{local}));
 const {added,revised}=await store.applyPublishedCourses(rows);catalogRows=await store.summaries();notePulled([...added,...revised]);
 if(revised.length){if(activeLesson&&revised.some(l=>l.id===activeLesson.id)){activeLesson=await store.getCourse(activeLesson.id);resetQuiz(activeLesson);}toast('已验证更新 '+revised.length+' 节原课程，学习进度保留');}
 return added.length+revised.length;
}
async function downloadSubject(lang){
 if(['chem','ai'].includes(lang)){const count=await pullPublished(lang);v2Report='已校验'+langName(lang)+'独立分片，新增 '+count+' 节';toast(v2Report);return;}
 const manifest=await loadVerifiedManifest(drive,BASE_MANIFEST_ID),rows=await readSubject(drive,manifest,lang);
 const local=(await store.fullState()).customLessons;for(const l of rows)checkConflict(local,l);
 const add=rows.filter(l=>!local.some(x=>x.id===l.id));await store.addCourses(add);catalogRows=await store.summaries();
 const extra=await pullPublished(lang);v2Report='已校验 '+lang+' 历史分片，补充 '+add.length+' 节；增量 '+extra+' 节';toast(v2Report);
}
async function retryPending(){
 if(!connected)throw Error('请先授权 Google Drive；待同步记录不会丢失');
 const legacy=await drive.findData();const base=(await drive.readData(legacy.id)).state.customLessons;const r=await flushLessonQueue(drive,{base});
 render();
 if(r.failed.length)throw Error(r.failed[0].id+'：'+r.failed[0].error);
 if(r.synced.length||r.already.length)toast('已回读验证云端入库：'+[...r.synced,...r.already].join('、'));
 return r;
}

async function handleAnswerSubmit(id){
 const l=getLesson(id);if(!l||answerSaving||state.completed[id]&&!retakeQuiz)return;
 const qs=quizItems(l),q=qs[activeQuizIndex];if(!q)return;
 const r=gradeLessonQuiz(l,q,quizInput);questionResult=r;
 if(retakeQuiz){quizResults[activeQuizIndex]=r.correct;render();return;}
 answerSaving=true;
 try{const completed=recordQuizAttempt(state,l,activeQuizIndex,quizInput,r.correct);await save();render();
 if(completed)toast('✓ 本课已完成 · 学习记录已保存');
 else setTimeout(()=>document.querySelector('.feedback')?.scrollIntoView({behavior:'smooth',block:'nearest'}),100);
 }finally{answerSaving=false;}
}
async function appendCard(lid,idx){const l=getLesson(lid),v=l?.vocab[idx];if(!v)return;const card=makeCard(l.lang,v.term,v.meaning,v.detail);if(!isSaved(l.lang,v.term)){state.flashcards.push(card);await save();toast('已加入复习卡片。');render()}else toast('这张卡已在复习库中。')}
function template(){const l={id:'en-chat-XX',lang:'en',number:100,kind:'chat-original',sourceChatId:'实际来源消息ID',sourceContent:'实际聊天原课文字（不得虚构）',title:'课程标题',subtitle:'8 分钟',minutes:8,vocab:[{term:'Good morning',meaning:'早上好',detail:'/ɡʊd ˈmɔːnɪŋ/'}],grammar:'语法讲解（保留原始文本）',grammarBlocks:[{type:'rule',title:'语法知识点',paragraphs:['分段讲解'],examples:[{text:'Good morning!',zh:'早上好！'}]}],dialogue:[{speaker:'A',text:'Good morning!',translation:'早上好！'}],quiz:{prompt:'Good morning 表示什么？',choices:['早上好','晚安'],answer:'早上好',explanation:'Good morning 用于早间问候。'},pronounce:[{text:'Good morning!',ipa:'/ɡʊd ˈmɔːnɪŋ/'}]};return JSON.stringify(l,null,2)}
async function performSync(){
 if(!connected)throw Error('请先授权。');
 // Read newly published subjects first. Never put their bodies back into the legacy file.
 const added=await pullPublished();const remote=await drive.findData(),baseline=await drive.getMetadata(remote.id),raw=await drive.readData(remote.id),stamp=await drive.getMetadata(remote.id);
 const unchanged=(a,b)=>a.modifiedTime===b.modifiedTime&&a.size===b.size&&a.md5Checksum===b.md5Checksum;
 if(!unchanged(baseline,stamp)||raw?.app!=='LinguaDesk'||!Array.isArray(raw.state?.customLessons)||!Array.isArray(raw.lessonArchive))throw Error('旧档案变动或结构异常，未覆盖');
 const local=await store.fullState(),cloud=normalizeState(raw.state);for(const l of cloud.customLessons)checkConflict(local.customLessons,l);
 const merged=mergeStates(local,cloud);if((local.updatedAt||0)<=(cloud.updatedAt||0))merged.settings=cloud.settings;
 // Legacy compatibility only for learning progress; original course array stays byte-equivalent in JSON.
 const nextState={...raw.state,completed:merged.completed,answers:merged.answers,flashcards:merged.flashcards,settings:merged.settings};
 const changed=!equal(nextState,raw.state);let verified=raw;
 if(changed){nextState.updatedAt=Date.now();const next={...raw,state:nextState};const backup=await drive.copyDataBackup(remote.id,'linguadesk-data.backup-v2-progress-'+Date.now()+'.json');if(!equal(await drive.readData(backup.id),raw))throw Error('学习进度备份回读失败');if(!unchanged(stamp,await drive.getMetadata(remote.id)))throw Error('同步期间并发修改，等待重试');await drive.pushData(next,remote.id);verified=await drive.readData(remote.id);if(!equal(verified,next))throw Error('学习进度回读未通过，备份保留');}
 const latest=await store.fullState(),combined=mergeStates(latest,normalizeState(verified.state));combined.settings=verified.state.settings;combined.updatedAt=verified.state.updatedAt;await replaceLocal(combined);if(!recentRows(recentBatch,lessons()).length)await initRecent();
 syncMeta={id:remote.id,lastSync:Date.now(),lastLocalStamp:state.updatedAt,lastRemoteStamp:state.updatedAt};localStorage.setItem(SYNC_KEY,JSON.stringify(syncMeta));return added;
}
function mergeStates(a,b){const local=normalizeState(a),cloud=normalizeState(b);const merged=normalizeState({...cloud,settings:{...cloud.settings,...local.settings}});merged.completed={...cloud.completed,...local.completed};for(const [key,value] of Object.entries(cloud.completed)){merged.completed[key]=Math.max(value||0,local.completed[key]||0)};merged.answers=mergeAnswerRecords(local.answers,cloud.answers);const cards=new Map();for(const card of [...cloud.flashcards,...local.flashcards]){const prev=cards.get(card.id);if(!prev||(card.lastReviewed||0)>=(prev.lastReviewed||0))cards.set(card.id,card)}merged.flashcards=Array.from(cards.values());const courses=new Map();for(const lesson of [...local.customLessons,...cloud.customLessons])courses.set(lesson.id,lesson);merged.customLessons=Array.from(courses.values());merged.updatedAt=Date.now();return merged}
// v2 preview only uses a non-destructive union; conflicting course bodies are refused.

function currentSettings(){return {clientId:($('clientid')?.value??authConfig.clientId??'').trim(),publicationRead:$('pub-read')?.checked??authConfig.publicationRead===true};}
function canAutoSync(){return !answerSaving&&!syncBusy&&!importing&&!pendingCount()&&page!=='lesson'&&page!=='cards'&&
 !document.querySelector('dialog[open]')&&!document.activeElement?.matches('input:not([type=checkbox]),textarea,select,[contenteditable=true]')&&
 (page!=='data'||(dataTab==='cloud'&&dataClientDraft===null&&publicationReadDraft===null));}
function showSyncResult(message){syncNotice=message;const el=$('sync-result');if(el)el.textContent=message;}
async function withSyncLock(work){
 if(!navigator.locks?.request)return work();
 return navigator.locks.request('linguadesk-sync-v204',{ifAvailable:true},lock=>{
  if(!lock)throw Error('另一窗口正在同步，请稍后重试。');
  return work();
 });
}
async function syncFromClick(button){
 if(syncBusy||importing)return;
 focusAfterSync=document.activeElement===button;
 syncBusy=true;button.disabled=true;showSyncResult('正在准备同步…');
 try{
  if(!navigator.onLine)throw Error('目前离线，学习记录保留在本机。');
  const config=currentSettings();
  // Start consent before entering a Web Locks callback, which has no click gesture.
  if(!drive.isAuthorized(config)){
   drive.disconnect();connected=false;updateBadge();
   await drive.authorize(config.clientId,{publicationRead:config.publicationRead});
   authConfig={...authConfig,...config};dataClientDraft=publicationReadDraft=null;
   try{localStorage.setItem(DRIVE_CONFIG_KEY,JSON.stringify(authConfig));}catch{}
  }
  connected=drive.isAuthorized(config);updateBadge();
  if(!config.publicationRead)throw Error('要拉取新课，请勾选「允许跨应用只读读取新课」，再点「手动同步」。');
  const added=await withSyncLock(async()=>{if(pendingCount())await retryPending();return performSync();});
  foreground.markSynced();showSyncResult('同步完成：新增或更新 '+added+' 节，学习进度已同步。');toast(syncNotice);
 }catch(err){showSyncResult(err.message);toast(err.message);}
 finally{syncBusy=false;render();if(focusAfterSync)document.querySelector('[data-sync]')?.focus({preventScroll:true});focusAfterSync=false;}
}
const foreground=createForegroundSync({
 enabled:()=>autoSyncEnabled, authorized:()=>drive.isAuthorized(authConfig)&&authConfig.publicationRead===true,
 idle:canAutoSync, refreshStatus:()=>{
  const was=connected;if(was!==drive.isAuthorized())updateBadge();
  if(autoSyncEnabled&&!drive.isAuthorized()&&!syncBusy&&(!syncNotice||syncNotice.startsWith('同步完成')||syncNotice.startsWith('前台自动同步已开启')||syncNotice.startsWith('自动同步完成')))showSyncResult('自动同步暂停：请点「手动同步」续连。');
 },
 sync:async()=>{
  if(!canAutoSync())return false;
  syncBusy=true;
  try{
   const added=await withSyncLock(performSync);
   showSyncResult('自动同步完成：新增或更新 '+added+' 节，学习进度已同步。');if(added)toast('自动同步新增或更新 '+added+' 节课。');return true;
  }catch(err){showSyncResult('自动同步暂停：'+err.message);return false;}
  finally{syncBusy=false;render();}
 }
});
function bind(){document.addEventListener('click',async event=>{const t=event.target.closest('button,[data-flip]');if(!t)return;if(t.dataset.dataTab){if(syncBusy||importing){toast('数据操作进行中，完成后可切换');return;}const tab=t.dataset.dataTab;if(!DATA_TABS.some(([id])=>id===tab))return;dataTab=tab;if(tab==='cloud')warmGoogle();window.scrollTo({top:0,behavior:'instant'});render();document.getElementById('ld-tab-'+tab)?.focus({preventScroll:true});return;}if((syncBusy||importing||answerSaving)&&(t.dataset.page||t.dataset.open||t.dataset.import||t.dataset.grade||t.dataset.addcard||t.dataset.review||t.dataset.sync||t.dataset.queueRetry||t.dataset.v2Migrate||t.dataset.v2Subject)){toast('数据操作进行中，完成后可继续');return;}if(t.dataset.dismissInspiration){hiddenBannerDay=dateLocal();dismissToday(localStorage,hiddenBannerDay);render();return;}if(t.dataset.quizRetake||t.dataset.quizExit){if(syncBusy||importing||answerSaving)return;const l=getLesson(lessonId);if(!l||!state.completed[l.id])return;resetQuiz(l);if(t.dataset.quizRetake){retakeQuiz=true;activeQuizIndex=0;}render();return;}if(t.dataset.recentExpand){recentExpanded=!recentExpanded;render();return;}if(t.dataset.more){listLimit+=50;render();return;}if(t.dataset.v2Subject){syncBusy=true;try{await downloadSubject(t.dataset.v2Subject)}catch(ex){toast('科目下载失败：'+ex.message)}finally{syncBusy=false;render()}return;}if(t.dataset.v2Migrate){syncBusy=true;try{await mirrorCloud()}catch(ex){toast('分科迁移未完成：'+ex.message);v2Report='未完成，旧主档保持有效：'+ex.message}finally{syncBusy=false;render()}return;}
if(t.dataset.open){openLesson(t.dataset.open);return}if(t.dataset.nextquiz){if(syncBusy||importing||answerSaving)return;const l=getLesson(lessonId);if(l){const next=retakeQuiz?quizItems(l).findIndex((_,i)=>!quizResults[i]):quizProgress(state,l).next;if(next>=0){activeQuizIndex=next;questionResult=null;quizInput='';render();}}return}if(t.dataset.mathModule){if(!['all',...MATH_MODULES.map(m=>m.id)].includes(t.dataset.mathModule))return;selectedLanguage='math';selectedMathModule=t.dataset.mathModule;listLimit=50;render();return}if(t.dataset.math){selectedLanguage='math';selectedMathModule=mathModule(getLesson(lessonId))?.id||'all';navigate('library');return}if(t.dataset.page){navigate(t.dataset.page);return}if(t.dataset.filter){selectedLanguage=t.dataset.filter;selectedMathModule='all';listLimit=50;render();return}if(t.dataset.speak){speech(decodeURIComponent(t.dataset.speak),t.dataset.lang||'ro');return}if(t.dataset.addcard){const [lid,index]=t.dataset.addcard.split(':');await appendCard(lid,Number(index)).catch(()=>{});return}if(t.dataset.grade){if(answerSaving)return;t.disabled=true;await handleAnswerSubmit(t.dataset.grade).catch(()=>{});return}if(t.dataset.flip){cardRevealed=!cardRevealed;render();return}if(t.dataset.review){const c=dueCards(state.flashcards)[0];if(c){state.flashcards=state.flashcards.map(x=>x.id===c.id?reviewCard(x,t.dataset.review==='pass'):x);cardRevealed=false;await save().catch(()=>{});render()}return}
if(t.dataset.export){saveLocalFile(JSON.stringify(await snapshot(),null,2),`LinguaDesk_Backup_${dateLocal()}.json`);toast('JSON 备份已开始下载。');return}
if(t.dataset.import){try{const val=$('import-area').value;if(!val.trim())throw Error('请先粘贴课程 JSON。');await importLessons(val)}catch(ex){toast(`导入失败：${ex.message}`)}return}
if(t.dataset.queueRetry){try{t.disabled=true;await syncQueued()}catch(ex){toast('队列仍保留：'+ex.message)}return}
if(t.dataset.queueExport){saveLocalFile(queueExport(),`LinguaDesk_待同步_${dateLocal()}.json`);toast('待同步课程已导出为 JSON');return}
if(t.dataset.template){const s=template();try{await navigator.clipboard.writeText(s);toast('课程 JSON 模板已复制。')}catch{saveLocalFile(s,'LinguaDesk_import_template.json');toast('无法访问剪贴板，已改为下载模板。')}return}
if(t.dataset.sync){await syncFromClick(t);return}
if(t.dataset.disconnect){if(syncBusy||importing){toast('数据操作进行中');return;}drive.disconnect();connected=false;syncNotice=autoSyncEnabled?'自动同步暂停：请点「手动同步」续连。':'';updateBadge();render();toast('已断开当前会话的 Google 授权，离线课程仍保留。');return}
});
document.addEventListener('change',async event=>{const t=event.target;if(t.name==='chem-q'){quizInput=JSON.stringify([...document.querySelectorAll('input[name=chem-q]:checked')].map(el=>el.value));questionResult=null;const btn=document.querySelector('[data-grade]');if(btn)btn.disabled=JSON.parse(quizInput).length===0;return}if(t.name==='q'){quizInput=t.value;questionResult=null;document.querySelector('[data-grade]')?.removeAttribute('disabled');return}if((syncBusy||importing)&&(t.id==='queue-file-import'||t.id==='json-import')){toast('数据操作进行中，请稍后重试');return}if(t.id==='pub-read'){publicationReadDraft=t.checked;return;}
if(t.id==='foreground-sync'){if(syncBusy||importing){t.checked=autoSyncEnabled;return;}autoSyncEnabled=t.checked;try{localStorage.setItem(AUTO_SYNC_KEY,autoSyncEnabled?'1':'0');}catch{}syncNotice=autoSyncEnabled?(drive.isAuthorized()?'前台自动同步已开启。':'自动同步暂停：请先点一次「手动同步」。'):'前台自动同步已关闭。';const el=$('sync-result');if(el)el.textContent=syncNotice;if(autoSyncEnabled)void foreground.trigger('enabled');return;}
if(t.id==='queue-file-import'){const file=t.files?.[0];if(!file)return;try{await importLessons(await file.text())}catch(ex){toast('课程入队失败：'+ex.message)}return}if(t.id==='json-import'){const file=t.files?.[0];if(!file)return;try{const raw=JSON.parse(await file.text());if(raw.app==='LinguaDesk'&&raw.state){if(!confirm('将整份备份恢复到本机？当前本机修改会被覆盖。建议先导出备份。'))return;await replaceLocal(normalizeState(raw.state));recentBatch=null;try{localStorage.removeItem('linguadesk_recent_cloud_courses_v1')}catch{}await initRecent();render();toast('备份已恢复，请根据需要手动同步云端。')}else await importLessons(JSON.stringify(raw))}catch(ex){toast('恢复失败：'+ex.message)}return}});
document.addEventListener('input',event=>{const t=event.target;if(t.id==='import-area')dataImportDraft=t.value;if(t.id==='clientid'){dataClientDraft=t.value;if(t.value.trim().endsWith('.apps.googleusercontent.com'))warmGoogle();}if(t.id==='free-answer'){quizInput=t.value;document.querySelector('[data-grade]').disabled=!quizInput.trim()}if(t.id==='search'){window._search=t.value;listLimit=50;const loc=t.selectionStart;const focused=document.activeElement===t;render();const n=$('search');if(focused&&n){n.focus();n.setSelectionRange(loc,loc)}}});
window.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target?.dataset?.flip){cardRevealed=!cardRevealed;render()}})
}
// Avoid id collisions from import with bundled content; cloud import may introduce untrusted values rendered only after HTML escaping.
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js?v=release234',{updateViaCache:'none'}).then(reg=>reg.update()).catch(err=>console.warn('LinguaDesk SW update:',err));
try{store=await openLocalStore({emptyState:emptyState()});await initQueue(store);await reloadLocal();await initRecent();v2Report=localStorage.getItem('linguadesk_v2_manifest_id')?'上次分科快照索引：'+localStorage.getItem('linguadesk_v2_manifest_id'):null;bind();render();foreground.start();if(authConfig.clientId)warmGoogle();backNavigation.init();window.addEventListener('popstate',backNavigation.onPop);}catch(err){console.error(err);$('content').innerHTML='<div class="notice" role="alert"><strong>v2 迁移未完成</strong><p>'+e(err.message)+'</p><p>旧版数据未被删除或覆盖，请保留原 App 及备份。</p><a href="legacy-v166.html">打开旧版应急入口</a></div>';} 

bindVoiceSettings(stopInteractiveAudio);
function refreshDailyInspiration(){if(page==='home'&&lastHomeDay!==dateLocal())render();}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDailyInspiration();});
setInterval(refreshDailyInspiration,60000);



