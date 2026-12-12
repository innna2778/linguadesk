// Persistent, non-destructive lesson publishing queue for LinguaDesk.
// Stored independently of learner state; failures cannot discard the source lesson.
export const QUEUE_KEY='linguadesk_lesson_publish_queue_v1';
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const valid=l=>Boolean(l&&typeof l.id==='string'&&l.id.trim()&&typeof l.lang==='string'&&Number.isInteger(l.number)&&l.number>0&&l.kind==='chat-original'&&typeof l.sourceChatId==='string'&&[l.sourceContent,l.sourceRaw].some(x=>typeof x==='string'&&x.trim())&&Array.isArray(l.vocab)&&l.vocab.length&&Array.isArray(l.dialogue)&&l.quiz&&Array.isArray(l.quiz.choices));
let db=null,cache=[];
export async function initQueue(store){db=store;cache=await db.queue()}
export function queueItems(){return structuredClone(cache)}
async function put(items){await db.putQueue(items);cache=structuredClone(items);}
export async function enqueueLessons(lessons){
 const items=queueItems();let added=0;
 // All-or-nothing: detect conflicts before writing any queued items.
 for(const l of lessons){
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
export async function flushLessonQueue(drive){
 const result={synced:[],already:[],failed:[]};
 for(const item of queueItems().filter(x=>x.status!=='synced')){
  const lesson=item.lesson;await mark(lesson.id,{status:'syncing',error:'',attempts:(item.attempts||0)+1});
  try{
   const remote=await drive.findData();
   if(!remote||remote.id!==drive.CANONICAL_FILE_ID)throw Error('无法访问固定主档案');
   const before=await drive.readData(remote.id);
   if(!validDoc(before))throw Error('云端 JSON 的必要字段缺失，拒绝写入');
   const existing=before.state.customLessons.find(l=>l.id===lesson.id);
   if(existing){
    if(!eq(existing,lesson))throw Error('同 ID 云端课文不同，需人工核对');
    await mark(lesson.id,{status:'synced',syncedAt:Date.now(),error:''});result.already.push(lesson.id);continue;
   }
   if(before.state.customLessons.some(l=>l.lang===lesson.lang&&l.kind==='chat-original'&&l.track!=='extension'&&lesson.track!=='extension'&&l.number===lesson.number))throw Error('云端已有同语言、同编号的不同原课');
   const newDoc=JSON.parse(JSON.stringify(before));newDoc.state.customLessons.push(lesson);newDoc.state.updatedAt=Date.now();
   const baseline=await drive.getMetadata(remote.id);
   if(baseline?.name!=='linguadesk-data.json')throw Error('目标文件名不匹配');
   const backup=await drive.copyDataBackup(remote.id,'linguadesk-data.backup-queue-'+Date.now()+'-'+lesson.id+'.json');
   if(!eq(await drive.readData(backup.id),before))throw Error('云端备份回读与原文件不一致');
   const fresh=await drive.getMetadata(remote.id);
   if(fresh.modifiedTime!==baseline.modifiedTime||fresh.size!==baseline.size)throw Error('并发修改发生：保留待同步课，等待重试');
   await drive.pushData(newDoc,remote.id);
   const after=await drive.readData(remote.id);validateReadback(before,after,lesson);
   await mark(lesson.id,{status:'synced',syncedAt:Date.now(),backupId:backup.id,error:''});result.synced.push(lesson.id);
  }catch(err){
   const msg=String(err?.message||err).slice(0,500);
   await mark(lesson.id,{status:'failed',error:msg});result.failed.push({id:lesson.id,error:msg});break;
  }
 }
 return result;
}
