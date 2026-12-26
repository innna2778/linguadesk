// Run with node android/tests/sync-l1.mjs. No credentials, network or real data.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
const root=new URL('../../',import.meta.url);
const read=file=>fs.readFileSync(new URL(file,root),'utf8');
const app=execFileSync('python3',['-c',`
from android.tools.prepare_web import prepare_app
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil,contextlib,io
with TemporaryDirectory() as d:
 p=Path(d)/'app-release234.js'
 shutil.copyfile('release-166/js/'+p.name,p)
 with contextlib.redirect_stdout(io.StringIO()): prepare_app(Path('.'),Path(d))
 print(p.read_text())
`],{cwd:root,encoding:'utf8'});
execFileSync(process.execPath,['--input-type=module','--check'],{input:app});
function part(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i);
 assert(i>=0&&j>i,a);
 return s.slice(i,j).replace(/^export /gm,'');
}
const code=read('android/web/extras-inline.js')+'\n'+
 part(read('release-166/js/engine.js'),'export const APP_SCHEMA','export function loadState')+
 part(read('release-166/js/learning-progress-241.js'),'export function mergeAnswerRecords','export function subjectProgress')+
 part(app,'async function performSync()', 'function canAutoSync')+
 part(app,'async function withSyncLock','const foreground=createForegroundSync')+
 part(app,'async function pullPublished(', 'async function downloadSubject')+
 '\nthis.stableProgress=stableProgress;renderAndroidStatus=refreshAndroidExtras=()=>{};';
