import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// Synthetic cross-device progress only; no production Drive writes in CI.
const extras=fs.readFileSync(new URL('../web/extras-inline.js', import.meta.url),'utf8');
const ctx=vm.createContext({});
vm.runInContext(extras+'\nthis.mergeProgress=mergeSandboxProgress;this.stable=stableProgress;',ctx);
const progressA={updatedAt:10,completed:{'ro-chat-03':10},answers:{'ro-chat-03::0':{answer:'ești',correct:true,updatedAt:10}},flashcards:[{id:'ro:Salut!',lastReviewed:20,level:3}]};
const progressB={updatedAt:90,completed:{'ja-chat-04':80},answers:{'ro-chat-03::0':{answer:'bad',correct:false,updatedAt:90}},flashcards:[{id:'ro:Salut!',lastReviewed:10,level:1},{id:'he:שלום',lastReviewed:null,level:0}]};
const ab=ctx.mergeProgress(progressA,progressB);
assert.deepEqual(Object.keys(ab.completed).sort(),['ja-chat-04','ro-chat-03']);
assert.equal(ab.answers['ro-chat-03::0'].correct,true,'newer wrong answer must not erase success');
assert.equal(ab.flashcards.find(x=>x.id==='ro:Salut!').level,3,'later reviewed card wins');
assert.equal(ab.flashcards.length,2);
assert.equal(ctx.stable(ab),ctx.stable(ctx.mergeProgress(progressB,progressA)),'merge must commute');
assert.equal(ctx.stable(ab),ctx.stable(ctx.mergeProgress(ab,ab)),'merge must be idempotent');
const drive=fs.readFileSync(new URL('../app/src/main/java/com/linguadesk/preview/NativeDrive.kt',import.meta.url),'utf8');
const activity=fs.readFileSync(new URL('../app/src/main/java/com/linguadesk/preview/MainActivity.kt',import.meta.url),'utf8');
const prep=fs.readFileSync(new URL('../tools/prepare_web.py',import.meta.url),'utf8');
assert.match(drive,/const val PROGRESS_WRITE_SCOPE = "https:\/\/www.googleapis.com\/auth\/drive.file"/);
assert.match(drive,/private const val CANONICAL =/); // fixed production file ID
assert.match(drive,/val media="\$BASE\/files\/\$CANONICAL\?alt=media"/);
assert.match(drive,/copy\?fields=id,name,parents/);
assert.match(drive,/备份回读不一致/);
assert.match(drive,/上传后完整回读不一致/);
assert.match(activity,/"authorizeProgressWrite"/);
assert.match(activity,/"progressSyncWrite"/);
assert.match(drive,/\/about\?fields=user\(permissionId\)/);
assert.match(drive,/driveAboutUser\(readAccess\)[\s\S]*driveAboutUser\(value\)[\s\S]*verifySameDriveUser\(reader,writeUser\)/);
assert.doesNotMatch(drive,/account==readAccount/);
assert.match(activity,/drive\.connectProgressWrite\(token\)/);
assert.match(activity,/runOnUiThread \{ finishAuth\(true,/);
assert.match(prep,/progressWriteStatus/);
console.log('PASS: RC28 progress merge and protected upload wiring');

for(const outcome of ['uploaded','already','offline']){
 const tones=[];
 const simulation=vm.createContext({
  syncBusy:false,importing:false,toast:()=>{},store:{progress:async()=>({})},
  nativeRpc:async(method,args)=>{
   if(method==='syncTone')tones.push(args.success);
   if(method==='progressSyncWrite'){
    if(outcome==='offline')throw Error('Unable to resolve host');
    return {uploaded:outcome==='uploaded'};
   }
  }
 });
 vm.runInContext(extras+'\nrenderAndroidStatus=()=>{}; refreshAndroidExtras=()=>{};',simulation);
 await simulation.androidAction({dataset:{androidAction:'progress-write'}});
 assert.deepEqual(tones,[outcome!=='offline']);
 assert.match(simulation.syncError(Error('Unable to resolve host')),/DNS/);
}
console.log('PASS: one upload tone per result');
