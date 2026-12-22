import {hasApprovedSource} from './approved-source.js';
// LinguaDesk 2.0: non-destructive, indexed local storage and reversible cloud partitioning.
export const LEGACY_KEY='linguadesk_state_v1', LEGACY_QUEUE='linguadesk_lesson_publish_queue_v1';
export const DB_NAME='LinguaDesk-v2', SHARD_SIZE=50;
export const SUBJECTS=['en','ja','de','fr','ro','ko','he','math'];
export const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const equal=(a,b)=>stable(a)===stable(b);
export const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typeof x==='string'?x:stable(x))))).map(n=>n.toString(16).padStart(2,'0')).join('');
const clone=x=>structuredClone(x);
// Explicit owner-approved one-way revisions. Do not infer permission from a lesson's own metadata.
const approvedRevisions=Object.freeze({"math-chat-10":{"from":"7c9fe82caf5f0c31edca3a07370d3f9f27776ef5c2cfa1e50c6b9fda50c1133b","to":"fda9e1895c90fa1176fd58ac183d347fb5474db6d276fd41b9c57cf14383678f"},"de-chat-07":{"from":"ca0d9907b51226459ad33b1d68e25ddbc41325e2df867f2649fe7ea9379eb843","to":"161f3c0d20108206b06d0c5066fa732098e82d9b9a0b4faf31c9f36c5e0bab88"}});
export async function approvedCourseRevision(before,after){
 if(!before||!after||before.id!==after.id||before.lang!==after.lang||before.number!==after.number||before.sourceDate!==after.sourceDate||before.kind!=='chat-original'||after.kind!=='chat-original'||before.track==='extension'||after.track==='extension')return false;
 const r=Object.hasOwn(approvedRevisions,before.id)&&approvedRevisions[before.id];if(!r)return false;
 return await hash({type:'courses',items:[before]})===r.from&&await hash({type:'courses',items:[after]})===r.to;
}