const blank=()=>({completed:{a:1},answers:{},flashcards:[],customLessons:[],updatedAt:2});
const meta={id:'test',size:'524288',modifiedTime:'t',md5Checksum:'test'};
function fixture(fast){
 let local,cloud,stats,issue,tones,muted;
 const copy=structuredClone,noop=()=>{},empty=async()=>[];
 async function wire(stage,data,parallel=1){
  const bytes=Buffer.byteLength(JSON.stringify(data))*parallel;
  stats.requests+=parallel;stats.bytes+=bytes;
  const start=performance.now();
  await sleep(4+bytes/131072);
  stats[stage]=(stats[stage]||0)+performance.now()-start;
  return copy(data);
 }
 const ctx=vm.createContext({
  connected:true,syncBusy:false,importing:false,navigator:{onLine:true},document:{},
  currentSettings:()=>({publicationRead:true}),updateBadge:noop,render:noop,toast:noop,
  showSyncResult:noop,syncNotice:'',foreground:{markSynced:noop},checkConflict:noop,
  recentRows:()=>[1],recentBatch:[],lessons:empty,SYNC_KEY:'test',notePulled:noop,
  localStorage:{getItem:k=>k.endsWith('syncTone')?muted:null,setItem:(k,v)=>{if(k.endsWith('syncTone'))muted=v}},
  store:{progress:()=>local,fullState:()=>copy(local),summaries:empty,
   applyPublishedCourses:rows=>{
    const added=rows.filter(r=>!local.customLessons.some(l=>l.id===r.id));
    local.customLessons.push(...added);
    return {added,revised:[]};
   }},
  replaceLocal:s=>{local=ctx.state=s},
  readPublished:()=>wire('catalog',[{id:'new'}]),readAiPublished:empty,
  readChemPublished:empty,readMathModulePublished:empty,
  drive:{isAuthorized:()=>true,findData:()=>wire('meta',meta),
   getMetadata:()=>wire('meta',issue==='race'?{...meta,size:'1'}:meta),
   readData:()=>wire('download',cloud)},
  nativeRpc:async(method,args)=>{
   if(method==='syncTone')return tones.push(args.success);
   if(method==='progressWriteStatus')return issue!=='readonly';
   if(method==='authorizeProgressWrite')return wire('identity',{id:'same'},2);
   assert.equal(method,'progressSyncWrite');
   if(issue==='offline')throw Error('Unable to resolve host');
   const original=await wire('nativeRead',cloud);
   const merged=ctx.mergeSandboxProgress(original.state,JSON.parse(args.progress));
   const uploaded=ctx.stableProgress(merged)!==ctx.stableProgress(ctx.mergeSandboxProgress(original.state,original.state));
   if(uploaded){
    await wire('meta',meta);await wire('copy',{id:'backup'});
    await wire('backupRead',original);await wire('meta',meta);
    if(issue==='conflict')throw Error('modified');
    Object.assign(cloud.state,merged);await wire('patch',cloud);
    await wire('confirm',cloud);
    if(issue==='verify')throw Error('readback');
   }
   return {uploaded,verifiedState:copy(cloud.state)};
  }
 });
 vm.runInContext(fast?code:code.replace('reuseConfirmedProgress=true','reuseConfirmedProgress=false'),ctx);
 return async(route,scenario,error='')=>{
  issue=error;stats={requests:0,bytes:0};tones=[];muted=null;
  local=blank();cloud={schemaVersion:1,app:'LinguaDesk',lessonArchive:[],state:blank()};
  cloud.state.customLessons=[{id:'old',body:'x'.repeat(524288)}];
  if(scenario!=='same')local.completed.b=3;
  if(scenario==='both')cloud.state.completed.c=4;
  ctx.navigator.onLine=issue!=='offline';
  if(issue==='mute'){
   await ctx.androidAction({dataset:{androidAction:'tones'},setAttribute:noop});
   assert.equal(muted,'off');
  }
  const start=performance.now();
  if(route==='manual')await ctx.syncFromClick({});
  else await ctx.androidAction({dataset:{androidAction:'progress-write'}});
  stats.ms=performance.now()-start;
  const fail=['offline','race','conflict','verify'].includes(issue);
  assert.deepEqual(tones,issue==='mute'?[]:[!fail],route+scenario+issue);
  if(scenario!=='same')assert.equal(local.completed.b,3);
  if(fail){if(issue==='verify')assert(stats.confirm);if(issue==='conflict')assert(stats.backupRead);if(issue!=='verify')assert(!stats.patch);return stats}
  if(route==='manual'){assert(stats.catalog);assert.equal(local.customLessons[0].id,'old');
   assert.equal(local.customLessons[1].id,'new');
   if(issue==='repeat'){
    assert.equal(await ctx.pullPublished(),0);
    assert.equal(local.customLessons.length,2);
   }}
  if(issue==='readonly'){assert(!stats.nativeRead);return stats}
  assert.equal(!!stats.nativeRead,!(fast&&scenario==='same'&&route==='manual'));
  assert.equal(!!stats.patch,scenario!=='same');
  if(scenario!=='same')assert.equal(cloud.state.completed.b,3);
  if(scenario==='both'){
   assert.equal(cloud.state.completed.c,4);
   if(route==='manual')assert.equal(local.completed.c,4);
  }
  return stats;
 };
}
for(const route of ['manual','upload']){
 for(const error of ['offline','conflict','verify','mute'])await fixture(true)(route,'both',error);
}
for(const error of ['race','readonly','repeat'])await fixture(true)('manual','both',error);
const helpers=vm.createContext({});
vm.runInContext(read('android/web/extras-inline.js'),helpers);
const raw={state:blank(),schemaVersion:1};
for(const delta of [{answers:{a:{correct:true}}},{flashcards:[{id:'x'}]},{completed:{a:5}}])
 assert(!helpers.matchesSnapshot(raw,{...blank(),...delta},meta));
assert(!helpers.matchesSnapshot(raw,blank(),{}));
assert(!helpers.matchesSnapshot({...raw,schemaVersion:2},blank(),meta));
console.log('route scenario vm reuse median_ms max_ms requests bytes median_stage_ms');
for(const route of ['manual','upload'])for(const scenario of ['same','one','both'])
 for(const mode of ['cold','warm'])for(const fast of [false,true]){
  const run=fixture(fast),rows=[];
  if(mode==='warm')await run(route,scenario);
  for(let i=0;i<5;i++)rows.push(await (mode==='cold'?fixture(fast):run)(route,scenario));
  const values=k=>rows.map(x=>x[k]).sort((a,b)=>a-b);
  const median=k=>values(k)[2].toFixed(2);
  console.log(route,scenario,mode,fast,median('ms'),values('ms')[4].toFixed(2),rows[0].requests,rows[0].bytes,
   Object.keys(rows[0]).slice(2,-1).map(k=>k+'='+median(k)).join(','));
 }
