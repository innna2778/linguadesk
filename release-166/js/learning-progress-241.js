// Existing completed/answers maps remain authoritative; no format migration.
import {gradeAnswer,htmlSafe as e} from './engine.js';
import {gradeChemistry} from './chemistry-235.js';
import {independentMath} from './math-modules-240.js';
export const quizItems=l=>[l?.quiz,...(Array.isArray(l?.extraExercises)?l.extraExercises:[])].filter(Boolean);
export const gradeLessonQuiz=(l,q,input)=>((['chem','ai'].includes(l.lang)||independentMath(l))&&Array.isArray(q.correctChoices))?gradeChemistry(q,input):gradeAnswer(q,input);
export const answerKey=(id,i)=>id+'::'+i;
export function savedAnswer(state,l,i){
 const q=quizItems(l)[i];if(!q)return null;
 const a=state.answers?.[answerKey(l.id,i)],legacy=i===0?state.answers?.[l.id]:null;
 return [a,legacy].filter(x=>x?.correct===true&&typeof x.answer==='string').find(x=>{try{return gradeLessonQuiz(l,q,x.answer).correct;}catch{return false;}})||null;
}
export function quizProgress(state,l){
 const items=quizItems(l),passed=items.map((_,i)=>!!savedAnswer(state,l,i));
 return {total:items.length,passed,count:passed.filter(Boolean).length,complete:!!state.completed?.[l.id],next:passed.findIndex(x=>!x)};
}
export function recoverCompletion(state,l){
 if(state.completed[l.id])return false;
 const p=quizProgress(state,l);if(!p.total||p.count!==p.total)return false;
 state.completed[l.id]=Math.max(1,...quizItems(l).map((_,i)=>Number(savedAnswer(state,l,i)?.updatedAt)||0));return true;
}
export function recordQuizAttempt(state,l,i,input,correct,now=Date.now()){
 const items=quizItems(l);if(!items[i])return false;
 const key=answerKey(l.id,i);
 if(correct||!savedAnswer(state,l,i)){
  const record={answer:input,correct,updatedAt:now};
  state.answers[key]=record;if(items.length===1)state.answers[l.id]=record;
 }
 if(!state.completed[l.id]&&quizProgress(state,l).count===items.length&&items.length){state.completed[l.id]=now;return true;}
 return false;
}
// Correct answers already earned are stronger evidence than a later wrong review.
export function mergeAnswerRecords(local,cloud){
 const merged={...cloud};
 for(const [id,a] of Object.entries(local||{})){
  const b=merged[id];if(!b||(a?.correct===true&&b?.correct!==true)||((a?.correct===true)===(b?.correct===true)&&(a?.updatedAt||0)>=(b?.updatedAt||0)))merged[id]=a;
 }
 return merged;
}
export function subjectProgress(rows,completed){
 const formal=rows.filter(l=>l.track!=='extension'&&l.kind!=='review'&&l.resourceType!=='review');
 return {total:formal.length,count:formal.filter(l=>completed[l.id]).length};
}
export function progressBar(count,total,label){
 return '<progress class="ld-mastery-progress" value="'+count+'" max="'+Math.max(1,total)+'" aria-label="'+e(label)+'"></progress>';
}
export function lessonStatus(state,l){
 return state.completed?.[l.id]?'已完成':(state.answers?.[l.id]||state.answers?.[answerKey(l.id,0)])?'学习中':'待完成';
}
export function completionHeader(state,l){
 const p=quizProgress(state,l),done=p.complete;
 const count=done?p.total:p.count;
 return '<section class="panel ld-course-completion" aria-label="课程完成状态"><div class="row wrap"><strong>'+ (done?'✓ 已完成 · 已掌握':'课程完成进度')+'</strong><span class="small">'+(done?'100%':count+'/'+p.total+' 题')+'</span></div>'+progressBar(count,p.total,'课程完成进度 '+(done?'100%':count+'/'+p.total))+'<p class="small muted">'+(done?'完成记录已保存，可随时复习，不必重做习题。':'全部随堂测验答对后自动完成，答题进度会保存。阅读位置不等于课程完成。')+'</p></section>';
}
