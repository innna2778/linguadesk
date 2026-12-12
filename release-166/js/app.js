import {playBundled,cancelBundled} from './ro-voice/player.js?v=de-toast1';
import {renderGrammar} from './grammar-panel.js?v=grammar37';
import {renderReading,renderArchive} from './reading-layout.js';
import {LANGUAGE_META} from './lessons.js?v=aero8';
import {isChatOriginal,originalCatalog,vocabularyEntries,courseKey} from './course-policy.js';
import {richSectionsFor,renderRichSentences,renderRichPronunciation} from './rich-sections.js';
import {loadState,saveState,normalizeState,emptyState,dateLocal,rotationLanguage,nextLesson,gradeAnswer,makeCard,dueCards,reviewCard,validateLesson,htmlSafe as e,STORAGE_KEY,DRIVE_CONFIG_KEY,SYNC_KEY} from './engine.js?v=aero8';
import * as drive from './drive.js';
import {queueItems,enqueueLessons,pendingCount,queueExport,flushLessonQueue} from './publish-queue.js?v=queue1';

let state=loadState(),page='home',selectedLanguage='all',lessonId=null,cardRevealed=false,quizInput='',questionResult=null,activeQuizIndex=0,quizResults={},timer=null,connected=false;
let authConfig=JSON.parse(localStorage.getItem(DRIVE_CONFIG_KEY)||'{}');
let syncMeta=JSON.parse(localStorage.getItem(SYNC_KEY)||'{}');
const $=id=>document.getElementById(id);
// App v1.3: the Google Drive target is pinned by ID, not selected by duplicated name.
// When the original chat lesson is archived, prefer it over the shorter bundled reconstruction.
const lessons=()=>originalCatalog(state);
const snapshot=()=>({app:'LinguaDesk',schemaVersion:1,catalogVersion:'1.2.0',state,lessonArchive:[]});
const allSubjects=Object.keys(LANGUAGE_META);
const courseLabel=l=>l.track==='extension'?`课外拓展 ${String(l.extensionNumber??'').padStart(2,'0')}`:`第 ${l.number??'–'} 课`;
const getLesson=id=>lessons().find(l=>l.id===id);
const save=()=>{saveState(state);$('asidestatus').textContent='已保存到本机';updateBadge()};
const toast=(msg)=>{const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('show'),3200)};
const todayLabel=()=>new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date());
const langName=lang=>LANGUAGE_META[lang]?.label||lang;
const targetAttrs=lang=>`lang="${e(lang)}" dir="${lang==='he'?'rtl':'auto'}"`;
function updateBadge(){const due=dueCards(state.flashcards).length;$('due-pill').textContent=due?String(due):'';$('sync-indicator').textContent=(connected?'已连接 Google Drive':'离线保存')+(pendingCount()?' · 待同步 '+pendingCount()+' 课':'');}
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
function showRoute(route){page=route.page;lessonId=route.lessonId;questionResult=null;activeQuizIndex=0;quizResults={};quizInput='';window.scrollTo({top:0,behavior:'instant'});render()}
const backNavigation=createBackNavigation({
  history:window.history,
  standalone:window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
  apply:showRoute,
  dismiss:()=>{const dialogs=document.querySelectorAll('dialog[open]');const dialog=dialogs[dialogs.length-1];if(!dialog)return false;dialog.close();return true;},
  warn:err=>console.warn('LinguaDesk back navigation:',err)
});
function navigate(where){backNavigation.go({page:where,lessonId:null})}
function openLesson(id){backNavigation.go({page:'lesson',lessonId:id})}
function lessonCard(l,desc=''){return `<article class="lesson-card"><div class="row">${badge(l.lang,l.kind==='review'?'历史回顾':l.lang==='math'?'数学专题':'新课')}<span class="small muted">${l.minutes||8} 分钟</span></div><h3>${e(l.title)}</h3><p>${e(l.subtitle||'')}${desc?` · ${e(desc)}`:''}</p><div class="foot"><span class="small muted">${courseLabel(l)} ${state.completed[l.id]?'· 已完成':''}</span><button class="btn secondary" data-open="${e(l.id)}">开始学习 ↗</button></div></article>`}
function home(){const rotating=rotationLanguage(state.settings),primary=nextLesson(lessons(),'ro',state.completed),secondary=nextLesson(lessons(),rotating,state.completed);
const finished=Object.keys(state.completed).length,due=dueCards(state.flashcards).length;
return `<section class="hero"><div><div class="eyebrow">YOUR LEARNING DESK · ${e(todayLabel())}</div><h1>把语言与数学微课，<br>留成可以反复学习的课程。</h1><p>只收录已发布的聊天原课，配备发音、语法、答题批改与间隔复习。历史答题和复习记录继续保存。</p></div><div class="hero-art">A · 文</div></section>
<div class="grid3" style="margin-top:18px"><div class="stat"><span class="small muted">已收录课程</span><strong>${lessons().length}</strong></div><div class="stat"><span class="small muted">历史已完成记录</span><strong>${finished}</strong></div><div class="stat"><span class="small muted">待复习单词卡</span><strong>${due}</strong></div></div>
<div class="row wrap"><h2 class="blocktitle">今天建议</h2><span class="small muted">罗马尼亚语每日 + 本机语言推荐 · ${langName(rotating)}</span></div><div class="grid2">${primary?lessonCard(primary,'下一节待学罗语课程'):`<div class="notice"><strong>罗马尼亚语新课已读完</strong><br>课程库仍可反复复习。新的自动生成需要独立的内容发布服务。</div>`}${secondary?lessonCard(secondary,'当前轮换语言'):`<div class="notice"><strong>${langName(rotating)} 暂无未学新课</strong><br>可去课程库重温或导入新课。</div>`}</div>
<div class="row wrap"><h2 class="blocktitle">最近归档的聊天原课</h2><button class="btn ghost" data-page="library">打开全部课程 →</button></div><div class="gridlist">${lessons().slice(-6).reverse().map(l=>`<button class="shortcard" data-open="${e(l.id)}">${badge(l.lang,l.track==='extension'?'课外拓展':'聊天原课')}<strong>${l.track==='extension'?'':courseLabel(l)+' · '}${e(l.title)}</strong><small>${e(l.subtitle)}</small></button>`).join('')||'<div class="empty">尚无聊天原课，请从同步页面导入或恢复。</div>'}</div>
<div class="notice" style="margin-top:20px"><strong>课程来源：</strong>只收录具有聊天来源及原课文字的课程。内置示例和重编专题不再进入课库；历史答题及复习卡保持不变。</div>`}
function library(){let filtered=lessons().filter(l=>selectedLanguage==='all'||(selectedLanguage==='extension'?l.track==='extension':l.lang===selectedLanguage));const q=String(window._search||'').trim().toLowerCase();if(q)filtered=filtered.filter(l=>`${l.title}${l.subtitle}${l.vocab.map(v=>v.term+' '+v.meaning).join(' ')}`.toLowerCase().includes(q));filtered.sort((a,b)=>allSubjects.indexOf(a.lang)-allSubjects.indexOf(b.lang)||Number(a.track==='extension')-Number(b.track==='extension')||(a.extensionNumber??a.number??0)-(b.extensionNumber??b.number??0));return `<div class="eyebrow">PERSONAL ARCHIVE</div><h1 class="title">课程档案</h1><p class="sub">收录聊天原课与课外拓展。拓展课独立编号，不计入每日正式课程。</p><div class="filters"><button class="filter ${selectedLanguage==='all'?'active':''}" data-filter="all">全部 (${lessons().length})</button><button class="filter ${selectedLanguage==='extension'?'active':''}" data-filter="extension">课外拓展 (${lessons().filter(l=>l.track==='extension').length})</button>${Object.entries(LANGUAGE_META).filter(([k])=>k!=='math'||lessons().some(l=>l.lang==='math')).map(([k,m])=>`<button class="filter ${selectedLanguage===k?'active':''}" data-filter="${k}">${e(m.label)} (${lessons().filter(l=>l.lang===k).length})</button>`).join('')}</div><input class="search" id="search" placeholder="搜索语言、数学公式、概念或课程名…" value="${e(window._search||'')}" aria-label="搜索课程"><div class="gridlist" id="library-list">${filtered.map(l=>`<button class="shortcard" data-open="${e(l.id)}">${badge(l.lang,l.track==='extension'?'课外拓展':'聊天原课')}<strong>${e(l.title)}</strong><small>${courseLabel(l)} · ${e(l.subtitle||'')} ${state.completed[l.id]?'· 已掌握':''}</small></button>`).join('')||`<div class="empty">${!q&&['ko','he'].includes(selectedLanguage)?e(langName(selectedLanguage))+'首课尚未收录。这里不会用示例课占位。':'没有找到课程。'}</div>`}</div>`}
function speech(text,lang){
  const synth=window.speechSynthesis;
  const base=String(lang).toLowerCase().split(/[-_]/)[0];
  const bundled=voice=>{
    synth?.cancel();
    playBundled(text,voice,{onError:toast,onLoading:toast});
  };
  if(base==='ro'){bundled('ro');return;}
  const locale=LANGUAGE_META[lang]?.locale||'ro-RO';
  const voiceLang=code=>String(code).toLowerCase().split(/[-_]/)[0].replace(/^iw$/,'he');
  const voices=synth?.getVoices()||[];
  const v=voices.find(v=>v.lang.toLowerCase()===locale.toLowerCase())||voices.find(v=>voiceLang(v.lang)===base);
  if(base==='de'&&(!synth||!v)){bundled('de');return;}
  cancelBundled();
  if(!synth){toast('此浏览器不提供 TTS，仍可参考发音提示。');return;}
  if(!v&&(base==='ko'||base==='he')){synth.cancel();toast(`设备未提供 ${locale} 音色；已停止朗读，请参考发音提示。`);return;}
  const utter=new SpeechSynthesisUtterance(text);utter.lang=locale;utter.rate=lang==='ja'?0.92:0.85;
  if(v)utter.voice=v;else toast(`系统未列出 ${locale} 音色，尝试系统默认朗读；可能不准确。`);
  synth.cancel();synth.speak(utter);
}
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
function mathLesson(l){const stages=l.derivation||[];return `<div class="lessonview mathematics"><button class="back" data-math="1">← 返回数学专题</button><div class="row wrap">${badge('math','聊天原课')}<span class="small muted">约 ${l.minutes||8} 分钟 · ${courseLabel(l)}</span></div><h1 class="title">${e(l.title)}</h1><p class="sub">${e(l.subtitle)}</p>
<div class="math-clarify">本课属于已归档的聊天原课，具体来源见课程档案。</div>
<h2 class="chapter">01 · 概念卡片</h2><div class="vocabgrid">${vocabularyEntries(l).map(({v,i})=>`<article class="vocab math-vocab"><div class="word math-formula">${e(v.term)}</div><p>${renderReading(v.meaning)}</p>${v.detail?`<small>${renderReading(v.detail)}</small>`:''}<div class="actions"><button class="iconbtn ${isSaved(l.lang,v.term)?'saved':''}" data-addcard="${e(l.id)}:${i}" title="保存为数学复习卡" aria-label="加入概念复习卡">${isSaved(l.lang,v.term)?'✓':'＋'}</button></div></article>`).join('')}</div>
<h2 class="chapter">02 · 核心知识 <small class="ld-render-version">新版 · v1.6.6</small></h2>${renderGrammar(l,'',{math:true})}
<h2 class="chapter">03 · 分步推理与例题</h2><div class="math-steps">${stages.map((x,i)=>`<article class="math-step"><span class="math-number">${i+1}</span><div><div class="small muted">${e(x.label)}</div><div class="math-formula math-main">${e(x.formula)}</div><p>${renderReading(x.explanation)}</p></div></article>`).join('')}</div>
<h2 class="chapter">04 · 检查是否理解</h2><div class="testcard"><h3>${renderReading(l.quiz.prompt)}</h3>${l.quiz.choices?.length?l.quiz.choices.map(c=>`<label class="choice"><input type="radio" name="q" value="${e(c)}" ${quizInput===c?'checked':''}><span>${e(c)}</span></label>`).join(''):`<input class="answer" id="free-answer" placeholder="写下你的答案" value="${e(quizInput)}">`}<div class="row wrap" style="margin-top:15px"><button class="btn" data-grade="${e(l.id)}" ${quizInput?'':'disabled'}>提交并批改</button><span class="small muted">答对后记录本课掌握状态</span></div>${questionResult?`<div class="feedback ${questionResult.correct?'good':'bad'}">${questionResult.correct?'✓ 理解正确。':'暂时未答对。'} ${renderReading(questionResult.explanation)}</div>`:''}</div>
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
function lesson(){const l=getLesson(lessonId);if(!l)return `<div class="empty">课程不存在。 <button data-page="library">回课程库</button></div>`;if(l.lang==='math')return mathLesson(l);return `<div class="lessonview"><button class="back" data-page="library">← 返回课程库</button><div class="row wrap">${badge(l.lang,l.track==='extension'?'课外拓展':'聊天原课')}<span class="small muted">约 ${l.minutes||8} 分钟 · ${courseLabel(l)}</span></div><h1 class="title">${e(l.title)}</h1><p class="sub">${e(l.subtitle)}</p>
<h2 class="chapter">01 · 今日表达</h2><div class="vocabgrid">${vocabularyEntries(l).map(({v,i})=>`<article class="vocab"><div class="word" ${targetAttrs(l.lang)}>${e(v.term)}</div><p>${renderReading(v.meaning)}</p>${v.detail?`<small class="vocab-detail">${formatVocabDetail(v.detail)}</small>`:''}<div class="actions"><button class="iconbtn" data-speak="${encodeURIComponent(v.term)}" data-lang="${l.lang}" title="播放系统发音" aria-label="朗读 ${e(v.term)}">▶</button><button class="iconbtn ${isSaved(l.lang,v.term)?'saved':''}" data-addcard="${e(l.id)}:${i}" title="加入复习卡" aria-label="添加卡片">${isSaved(l.lang,v.term)?'✓':'＋'}</button></div></article>`).join('')}</div>
<h2 class="chapter">02 · 语法要点 <small class="ld-render-version">新版 · v1.6.6</small></h2>${renderRichGrammar(l)}
<h2 class="chapter">03 · 场景对话</h2>${l.dialogue.map(line=>`<div class="dialogline"><span class="circle">${e(line.speaker||'·')}</span><div style="flex:1"><strong ${targetAttrs(l.lang)}>${e(line.text)}</strong><div class="trans">${renderReading(line.translation)}</div></div><button class="iconbtn" data-speak="${encodeURIComponent(line.text)}" data-lang="${l.lang}" title="朗读这句" aria-label="朗读句子">▶</button></div>`).join('')}
${l.pronounce?.length?`<h2 class="chapter">04 · 发音专项</h2>${l.pronounce.filter(p=>!(richSectionsFor(l).listen||[]).some(x=>x.text===p.text)).map(p=>`<div class="panel row wrap" style="margin-bottom:10px"><div><b ${targetAttrs(l.lang)}>${e(p.text)}</b><div class="small muted" style="margin-top:7px">${renderReading(p.ipa)}</div></div><button class="btn secondary" data-speak="${encodeURIComponent(p.text)}" data-lang="${l.lang}">▶ 点击朗读</button></div>`).join('')}<p class="small muted">罗马尼亚语使用内置音色，德语优先使用设备德语音色、找不到时使用内置音色。内置音色初次载入需联网。IPA 可作发音参考。</p>`:''}
${renderRichPronunciation(l)}${renderArchivedSource(l)}<h2 class="chapter">${l.pronounce?.length?'05':'04'} · 互动测验</h2>${renderQuizzes(l)}<div class="controlrow"><button class="btn secondary" data-page="library">返回课程库</button><button class="btn secondary" data-page="cards">复习卡片 →</button></div></div>`}
function quizItems(l){return [l.quiz,...(Array.isArray(l.extraExercises)?l.extraExercises:[])];}
function renderQuizzes(l){const items=quizItems(l);const i=Math.min(activeQuizIndex,items.length-1);const q=items[i];const result=questionResult;return `<div class="testcard"><div class="small muted" style="margin-bottom:8px">第 ${i+1}/${items.length} 题 · 已答对 ${Object.values(quizResults).filter(Boolean).length}/${items.length} 题</div><h3>${renderReading(q.prompt)}</h3>${q.choices?.length?q.choices.map(c=>`<label class="choice"><input type="radio" name="q" value="${e(c)}" ${quizInput===c?'checked':''}><span>${e(c)}</span></label>`).join(''):`<input class="answer" id="free-answer" placeholder="在这里作答" value="${e(quizInput)}">`}<div class="row wrap" style="margin-top:15px"><button class="btn" data-grade="${e(l.id)}" ${quizInput?'':'disabled'}>提交并批改</button><span class="small muted">所有题目答对后才记录「已掌握」</span></div>${result?`<div class="feedback ${result.correct?'good':'bad'}">${result.correct?'✓ 回答正确。':'还需巩固。'} ${renderReading(result.explanation)}</div>`:''}${result?.correct&&i+1<items.length?`<div class="controlrow"><button class="btn secondary" data-nextquiz="1">下一题 →</button></div>`:''}${Object.values(quizResults).filter(Boolean).length===items.length&&items.length>1?`<div class="feedback good">全部 ${items.length} 题已答对，本课已标记为掌握。</div>`:''}</div>`;}
function cards(){const due=dueCards(state.flashcards),card=due[0];return `<div class="eyebrow">SPACED REVIEW</div><h1 class="title">复习卡片</h1><p class="sub">语言词条可尝试系统语音；数学概念卡保留公式和解释。点击卡片翻面，标记「记住」或「再复习」，复习日期将保存在本机并可同步。</p><div class="grid3" style="margin:20px 0"><div class="stat"><span class="small muted">卡片总数</span><strong>${state.flashcards.length}</strong></div><div class="stat"><span class="small muted">今天待复习</span><strong>${due.length}</strong></div><div class="stat"><span class="small muted">已有复习记录</span><strong>${state.flashcards.filter(x=>x.lastReviewed).length}</strong></div></div>${card?`<div class="cardface" data-flip="1" role="button" tabindex="0"><span class="tag">${e(langName(card.lang))}</span><div class="word" ${targetAttrs(cardRevealed?"zh-CN":card.lang)}>${e(cardRevealed?card.back:card.front)}</div><p>${e(cardRevealed?'点下方按钮记录结果':'点卡片翻面查看中文释义')}</p>${cardRevealed&&card.hint?`<span class="small muted">${renderReading(card.hint)}</span>`:''}</div><div class="controlrow">${card.lang==='math'?'':`<button class="btn secondary" data-speak="${encodeURIComponent(card.front)}" data-lang="${card.lang}">▶ 朗读</button>`}${cardRevealed?`<button class="btn secondary" data-review="fail">没记住 · 10 分钟后</button><button class="btn" data-review="pass">记住了 ✓</button>`:`<button class="btn" data-flip="1">显示答案</button>`}</div>`:`<div class="empty"><b>当前没有待复习卡片</b>从课程词汇卡点击＋添加，系统将按照记忆情况安排复习。</div>`}`}
function dataPage(){return `<div class="eyebrow">DATA & BACKUP · v1.6.6</div><h1 class="title">数据与同步</h1><p class="small"><strong>运行版本：v1.6.6</strong> · <a href="refresh-v166.html">安全刷新程序资源（保留学习记录）</a></p><p class="sub">默认离线保存。Google Drive 连接使用你自己的 Google OAuth 项目；应用不接收你的谷歌密码，授权由 Google 官方弹窗处理。</p><div class="grid2" style="margin-top:22px"><section class="panel"><h2 style="margin-top:0">本机备份</h2><p class="muted small">导出 JSON 包含测验结果、复习卡、自定义课程，及原课来源信息（不再导出内置课程）。建议升级前后各留一份备份。</p><div class="controlrow" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn" data-export="1">↓ 导出 JSON</button><label class="btn secondary" style="cursor:pointer">↑ 从 JSON 恢复<input type="file" accept=".json,application/json" id="json-import" hidden></label></div><hr class="divide"><h3>添加旧聊天课程</h3><p class="small muted">粘贴符合课程结构的 JSON；文字笔记可保存，但原聊天私有组件无法直接复制成可运行按钮。</p><div class="formrow"><textarea id="import-area" placeholder='粘贴 1 节课程的 JSON 或包含 lessons 数组的 JSON'></textarea></div><button class="btn secondary" data-import="1">导入互动课程</button><div class="controlrow" style="justify-content:flex-start"><button class="btn ghost" data-template="1">复制课程导入模板</button></div></section><section class="panel"><h2 style="margin-top:0">Google Drive 云端档案</h2><div class="notice small">只有在你部署到 HTTPS 网页并配置 Google Cloud Web OAuth 客户端后，云端同步才会启用。未配置前课程和进度仍保留在此浏览器本机。</div><div class="formrow"><label class="formlabel" for="clientid">Web OAuth Client ID</label><input id="clientid" placeholder="123456789-xxxx.apps.googleusercontent.com" value="${e(authConfig.clientId||'')}"><div class="help">公开的 OAuth 客户端标识（不是 API 密钥，也不是密码）。需在 Google Cloud 控制台授权当前 HTTPS 网站的 JavaScript 来源。</div></div><button class="btn" data-connect="1">连接我的 Google Drive</button><hr class="divide"><div class="controlrow" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn secondary" data-sync="1" ${connected?'':'disabled'}>⇄ 手动同步</button><button class="btn ghost" data-disconnect="1">断开本次授权</button></div><p id="cloudstatus" class="small muted">${e(syncMeta.lastSync?`上次成功同步：${new Date(syncMeta.lastSync).toLocaleString('zh-CN')}`:'尚未同步')}<br>绑定主档：${e(drive.CANONICAL_FILE_ID)}<br>本机聊天课：${lessons().length} 节 / 当前课程：${lessons().length} 节</p><div class="help">Google Drive 保持使用旧版“LinguaDesk · 语言学习档案”文件夹和 linguadesk-data.json；新版备份不再包含内置课程；使用 drive.file 最小文件权限，仅访问由此 OAuth 应用创建的文件。多设备冲突时先选择保留哪一版，不会静默覆盖。</div></section></div><section class="panel" style="margin-top:20px"><h2 style="margin-top:0">新课同步队列 · ${pendingCount()} 节待处理</h2><p class="small muted">单课 JSON 优先保存在本机同步队列，自动尝试写入固定 Google Drive 主档。失败保留、可重试，成功必须经过云端回读验证。</p><div class="controlrow" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn" data-queue-retry="1" ${connected&&pendingCount()?'':'disabled'}>↻ 重试待同步课程</button><button class="btn secondary" data-queue-export="1" ${pendingCount()?'':'disabled'}>↓ 导出待同步 JSON</button><label class="btn secondary" style="cursor:pointer">↑ 从单课 JSON 加入队列<input type="file" accept=".json,application/json" id="queue-file-import" hidden></label></div><div class="gridlist">${queueItems().slice().reverse().slice(0,25).map(item=>'<div class="notice small"><strong>'+e(item.lesson.id)+' · '+e(item.lesson.title||'课程')+'</strong> · '+(item.status==='synced'?'已回读验证':item.status==='failed'?'同步失败，可重试':item.status==='syncing'?'上传中':'待同步')+(item.error?'<p class="small">'+e(item.error)+'</p>':'')+'</div>').join('')||'<p class="small muted">目前没有本机队列。聊天中发布但尚未导入 App 的课程，需要先下载其 JSON 再点击上方导入。</p>'}</div><p class="help">手动同步会优先重试待处理课；队列独立保存，不会因云端学习记录刷新而被删除。</p></section><div class="notice" style="margin-top:20px"><strong>课程归档与同步说明</strong><br>当前正式课库只显示已经导入的聊天原课（${lessons().length} 节）；已退役的内置示例课不会参与课程列表。新课程可在上方粘贴课程 JSON 导入。Google Drive 同步需要先完成 OAuth 授权，再点击「手动同步」。发现本机与云端记录有差异时，应用会要求你明确选择处理方式，不会静默覆盖。</div>`}
function render(){const content=$('content');try{const html=page==='home'?home():page==='library'?library():page==='lesson'?lesson():page==='cards'?cards():dataPage();content.innerHTML=html;document.querySelectorAll('[data-page]').forEach(btn=>{if(btn.closest('#nav,.bottomnav'))btn.classList.toggle('active',btn.dataset.page===page)});updateBadge();}catch(err){console.error('LinguaDesk page render failed:',err);content.innerHTML='<div class="notice" role="alert"><strong>页面暂时无法加载</strong><br>本次页面切换没有修改学习记录。请刷新页面后重试。</div>';}}
function saveLocalFile(text,name,type='application/json'){const blob=new Blob([text],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function importLessons(input){
 const payload=JSON.parse(input);
 const entries=Array.isArray(payload)?payload:(Array.isArray(payload.lessons)?payload.lessons:(payload.lesson?[payload.lesson]:[payload]));
 if(!entries.length||entries.some(l=>!validateLesson(l)||!isChatOriginal(l)))throw Error('课程 JSON 结构或来源不完整，本次没有入队。');
 const toAdd=[];
 for(const l of entries){
  const existing=state.customLessons.find(x=>x.id===l.id||isChatOriginal(x)&&courseKey(x)===courseKey(l));
  if(existing){
   if(JSON.stringify(existing)!==JSON.stringify(l))throw Error('本机同编号课程内容不同，禁止覆盖：'+l.id);
  }else toAdd.push(l);
 }
 const count=enqueueLessons(entries); // Durable record first, then mutate local learning state.
 for(const l of toAdd)state.customLessons.push(l);
 if(toAdd.length)save();
 render();toast('课程已进入同步队列：'+count+' 节'+(connected?'；正在自动上传':'；连接后可重试'));
 if(connected&&pendingCount())void retryPending().catch(ex=>toast('待同步课程仍保留：'+ex.message));
}
async function retryPending(){
 if(!connected)throw Error('请先授权 Google Drive；待同步记录不会丢失');
 const r=await flushLessonQueue(drive);
 render();
 if(r.failed.length)throw Error(r.failed[0].id+'：'+r.failed[0].error);
 if(r.synced.length||r.already.length)toast('已回读验证云端入库：'+[...r.synced,...r.already].join('、'));
 return r;
}

function handleAnswerSubmit(id){const l=getLesson(id);if(!l)return;const qs=quizItems(l),q=qs[activeQuizIndex];if(!q)return;const r=gradeAnswer(q,quizInput);questionResult=r;quizResults[activeQuizIndex]=r.correct;state.answers[id+'::'+activeQuizIndex]={answer:quizInput,correct:r.correct,updatedAt:Date.now()};if(qs.length===1)state.answers[id]=state.answers[id+'::'+activeQuizIndex];if(qs.every((_,i)=>quizResults[i]))state.completed[id]=Date.now();else delete state.completed[id];save();render();setTimeout(()=>document.querySelector('.feedback')?.scrollIntoView({behavior:'smooth',block:'nearest'}),100)}
function appendCard(lid,idx){const l=getLesson(lid),v=l?.vocab[idx];if(!v)return;const card=makeCard(l.lang,v.term,v.meaning,v.detail);if(!isSaved(l.lang,v.term)){state.flashcards.push(card);save();toast('已加入复习卡片。');render()}else toast('这张卡已在复习库中。')}
function template(){const l={id:'en-chat-XX',lang:'en',number:100,kind:'chat-original',sourceChatId:'实际来源消息ID',sourceContent:'实际聊天原课文字（不得虚构）',title:'课程标题',subtitle:'8 分钟',minutes:8,vocab:[{term:'Good morning',meaning:'早上好',detail:'/ɡʊd ˈmɔːnɪŋ/'}],grammar:'语法讲解（保留原始文本）',grammarBlocks:[{type:'rule',title:'语法知识点',paragraphs:['分段讲解'],examples:[{text:'Good morning!',zh:'早上好！'}]}],dialogue:[{speaker:'A',text:'Good morning!',translation:'早上好！'}],quiz:{prompt:'Good morning 表示什么？',choices:['早上好','晚安'],answer:'早上好',explanation:'Good morning 用于早间问候。'},pronounce:[{text:'Good morning!',ipa:'/ɡʊd ˈmɔːnɪŋ/'}]};return JSON.stringify(l,null,2)}
async function performSync(){if(!connected)throw Error('请先授权。');const remote=await drive.findData();if(!remote){const id=await drive.pushData(snapshot(),null);syncMeta={id,lastSync:Date.now(),lastLocalStamp:state.updatedAt,lastRemoteStamp:state.updatedAt};localStorage.setItem(SYNC_KEY,JSON.stringify(syncMeta));toast('首次已上传到 Google Drive。');return}
const raw=await drive.readData(remote.id);if(raw?.app!=='LinguaDesk'||!raw.state)throw Error('云端文件不是受支持的 LinguaDesk 数据格式，已停止，未覆盖。');const remoteState=normalizeState(raw.state);const wrongPreviousFile=Boolean(syncMeta.id&&syncMeta.id!==remote.id);const localChanged=state.updatedAt>0&&state.updatedAt!==syncMeta.lastLocalStamp;const remoteContentChanged=JSON.stringify(remoteState)!==JSON.stringify(state);const remoteChanged=wrongPreviousFile||remoteState.updatedAt!==syncMeta.lastRemoteStamp||remoteContentChanged;
if(!syncMeta.id){if(state.updatedAt===0){state=remoteState;localStorage.setItem(STORAGE_KEY,JSON.stringify(state));syncMeta={id:remote.id,lastSync:Date.now(),lastLocalStamp:state.updatedAt,lastRemoteStamp:remoteState.updatedAt};localStorage.setItem(SYNC_KEY,JSON.stringify(syncMeta));render();toast('已从云端恢复全部学习记录。');return;}await conflict(remote.id,remoteState);return}
if(wrongPreviousFile){await conflict(remote.id,remoteState);return}
if(localChanged&&remoteChanged){await conflict(remote.id,remoteState);return}
if(remoteChanged&&!localChanged){state=remoteState;localStorage.setItem(STORAGE_KEY,JSON.stringify(state));syncMeta={id:remote.id,lastSync:Date.now(),lastLocalStamp:state.updatedAt,lastRemoteStamp:remoteState.updatedAt};localStorage.setItem(SYNC_KEY,JSON.stringify(syncMeta));render();toast('已拉取较新的云端记录。');return}
if(localChanged){await uploadNow(remote.id);return}
syncMeta={...syncMeta,id:remote.id,lastSync:Date.now(),lastRemoteStamp:remoteState.updatedAt,lastLocalStamp:state.updatedAt};localStorage.setItem(SYNC_KEY,JSON.stringify(syncMeta));toast('已是最新版本，无需变更。')}
async function uploadNow(fileId){
 if(fileId!==drive.CANONICAL_FILE_ID)throw Error('无法识别固定云端主档，拒绝覆盖');
 const raw=await drive.readData(fileId);
 if(raw?.app!=='LinguaDesk'||!Array.isArray(raw.state?.customLessons)||!Array.isArray(raw.lessonArchive))throw Error('云端结构异常，禁止上传');
 for(const item of raw.state.customLessons){
  const local=state.customLessons.find(x=>x.id===item.id);
  if(local&&JSON.stringify(local)!==JSON.stringify(item))throw Error('本机与云端课程冲突：'+item.id+'，禁止静默覆盖');
 }
 const combined=mergeStates(state,raw.state);
 const next={...raw,state:combined};
 const baseline=await drive.getMetadata(fileId);
 const backup=await drive.copyDataBackup(fileId,'linguadesk-data.backup-app-'+Date.now()+'.json');
 if(JSON.stringify(await drive.readData(backup.id))!==JSON.stringify(raw))throw Error('安全备份验证失败，未执行上传');
 const latest=await drive.getMetadata(fileId);
 if(latest.modifiedTime!==baseline.modifiedTime||latest.size!==baseline.size)throw Error('云端在同步过程中发生变化，请重试');
 await drive.pushData(next,fileId);
 const check=await drive.readData(fileId);
 if(JSON.stringify(check.lessonArchive)!==JSON.stringify(raw.lessonArchive))throw Error('写后核验失败：历史归档发生变化');
 for(const x of next.state.customLessons)if(!check.state.customLessons.some(y=>y.id===x.id&&JSON.stringify(y)===JSON.stringify(x)))throw Error('写后核验失败：缺少课程 '+x.id);
 state=normalizeState(check.state);localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
 syncMeta={id:fileId,lastSync:Date.now(),lastLocalStamp:state.updatedAt,lastRemoteStamp:state.updatedAt};
 localStorage.setItem(SYNC_KEY,JSON.stringify(syncMeta));render();toast('已备份、合并并回读验证云端主档');
}

function mergeStates(a,b){const local=normalizeState(a),cloud=normalizeState(b);const merged=normalizeState({...cloud,settings:{...cloud.settings,...local.settings}});merged.completed={...cloud.completed,...local.completed};for(const [key,value] of Object.entries(cloud.completed)){merged.completed[key]=Math.max(value||0,local.completed[key]||0)};merged.answers={...cloud.answers};for(const [id,answer] of Object.entries(local.answers)){if(!merged.answers[id]||(answer.updatedAt||0)>=(merged.answers[id].updatedAt||0))merged.answers[id]=answer};const cards=new Map();for(const card of [...cloud.flashcards,...local.flashcards]){const prev=cards.get(card.id);if(!prev||(card.lastReviewed||0)>=(prev.lastReviewed||0))cards.set(card.id,card)}merged.flashcards=Array.from(cards.values());const courses=new Map();for(const lesson of [...local.customLessons,...cloud.customLessons])courses.set(lesson.id,lesson);merged.customLessons=Array.from(courses.values());merged.updatedAt=Date.now();return merged}
async function conflict(fileId,remoteState){const modal=$('modal');$('modal-content').innerHTML=`<h2>发现两份不同的学习记录</h2><p class="sub">本机修改时间：${state.updatedAt?new Date(state.updatedAt).toLocaleString('zh-CN'):'未修改'}<br>云端修改时间：${remoteState.updatedAt?new Date(remoteState.updatedAt).toLocaleString('zh-CN'):'未知'}</p><p>为避免丢失课程或进度，请明确选择一个版本。建议先导出本机备份，再做覆盖操作。</p><div class="options"><button class="btn secondary" id="conf-export">先备份本机 JSON</button><button class="btn" id="conf-remote">使用云端版本（替换本机）</button><button class="btn secondary" id="conf-local">使用本机版本（覆盖云端）</button><button class="btn secondary" id="conf-merge">合并两份记录并上传（推荐）</button><button class="btn ghost" id="conf-cancel">取消，不做任何修改</button></div>`;modal.showModal();$('conf-export').onclick=()=>saveLocalFile(JSON.stringify(snapshot(),null,2),`LinguaDesk_冲突前备份_${dateLocal()}.json`);$('conf-remote').onclick=()=>{state=remoteState;localStorage.setItem(STORAGE_KEY,JSON.stringify(state));syncMeta={id:fileId,lastSync:Date.now(),lastLocalStamp:state.updatedAt,lastRemoteStamp:state.updatedAt};localStorage.setItem(SYNC_KEY,JSON.stringify(syncMeta));modal.close();render();toast('已恢复云端版本。')};$('conf-local').onclick=async()=>{try{await uploadNow(fileId);modal.close()}catch(ex){toast(ex.message)}};$('conf-merge').onclick=async()=>{try{state=mergeStates(state,remoteState);localStorage.setItem(STORAGE_KEY,JSON.stringify(state));await uploadNow(fileId);modal.close();toast('已合并两份课程和复习记录。')}catch(ex){toast(ex.message)}};$('conf-cancel').onclick=()=>modal.close()}

function bind(){document.addEventListener('click',async event=>{const t=event.target.closest('button,[data-flip]');if(!t)return;
if(t.dataset.open){openLesson(t.dataset.open);return}if(t.dataset.nextquiz){const l=getLesson(lessonId);if(l&&activeQuizIndex+1<quizItems(l).length){activeQuizIndex++;questionResult=null;quizInput='';render()}return}if(t.dataset.math){selectedLanguage='math';navigate('library');return}if(t.dataset.page){navigate(t.dataset.page);return}if(t.dataset.filter){selectedLanguage=t.dataset.filter;render();return}if(t.dataset.speak){speech(decodeURIComponent(t.dataset.speak),t.dataset.lang||'ro');return}if(t.dataset.addcard){const [lid,index]=t.dataset.addcard.split(':');appendCard(lid,Number(index));return}if(t.dataset.grade){handleAnswerSubmit(t.dataset.grade);return}if(t.dataset.flip){cardRevealed=!cardRevealed;render();return}if(t.dataset.review){const c=dueCards(state.flashcards)[0];if(c){state.flashcards=state.flashcards.map(x=>x.id===c.id?reviewCard(x,t.dataset.review==='pass'):x);cardRevealed=false;save();render()}return}
if(t.dataset.export){saveLocalFile(JSON.stringify(snapshot(),null,2),`LinguaDesk_Backup_${dateLocal()}.json`);toast('JSON 备份已开始下载。');return}
if(t.dataset.import){try{const val=$('import-area').value;if(!val.trim())throw Error('请先粘贴课程 JSON。');importLessons(val)}catch(ex){toast(`导入失败：${ex.message}`)}return}
if(t.dataset.queueRetry){try{t.disabled=true;await retryPending()}catch(ex){toast('队列仍保留：'+ex.message)}return}
if(t.dataset.queueExport){saveLocalFile(queueExport(),`LinguaDesk_待同步_${dateLocal()}.json`);toast('待同步课程已导出为 JSON');return}
if(t.dataset.template){const s=template();try{await navigator.clipboard.writeText(s);toast('课程 JSON 模板已复制。')}catch{saveLocalFile(s,'LinguaDesk_import_template.json');toast('无法访问剪贴板，已改为下载模板。')}return}
if(t.dataset.connect){try{const val=$('clientid')?.value?.trim();authConfig.clientId=val;localStorage.setItem(DRIVE_CONFIG_KEY,JSON.stringify(authConfig));await drive.authorize(val);connected=true;updateBadge();toast('Google 连接成功。点击手动同步以读取或上传学习档案。');render();if(pendingCount())void retryPending().catch(ex=>toast('队列待处理：'+ex.message))}catch(ex){toast(ex.message)}return}
if(t.dataset.sync){try{t.disabled=true;toast('正在安全检查云端版本…');if(pendingCount())await retryPending();if(!pendingCount())await performSync()}catch(ex){toast(ex.message);t.disabled=false}return}
if(t.dataset.disconnect){drive.disconnect();connected=false;updateBadge();render();toast('已断开当前会话的 Google 授权，离线课程仍保留。');return}
});
document.addEventListener('change',async event=>{const t=event.target;if(t.name==='q'){quizInput=t.value;questionResult=null;document.querySelector('[data-grade]')?.removeAttribute('disabled');return}if(t.id==='queue-file-import'){const file=t.files?.[0];if(!file)return;try{importLessons(await file.text())}catch(ex){toast('课程入队失败：'+ex.message)}return}if(t.id==='json-import'){const file=t.files?.[0];if(!file)return;try{const raw=JSON.parse(await file.text());if(raw.app==='LinguaDesk'&&raw.state){if(!confirm('将整份备份恢复到本机？当前本机修改会被覆盖。建议先导出备份。'))return;state=normalizeState(raw.state);save();render();toast('备份已恢复，请根据需要手动同步云端。')}else importLessons(JSON.stringify(raw))}catch(ex){toast('恢复失败：'+ex.message)}return}});
document.addEventListener('input',event=>{const t=event.target;if(t.id==='free-answer'){quizInput=t.value;document.querySelector('[data-grade]').disabled=!quizInput.trim()}if(t.id==='search'){window._search=t.value;const loc=t.selectionStart;const focused=document.activeElement===t;render();const n=$('search');if(focused&&n){n.focus();n.setSelectionRange(loc,loc)}}});
window.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target?.dataset?.flip){cardRevealed=!cardRevealed;render()}})
}
// Avoid id collisions from import with bundled content; cloud import may introduce untrusted values rendered only after HTML escaping.
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js?v=166-back1',{updateViaCache:'none'}).then(reg=>reg.update()).catch(err=>console.warn('LinguaDesk SW update:',err));
bind();render();backNavigation.init();window.addEventListener('popstate',backNavigation.onPop);
