import {publishMathModuleLesson,checkMathModuleLesson} from './math-module-publication-240.js';
import {independentMath} from './math-modules-240.js';
import {publishAiLesson,checkAiLesson} from './ai-publication-239.js';
import {hasApprovedSource} from './approved-source.js';
import {publishChemLesson,checkChemLesson} from './chem-publication-235.js';
import {publishLesson} from './publication-pub4.js';
// Persistent, non-destructive lesson publishing queue for LinguaDesk.
// Stored independently of learner state; failures cannot discard the source lesson.
export const QUEUE_KEY='linguadesk_lesson_publish_queue_v1';
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const valid=l=>Boolean(l&&typeof l.id==='string'&&l.id.trim()&&typeof l.lang==='string'&&Number.isInteger(l.number)&&(l.number>0||l.lang==='chem'&&l.track==='extension'&&l.number===0)&&l.kind==='chat-original'&&hasApprovedSource(l)&&[l.sourceContent,l.sourceRaw].some(x=>typeof x==='string'&&x.trim())&&Array.isArray(l.vocab)&&l.vocab.length&&Array.isArray(l.dialogue)&&l.quiz&&Array.isArray(l.quiz.choices));
let db=null,cache=[];
export async function initQueue(store){db=store;cache=await db.queue()}
export function queueItems(){return structuredClone(cache)}
async function put(items){await db.putQueue(items);cache=structuredClone(items);}
export async function enqueueLessons(lessons){
 const items=queueItems();let added=0;
 // All-or-nothing: detect conflicts before writing any queued items.
 for(const l of lessons){
  if(l?.lang==='chem')checkChemLesson(l);
  if(l?.lang==='ai')checkAiLesson(l);
  if(independentMath(l)||/^math-(atg|la04)-/.test(l?.id||''))checkMathModuleLesson(l);
  if(!valid(l))throw Error('课程缺失必要字段，无法入队：'+String(l?.id||'无 ID'));
  const prior=items.find(x=>x.lesson.id===l.id);
  if(prior&&!eq(prior.lesson,l))throw Error('同 ID 课程版本不同，不能覆盖排队文件：'+l.id);
 }
 for(const l of lessons)if(!items.some(x=>x.lesson.id===l.id)){items.push({lesson:l,status:'pending',attempts:0,error:'',createdAt:Date.now(),updatedAt:Date.now()});added++;}
 await put(items);return added;
}
async function mark(id,changes){const items=queueItems();const row=items.find(x=>x.lesson.id===id);if(row){Object.assign(row,changes,{updatedAt:Date.now()});await put(items)}}
export const pendingCount=()=>queueItems().filter(x=>x.status!=='synced').length;
export const queueExport=()=>JSON.stringify({schemaVersion:1,lessons:queueItems().filter(x=>x.status!=='synced').map(x=>x.lesson)},null,2);
function validDoc(doc){return !!(doc&&doc.app==='LinguaDesk'&&doc.state&&Array.isArray(doc.state.customLessons)&&Array.isArray(doc.lessonArchive)&&doc.state.completed&&doc.state.answers&&Array.isArray(doc.state.flashcards)&&doc.state.settings);}
function validateReadback(before,after,lesson){
 if(!validDoc(after)||!eq(before.lessonArchive,after.lessonArchive))throw Error('历史归档变动，验真失败');
 for(const old of before.state.customLessons)if(!after.state.customLessons.some(l=>l.id===old.id&&eq(l,old)))throw Error('旧课程丢失或变更：'+old.id);
 for(const key of Object.keys(before.state))if(key!=='updatedAt'&&key!=='customLessons'&&!eq(before.state[key],after.state[key]))throw Error('学习记录被修改：'+key);
 if(!after.state.customLessons.some(l=>l.id===lesson.id&&eq(l,lesson)))throw Error('回读未发现新课：'+lesson.id);
}
export async function flushLessonQueue(drive,{base=[]}={}){
 const result={synced:[],already:[],failed:[]};
 for(const item of queueItems().filter(x=>x.status!=='synced')){
  const l=item.lesson;await mark(l.id,{status:'syncing',error:'',attempts:(item.attempts||0)+1});
  try{const r=await (independentMath(l)?publishMathModuleLesson:l.lang==='ai'?publishAiLesson:l.lang==='chem'?publishChemLesson:publishLesson)(drive,l,{base});await mark(l.id,{status:'synced',syncedAt:Date.now(),error:'',publicationId:r.id||null});result[r.already?'already':'synced'].push(l.id);}
  catch(err){const msg=String(err?.message||err).slice(0,500);await mark(l.id,{status:'failed',error:msg});result.failed.push({id:l.id,error:msg});break;}
 }return result;
}