const check=(ok,msg)=>{if(!ok)throw new Error(msg)};
const isOriginal=l=>!!(l&&l.kind==='chat-original'&&typeof l.id==='string'&&typeof l.lang==='string'&&Number.isInteger(l.number)&&l.number>=0&&[l.sourceContent,l.sourceRaw].some(s=>typeof s==='string'&&s.trim())&&hasApprovedSource(l));
const courseKey=l=>l.track==='extension'?`${l.lang}:extension:${l.series||l.id}:${l.extensionNumber??l.id}`:`${l.lang}:${l.number}`;
const quality=l=>(l.sourceCapture==='user-pasted-original'?4:0)+(l.sourceRaw?2:0)+(l.richSections?1:0);
export function summary(l,position){const {id,lang,number,title,subtitle,minutes,kind,track,series,extensionNumber}=l;return {id,lang,number,title,subtitle,minutes,kind,track,series,extensionNumber,position,original:isOriginal(l),quality:quality(l),vocab:(l.vocab||[]).map(({term,meaning})=>({term,meaning}))};}
export function visibleCatalog(rows){const by=new Map();for(const l of rows){if(!l.original)continue;const k=courseKey(l),p=by.get(k);if(!p||l.quality>p.quality)by.set(k,l);}return [...by.values()];}
export function validateState(s){check(s&&typeof s==='object'&&Array.isArray(s.customLessons),'课程档案结构错误');for(const k of ['completed','answers','settings'])check(s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k]),'学习记录缺失：'+k);check(Array.isArray(s.flashcards),'复习卡缺失');const ids=new Set();for(const l of s.customLessons){check(l&&typeof l.id==='string'&&l.id.trim()&&!ids.has(l.id),'课程 ID 缺失或重复：'+l?.id);ids.add(l.id);}return s;}
export function splitState(s){validateState(s);const {customLessons,...progress}=s;return {progress,rows:customLessons.map((l,i)=>({id:l.id,position:i,lesson:l})),index:customLessons.map(summary)};}
export function assembleState(progress,rows){return {...progress,customLessons:[...rows].sort((a,b)=>a.position-b.position).map(r=>r.lesson)};}
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
const done=tx=>new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||Error('本机数据库事务失败'))});
const stores=['courses','index','progress','queue','meta'];
function openDB(name){return new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{for(const s of stores){if(!r.result.objectStoreNames.contains(s)){const st=r.result.createObjectStore(s,{keyPath:s==='courses'||s==='index'||s==='queue'?'id':'key'});if(s==='index')st.createIndex('lang','lang');}}};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('请关闭其他 LinguaDesk 页面后重试'));});}
function legacyRaw(storage,key){return storage.getItem(key);}
function parseLegacy(raw,fallback){if(raw===null)return clone(fallback);try{return JSON.parse(raw)}catch{throw Error('旧档案无法解析，未迁移或覆盖任何记录');}}
export async function openLocalStore({storage=localStorage,emptyState,name=DB_NAME}={}){
 const db=await openDB(name);let serial=Promise.resolve(),revision=0,progressCache={};
 const read=async(s,key)=>{const t=db.transaction(s,'readonly');return request(key===undefined?t.objectStore(s).getAll():t.objectStore(s).get(key));};
 const rawState=legacyRaw(storage,LEGACY_KEY),rawQueue=legacyRaw(storage,LEGACY_QUEUE);
 const fingerprint=await hash([rawState,rawQueue]);
 const initial=await read('meta','migration');
 if(!initial){
  const source=validateState(parseLegacy(rawState,emptyState));const queue=parseLegacy(rawQueue,[]);check(Array.isArray(queue)&&queue.every(x=>x?.lesson?.id)&&new Set(queue.map(x=>x.lesson.id)).size===queue.length,'旧同步队列异常，停止迁移');
  const {rows,index,progress}=splitState(source);const tx=db.transaction(stores,'readwrite'),finished=done(tx);
  const current=await request(tx.objectStore('meta').get('migration'));if(current){tx.abort();await finished.catch(()=>{});db.close();return openLocalStore({storage,emptyState,name});}
  for(const r of rows)tx.objectStore('courses').add(r);for(const r of index)tx.objectStore('index').add(r);
  for(const [key,value] of Object.entries(progress))tx.objectStore('progress').put({key,value});
  for(const item of queue)tx.objectStore('queue').add({id:item.lesson.id,item});
  tx.objectStore('meta').put({key:'migration',fingerprint,verified:false});tx.objectStore('meta').put({key:'revision',value:0});await finished;
 }
 const marker=await read('meta','migration');check(marker.fingerprint===fingerprint,'检测到旧版 App 在迁移后写入了记录。请保留两份档案，不自动覆盖。');
 const progress=async()=>Object.fromEntries((await read('progress')).map(x=>[x.key,x.value]));
 const full=async()=>{const t=db.transaction(['progress','courses'],'readonly');const [p,r]=await Promise.all([request(t.objectStore('progress').getAll()),request(t.objectStore('courses').getAll())]);return assembleState(Object.fromEntries(p.map(x=>[x.key,x.value])),r);};
 if(!marker.verified){const source=validateState(parseLegacy(rawState,emptyState));check(equal(await full(),source),'迁移回读与旧档案不一致，停止切换');const q=parseLegacy(rawQueue,[]);const got=(await read('queue')).map(x=>x.item);check(equal([...got].sort((a,b)=>a.lesson.id.localeCompare(b.lesson.id)),[...q].sort((a,b)=>a.lesson.id.localeCompare(b.lesson.id))),'同步队列回读失败');const tx=db.transaction('meta','readwrite'),f=done(tx);tx.objectStore('meta').put({...marker,verified:true});await f;}
 revision=(await read('meta','revision')).value;progressCache=await progress();
 // Serial writes, with a shared database revision to detect stale tabs instead of losing data.
 function write(names,fn,onCommit=()=>{}){const run=async()=>{const tx=db.transaction([...new Set([...names,'meta'])],'readwrite'),f=done(tx);try{const rev=await request(tx.objectStore('meta').get('revision'));check(rev?.value===revision,'另一页面已经修改数据库，请关闭旧页面并刷新');fn(tx);tx.objectStore('meta').put({key:'revision',value:revision+1});await f;revision++;onCommit();}catch(e){try{tx.abort()}catch{}await f.catch(()=>{});throw e;}};const p=serial.then(run);serial=p.catch(()=>{});return p;}
 const store={
  async progress(){await serial;return progress()}, async fullState(){await serial;return full()},
  async summaries(){await serial;return (await read('index')).sort((a,b)=>a.position-b.position)},
  async getCourse(id){await serial;return (await read('courses',id))?.lesson||null},
  async queue(){await serial;return (await read('queue')).map(x=>x.item)},
  async saveProgress(next){const {customLessons,...p}=clone(next);await write(['progress'],tx=>{const fields=new Set([...Object.keys(progressCache),...Object.keys(p)]);const s=tx.objectStore('progress');for(const key of fields){if(!Object.hasOwn(p,key))s.delete(key);else if(!equal(progressCache[key],p[key]))s.put({key,value:p[key]});}},()=>{progressCache=p;});},
  async addCourses(courses){const current=await store.summaries(),ids=new Set(current.map(x=>x.id));const data=[];for(const l of courses){check(!ids.has(l.id),'课程 ID 冲突：'+l.id);ids.add(l.id);data.push({id:l.id,position:current.length+data.length,lesson:clone(l)});}if(!data.length)return;await write(['courses','index'],tx=>{for(const r of data){tx.objectStore('courses').add(r);tx.objectStore('index').add(summary(r.lesson,r.position));}});},
  // Apply a fully validated cloud listing as one local transaction. Old bodies are retained
  // in meta, and no progress, answers, flashcards, settings, or pending queue is touched.
  async applyPublishedCourses(courses){
   await serial;const current=await read('courses'),byId=new Map(current.map(r=>[r.id,r])),seen=new Set(),added=[],revised=[],data=[],backups=[];
   for(const l of courses){
    check(!seen.has(l.id),'重复增量课：'+l.id);seen.add(l.id);
    const prior=byId.get(l.id);
    if(prior){
     if(equal(prior.lesson,l))continue;
     check(await approvedCourseRevision(prior.lesson,l),'未经授权的同 ID 课程修订：'+l.id);
     data.push({id:l.id,position:prior.position,lesson:clone(l)});revised.push(l);
     backups.push({key:'course-revision:'+l.id+':'+await hash({type:'courses',items:[prior.lesson]}),lesson:clone(prior.lesson),replacementHash:await hash({type:'courses',items:[l]}),archivedAt:Date.now()});
    }else{
     check(![...byId.values()].some(r=>r.lesson.id!==l.id&&isOriginal(r.lesson)&&isOriginal(l)&&courseKey(r.lesson)===courseKey(l)),'同科同编号课程冲突：'+l.id);
     const row={id:l.id,position:current.length+added.length,lesson:clone(l)};byId.set(l.id,row);data.push(row);added.push(l);
    }
   }
   if(data.length)await write(['courses','index'],tx=>{
    for(const r of data){tx.objectStore('courses').put(r);tx.objectStore('index').put(summary(r.lesson,r.position));}
    for(const backup of backups)tx.objectStore('meta').add(backup);
   });
   return {added,revised};
  },
  async replaceState(next){const {progress:p,rows,index}=splitState(clone(next));await write(['courses','index','progress'],tx=>{for(const s of ['courses','index','progress'])tx.objectStore(s).clear();for(const r of rows)tx.objectStore('courses').add(r);for(const r of index)tx.objectStore('index').add(r);for(const [key,value] of Object.entries(p))tx.objectStore('progress').put({key,value});},()=>{progressCache=p;});},
  async putQueue(items){await write(['queue'],tx=>{for(const item of items)tx.objectStore('queue').put({id:item.lesson.id,item:clone(item)});});},
  close(){db.close()}
 };return store;
}
export async function partitionDocument(doc,{shardSize=SHARD_SIZE,maxBytes=1024*1024}={}){
 check(doc?.app==='LinguaDesk'&&Array.isArray(doc.lessonArchive),'主档案结构错误');validateState(doc.state);check(Number.isInteger(shardSize)&&shardSize>0,'分片大小无效');
 const {state,lessonArchive,...header}=doc;const {customLessons,...progress}=state;
 const groups=new Map();for(const l of customLessons){const lang=SUBJECTS.includes(l.lang)?l.lang:'other';const bucket=Number.isInteger(l.number)&&l.number>0?Math.floor((l.number-1)/shardSize):0;const track=l.track==='extension'?'extension':'formal';const key=`${lang}-${track}-${String(bucket*shardSize+1).padStart(6,'0')}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(l);}
 const parts=[];async function add(key,payload){const digest=await hash(payload);parts.push({key,hash:digest,name:`ld-v2-${key}-${digest}.json`,payload,bytes:new TextEncoder().encode(stable(payload)).length});}
 for(const [key,items] of [...groups].sort(([a],[b])=>a.localeCompare(b))){items.sort((a,b)=>(a.number??0)-(b.number??0)||a.id.localeCompare(b.id));let chunk=[],bytes=0,i=0;for(const l of items){const size=new TextEncoder().encode(stable(l)).length;if(chunk.length&&(chunk.length>=shardSize||bytes+size>maxBytes)){await add('courses-'+key+'-'+i++,{type:'courses',items:chunk});chunk=[];bytes=0;}chunk.push(l);bytes+=size;}if(chunk.length)await add('courses-'+key+'-'+i,{type:'courses',items:chunk});}
 for(let i=0;i<lessonArchive.length;i+=shardSize)await add('legacy-archive-'+String(i).padStart(6,'0'),{type:'archive',offset:i,items:lessonArchive.slice(i,i+shardSize)});
 for(const key of Object.keys(progress).sort())await add('progress-'+key.replace(/[^a-zA-Z0-9_-]/g,'_'),{type:'progress',key,value:progress[key]});
 const manifest={app:'LinguaDesk',schemaVersion:2,legacySchema:header,sourceHash:await hash(doc),order:customLessons.map(l=>l.id),catalog:visibleCatalog(customLessons.map(summary)).map(({vocab,...r})=>({...r,search:vocab.map(v=>`${v.term??''} ${v.meaning??''}`).join(' ')})),parts:parts.map(({key,hash,name,bytes})=>({key,hash,name,bytes}))};
 return {manifest,parts};
}
export async function restorePartitions(manifest,load){check(manifest?.app==='LinguaDesk'&&manifest.schemaVersion===2&&Array.isArray(manifest.parts),'分科索引格式错误');const courses=new Map(),archive=[],progress={};for(const p of manifest.parts){const obj=await load(p);check(await hash(obj)===p.hash,'分片校验失败：'+p.key);if(obj.type==='courses'){for(const l of obj.items){check(!courses.has(l.id),'分片课程重复：'+l.id);courses.set(l.id,l);}}else if(obj.type==='archive'){for(let i=0;i<obj.items.length;i++){check(!Object.hasOwn(archive,obj.offset+i),'历史分片重复');archive[obj.offset+i]=obj.items[i];}}else if(obj.type==='progress'){check(!Object.hasOwn(progress,obj.key),'进度分片重复');Object.defineProperty(progress,obj.key,{value:obj.value,enumerable:true});}else throw Error('未知分片类型');}
 check(courses.size===manifest.order.length&&new Set(manifest.order).size===manifest.order.length&&manifest.order.every(id=>courses.has(id)),'索引与课程不一致');const doc={...manifest.legacySchema,state:{...progress,customLessons:manifest.order.map(id=>courses.get(id))},lessonArchive:archive};check(await hash(doc)===manifest.sourceHash,'完整档案还原校验失败');return doc;
}

