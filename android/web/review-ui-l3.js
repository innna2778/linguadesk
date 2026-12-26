// Injected in the Android entry module to share its current lesson and transactional save.
import * as review from './review-l3.js';
let reviewTab='due',reviewShown=null,reviewTicket='',reviewLimit=15,reviewPending=null;
const errorRows=()=>Object.values(state.reviewErrors||{}).sort((a,b)=>b.at-a.at);
function reviewHome(){
 const count=errorRows().filter(x=>!x.resolved).length;
 return '<div class="ld3-home"><button class="btn" data-ld3="due">开始复习 · '+dueCards(state.flashcards).length+'</button><button class="btn secondary" data-ld3="errors">待订正 · '+count+'</button></div>';
}
function cards(){
 const now=Date.now(),budget=review.minutes(),all=state.flashcards;
 const {card,due,waiting,seen}=review.queue(all,now,budget);
 const rows=errorRows(),todo=rows.filter(x=>!x.resolved);
 const done=rows.filter(x=>x.resolved);
 const tab=(id,title)=>`<button class="btn secondary" aria-pressed="${id===reviewTab}" data-ld3="${id}">${title}</button>`;
 const head=`<div class="eyebrow">FSRS · 6</div><h1 class="title">智能复习</h1>
 <div class="ld3-row">${tab('due','到期 '+due)}${tab('errors','错题本 '+todo.length)}${tab('fixed','已订正 '+done.length)}</div>`;
 let body='';
 if(reviewTab!=='due'){
  const items=reviewTab==='errors'?todo:done;
  body='<p class="sub">错题本保存在本机。答对原题即可订正，复习卡评分单独记录。</p>';
  for(const row of items.slice(0,reviewLimit)){
   const saved=all.some(c=>c.id===review.errorCardId(row));
   body+=`<article class="panel"><div class="ld3-label">${e(row.title)} · 第 ${Number(row.index)+1} 题 · 错 ${Number(row.count)} 次</div>
    <h3>${e(row.prompt)}</h3><p>上次作答 · ${e(row.input)}</p>
    <details><summary>查看答案与解析</summary><p>${e(row.answer)}</p><p>${e(row.explanation)}</p></details>
    <div class="ld3-row"><button class="btn" data-ld3="retry" data-row="${e(row.id)}">回原题重做</button>
    <button class="btn secondary" data-ld3="make" data-row="${e(row.id)}" ${saved?'disabled':''}>${saved?'已制卡':'加入复习'}</button></div></article>`;
  }
  if(items.length>reviewLimit)body+='<button class="btn secondary" data-ld3="more">显示更多</button>';
  if(!items.length)body+='<div class="empty">'+(reviewTab==='errors'?'目前没有待订正的题目':'答对错题后会在这里保留记录')+'</div>';
 }else{
  if(reviewShown?.id!==card?.id||reviewShown?.lastReviewed!==card?.lastReviewed)cardRevealed=false;
  reviewShown=card;
  reviewTicket=review.newEventId();
  body=`<p class="sub">共 ${all.length} 张 · 今日已学新卡 ${seen} 张 · 目标记忆保持率 90%</p>
   <div class="ld3-row"><label for="ld3-budget">每日新卡预算</label><select id="ld3-budget">${[5,10,20,0].map(n=>`<option value="${n}" ${n===budget?'selected':''}>${n?n+' 分钟 · '+n*2+' 张':'不限'}</option>`).join('')}</select></div>
   <p class="small muted">优先复习到期旧卡。新卡按每张 30 秒估算。${waiting?'另有 '+waiting+' 张新卡等待。':''}</p>`;
  if(card){
   const prob=review.estimate(card,now);
   body+=`<div class="cardface" role="button" tabindex="0" data-flip="1">
    <span class="tag">${e(langName(card.lang))} · ${card.lastReviewed?'复习':'新卡'}</span>
    <div class="word" dir="auto">${e(cardRevealed?card.back:card.front)}</div>
    ${cardRevealed&&card.hint?'<p>'+renderReading(card.hint)+'</p>':''}
    <p>${cardRevealed?'回想刚才的难度，再选择评分':'先回想答案，再点卡片翻面'}</p></div>
    <div class="ld3-row">${cardRevealed?'':'<button class="btn" data-flip="1">显示答案</button>'}
    ${!card.origin&&!['math','chem','ai'].includes(card.lang)?`<button class="btn secondary" data-speak="${encodeURIComponent(card.front)}" data-lang="${e(card.lang)}">朗读</button>`:''}
    ${card.origin?'<button class="btn secondary" data-ld3="origin">回原题</button>':''}</div>`;
   if(cardRevealed)body+=`<div class="ld3-grades">${review.grades.map((label,i)=>`<button data-ld3="grade" data-score="${i+1}" data-ticket="${reviewTicket}"><strong>${label}</strong><small>${review.preview(card,i+1,now)}后</small></button>`).join('')}</div><p class="small muted">完全没想起来选「忘记」。想起来但很吃力选「困难」。</p>`;
   if(prob!==null)body+=`<p class="small muted">已复习 ${card.fsrs6.events.length} 次 · 当前预计记得的概率 ${Math.round(prob*100)}%</p>`;
  }else{
   const next=all.filter(c=>c.dueAt>now).sort((a,b)=>a.dueAt-b.dueAt)[0];
   body+=`<div class="empty">${waiting?'今日新卡预算已用完，可调整上限。':'本轮复习完成。'}${next?'下次到期 · '+e(new Date(next.dueAt).toLocaleString()):''}
   <div class="ld3-row"><button class="btn secondary" data-ld3="due">刷新</button><button class="btn secondary" data-page="library">去课程库</button></div></div>`;
  }
 }
 return '<section class="ld3">'+head+body+'</section>';
}
async function reviewAction(t){
 if(syncBusy||importing||answerSaving||lookupSaving||extraActionBusy)return;
 const action=t.dataset.ld3,row=state.reviewErrors?.[t.dataset.row];
 if(['due','errors','fixed'].includes(action)){
  reviewTab=action;reviewLimit=15;cardRevealed=false;
  if(page==='cards')render();else navigate('cards');
  return;
 }
 if(page!=='cards')return;
 if(action==='more'){reviewLimit+=15;render();return}
 if(action==='retry'||action==='origin'){
  const target=action==='retry'?row:reviewShown?.origin;
  if(!target||!lessons().some(l=>l.id===target.lesson)){toast('原课尚未保存在本机');return}
  reviewPending=target;openLesson(target.lesson);return;
 }
 answerSaving=true;
 try{
  if(action==='make'&&row){
   if(state.flashcards.some(c=>c.id===review.errorCardId(row)))return;
   const lesson=await store.getCourse(row.lesson);
   if(page!=='cards')return;
   if(!lesson||!review.sameQuestion(row,quizItems(lesson)[row.index]))throw Error('原题已更新，请回到课程核对');
   state.flashcards.push(review.errorCard(row));
  }else if(action==='grade'&&cardRevealed&&reviewShown&&t.dataset.ticket===reviewTicket){
   const i=state.flashcards.indexOf(reviewShown);
   if(i<0)return;
   state.flashcards[i]=review.rate(reviewShown,Number(t.dataset.score),Date.now(),reviewTicket);
   reviewTicket='';cardRevealed=false;
  }else return;
  await save();render();
  if(action==='make')toast('已加入复习');
 }catch(err){toast(err.message||'未保存，请重试')}
 finally{answerSaving=false}
}
function prepareRetry(l){
 const target=reviewPending;reviewPending=null;
 if(!target||target.lesson!==l?.id)return false;
 const q=quizItems(l)[target.index];
 if(!review.sameQuestion(target,q)){toast('原题已更新，已打开课程供核对');return false}
 activeQuizIndex=target.index;
 retakeQuiz=!!state.completed[l.id]||quizProgress(state,l).passed[activeQuizIndex];
 return true;
}
function focusRetry(){
 const box=document.querySelector('#content .testcard');
 if(!box)return;
 box.closest('.lessonview')?.lookupPage?.(box.closest('.ldr-page')?.dataset.key);
 box.scrollIntoView({block:'center',behavior:'instant'});
}
