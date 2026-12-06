const assert=require('assert/strict');
const vm=require('vm');
const fs=require('fs');
const crypto=require('crypto');
const path=require('path');
const script=fs.readFileSync(path.join(__dirname,'../Code.gs'),'utf8');
const lesson={
 id:'ro-chat-01',lang:'ro',number:1,title:'a fi',sourceChatId:'romanian-chat-lesson-01',
 kind:'chat-original',sourceContent:'原课文字',sourceCapture:'transcribed',vocab:[{term:'este',meaning:'is'}],grammar:'a fi',
 dialogue:[{speaker:'A',text:'Este?',translation:'是吗？'}],
 quiz:{prompt:'___',choices:['sunt','este','ești'],answer:'este',explanation:'正确变位。'}
};
const manifest=(complete=true)=>({schemaVersion:1,inventoryComplete:complete,chatTasksActive:false,lessons:[{sourceId:lesson.sourceChatId,lessonId:lesson.id,lang:'ro'}]});
function harness({complete=false,inbox=[],custom=[],built=[],chatTasksActive=false,reviewedThrough=null,expected=[{sourceId:lesson.sourceChatId,lessonId:lesson.id,lang:'ro'}]}={}){
 const files={
  archive:{doc:{app:'LinguaDesk',schemaVersion:1,state:{customLessons:custom,updatedAt:5},lessonArchive:built}},
  manifest:{doc:{schemaVersion:1,inventoryComplete:complete,chatTasksActive,reviewedThrough,lessons:expected}}
 };
 const logger=[];let calls=0;
 const fakeFile=(f,name)=>({getBlob(){return {getDataAsString(){return JSON.stringify(f.doc)}}},setContent(value){f.doc=JSON.parse(value)},getName(){return name}});
 const c={
  PropertiesService:{getScriptProperties(){return {getProperty(k){return ({OPENAI_API_KEY:'fake',DRIVE_FILE_ID:'archive',HISTORY_MANIFEST_ID:'manifest',HISTORY_INBOX_FOLDER_ID:'inbox'})[k]}}}},
  LockService:{getScriptLock(){return {waitLock(){},releaseLock(){}}}},
  DriveApp:{getFileById(id){if(!files[id])throw Error('No id '+id);return fakeFile(files[id],id+'.json')},getFolderById(id){assert.equal(id,'inbox');return{getFiles(){let i=0;const arr=inbox.map((l,n)=>fakeFile({doc:l},n+'.json'));return {hasNext(){return i<arr.length},next(){return arr[i++]}}}}}},
  Utilities:{formatDate(){return '2026-11-29'},DigestAlgorithm:{SHA_256:'SHA_256'},computeDigest(_,raw){return Array.from(crypto.createHash('sha256').update(raw).digest())}},
  Session:{getScriptTimeZone(){return'Asia/Shanghai'}},
  Logger:{log(t){logger.push(t)}},
  UrlFetchApp:{fetch(url,opts){calls++;
   const prompt=JSON.parse(opts.payload);const u=prompt.messages[1].content;const id=(u.match(/ID: ([-a-z0-9]+);/)||[])[1];const lang=id.split('-')[0];
   const l={id,lang,title:'Auto '+lang,subtitle:'s',minutes:8,vocab:[{term:'a',meaning:'a'},{term:'b',meaning:'b'},{term:'c',meaning:'c'}],grammar:'g',dialogue:[{speaker:'A',text:'Hi',translation:'Hi'}],quiz:{prompt:'Q',choices:['A','B','C'],answer:'A',explanation:'E'},pronounce:[{text:'Hi',ipa:'ipa'}]};
   return {getResponseCode(){return 200},getContentText(){return JSON.stringify({choices:[{message:{content:JSON.stringify(l)}}]})}}
  }},
  ScriptApp:{getProjectTriggers(){return []},newTrigger(){return {timeBased(){return this},everyDays(){return this},atHour(){return this},create(){}}}},
  Date,JSON,Math,Set,Map,Array,Object,String,Number,Error
 };
 vm.createContext(c);vm.runInContext(script,c);
 return {c, files,logger,get calls(){return calls}};
}
function test(name,fn){try{fn();console.log('PASS',name)}catch(e){console.error('FAIL',name);throw e}}
test('默认清单未完成：不得调用生成API',()=>{let h=harness({complete:false,inbox:[lesson]});h.c.publishDailyLessons();assert.equal(h.calls,0);assert.equal(h.files.archive.doc.state.customLessons.length,1)});
test('明确的旧课缺失：仍不得生成新课',()=>{let h=harness({complete:true});h.c.publishDailyLessons();assert.equal(h.calls,0);assert.equal(h.files.archive.doc.state.customLessons.length,0)});
test('仅同步旧课；重复运行不会重复导入',()=>{let h=harness({complete:true,inbox:[lesson]});h.c.publishDailyLessons();assert.equal(h.calls,0);assert.equal(h.files.archive.doc.state.customLessons.length,1);assert.equal(h.files.archive.doc.state.customLessons[0].id,lesson.id);h.c.publishDailyLessons();assert.equal(h.calls,0);assert.equal(h.files.archive.doc.state.customLessons.length,1)});
test('即使旧清单批准内置复习课也不算原课',()=>{const h=harness({complete:true,built:[{id:'ro-01',lang:'ro',kind:'review'}],expected:[{sourceId:'abc',lessonId:'ro-01',lang:'ro',acceptBundledReconstruction:true}]});const status=h.c.publishDailyLessons();assert.equal(h.calls,0);assert.equal(status.ready,false);assert.equal(status.pending.length,1)});
test('不明确批准的内置重编复习课不能冒充聊天原课',()=>{const h=harness({complete:true,built:[{id:'ro-01',lang:'ro',kind:'review'}],expected:[{sourceId:'abc',lessonId:'ro-01',lang:'ro'}]});h.c.publishDailyLessons();assert.equal(h.calls,0)});
test('错误的旧课元数据：必须报错、不得写入新课',()=>{const invalid={...lesson,sourceChatId:'bad'};let h=harness({complete:true,inbox:[invalid]});assert.throws(()=>h.c.publishDailyLessons(),/不匹配/);assert.equal(h.calls,0);assert.equal(h.files.archive.doc.state.customLessons.length,0)});
test('重复 ID 但内容有冲突：停止，不能覆盖历史',()=>{let h=harness({complete:true,inbox:[lesson],custom:[{...lesson,title:'旧内容'}]});assert.throws(()=>h.c.publishDailyLessons(),/禁止静默覆盖/);assert.equal(h.calls,0)});

test('聊天每日微课仍运行且未审计到当天：暂停新课',()=>{const h=harness({complete:true,inbox:[lesson],chatTasksActive:true,reviewedThrough:'2026-11-28'});h.c.publishDailyLessons();assert.equal(h.calls,0)});
test('每日聊天旧课已确认同步至当天：只同步，不调用生成API',()=>{const h=harness({complete:true,inbox:[lesson],chatTasksActive:true,reviewedThrough:'2026-11-29'});h.c.publishDailyLessons();assert.equal(h.calls,0)});
