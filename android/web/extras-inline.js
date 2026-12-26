// Injected only into the Android copy of app-release234.js, before its top-level boot.
let sandboxStatus={enabled:false,status:'读取设置中'},reminderStatus={enabled:false,time:'15:00'},lastSandboxOffer='',extrasRunning=false,extraActionBusy=false;
let productionProgressStatus='not-authorized';
const stableProgress=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stableProgress).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stableProgress(v[k])).join(',')+'}';
const sandboxPayload=s=>({version:1,updatedAt:s.updatedAt||0,completed:s.completed||{},answers:s.answers||{},flashcards:s.flashcards||[]});
function mergeSandboxProgress(a,b){
 const completed=Object.create(null),answers=Object.create(null),cards=new Map();
 const newer=(old,next,k)=>!old||(next[k]||0)>(old[k]||0)||((next[k]||0)===(old[k]||0)&&stableProgress(next)>stableProgress(old))?next:old;
 for(const s of [a,b]){
  for(const [id,t] of Object.entries(s.completed||{}))completed[id]=Math.max(completed[id]||0,t||0);
  for(const [id,value] of Object.entries(s.answers||{})){const old=answers[id];answers[id]=old&&(old.correct===true)!==(value.correct===true)?(old.correct===true?old:value):newer(old,value,'updatedAt');}
  for(const card of s.flashcards||[]){
   const prev=cards.get(card.id),winner=newer(prev,card,'lastReviewed');
   cards.set(card.id,card.fsrs6||prev?.fsrs6?review.mergeReview(prev,card,winner):winner);
  }
 }
 return {completed,answers,flashcards:[...cards.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,card])=>card),updatedAt:Math.max(a.updatedAt||0,b.updatedAt||0)};
}
// Compare only the progress of this bracketed read. Never cache across sessions.
const reuseConfirmedProgress=true;
function matchesSnapshot(raw,merged,stamp){
 if(!reuseConfirmedProgress||raw.schemaVersion!==1||!stamp.md5Checksum||!stamp.modifiedTime||!stamp.size)return false;
 const {completed,answers,flashcards}=raw.state;
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 if(!obj(completed)||!obj(answers)||!Array.isArray(flashcards))return false;
 const done=Object.entries(completed),quiz=Object.entries(answers);
 if(Math.max(done.length,quiz.length,flashcards.length)>30000||
    done.some(([k,v])=>!k||k.length>200||!Number.isSafeInteger(v)||v<0)||
    quiz.some(([k,v])=>!k||k.length>220||!obj(v))||
    flashcards.some((v,i)=>typeof v?.id!=='string'||!v.id||v.id.length>220||(i&&flashcards[i-1].id>=v.id)))return false;
 // Conservative fallback for large progress, different key order or any edit.
 const payload=s=>JSON.stringify({...sandboxPayload(s),updatedAt:0});
 const before=payload(raw.state);
 return before.length<1000000&&before===payload(merged);
}
const toneKey='linguadesk.android.syncTone';
function tonesEnabled(){
 try{return localStorage.getItem(toneKey)!=='off';}catch{return true;}
}
function androidExtrasHtml(){
 return '<section class="panel"><h2>正式档案 · 学习进度上传</h2><button class="btn secondary" data-android-action="tones" aria-pressed="'+tonesEnabled()+'">同步结果提示音 · '+(tonesEnabled()?'开':'关')+'</button><p class="small muted">可选功能：单独授权 Google Drive 文件级写入权限，只将已完成课程、答题和复习卡逐项合并到固定 LinguaDesk 主档。不会把本机整份旧档覆盖云端，也不会修改课程正文。每次真正写入前会先建立可回读备份。</p><p id="android-production-progress-status" class="small muted" role="status">未授权进度上传；课程同步仍可只读使用</p><div class="controlrow"><button class="btn" data-android-action="progress-write">授权并上传领先进度</button></div><p class="help">如果 Google 拒绝 drive.file 对旧档案的写入权限，将安全停止，不会自动升级为整个 Drive 的读写授权。</p></section>'+ 
 '<section class="panel"><h2>Android · 隔离测试双向同步</h2><p class="small muted">选择自己的测试 Google 账号后，将本机学习完成记录、测验答案、复习卡上传至该账号的独立应用数据区。不会上传课程正文、修改网页版生产主档或删除云端文件。后台约每 30 分钟运行，受网络、电量及系统限制。</p><p id="android-sandbox-status" class="small muted" role="status">'+e(sandboxStatus.status)+'</p><div class="controlrow" style="flex-wrap:wrap"><button class="btn" data-android-action="enable">授权 / 续连测试同步</button><button class="btn secondary" data-android-action="now" '+(sandboxStatus.enabled?'':'disabled')+'>立即同步测试进度</button><button class="btn ghost" data-android-action="disable" '+(sandboxStatus.enabled?'':'disabled')+'>关闭测试同步</button></div><p class="help">关闭后停止后台任务，不删除本机记录，也不删除先前创建的测试快照。</p></section>'+
 '<section class="panel"><h2>原生每日学习提醒</h2><p class="small muted">在每天指定时间附近提醒一次，已完成今日建议时不发送。关闭系统通知或省电可能影响到达时间。</p><label class="formlabel" for="android-reminder-time">提醒时间（本机时区）</label><input id="android-reminder-time" type="time" value="'+e(reminderStatus.time||'15:00')+'"><p id="android-reminder-status" class="small muted">'+(reminderStatus.enabled?'已开启':'未开启')+'</p><div class="controlrow"><button class="btn" data-android-action="reminder-on">开启 / 更新提醒</button><button class="btn ghost" data-android-action="reminder-off">关闭提醒</button></div></section>';
}
function renderAndroidStatus(){
 const p=document.getElementById('android-production-progress-status');if(p)p.textContent=productionProgressStatus==='synced'?'学习进度已写入并通过云端回读':productionProgressStatus==='already'?'云端已包含本机全部有效学习进度':productionProgressStatus==='authorized'?'已授权进度写入：下次前台同步可自动上传新增学习成果':'尚未授权上传生产进度；云端课程同步仍为只读';
 const s=document.getElementById('android-sandbox-status');if(s)s.textContent=(sandboxStatus.enabled?'已开启 · ':'')+sandboxStatus.status+(sandboxStatus.lastSync?' · '+new Date(sandboxStatus.lastSync).toLocaleString('zh-CN'):'');
 const r=document.getElementById('android-reminder-status');if(r)r.textContent=reminderStatus.enabled?'已开启 · '+reminderStatus.time:'未开启';
 for(const el of document.querySelectorAll('[data-android-action="now"],[data-android-action="disable"]'))el.disabled=!sandboxStatus.enabled||extraActionBusy;
}
async function offerSandboxProgress(){
 if(!sandboxStatus.enabled||!nativeWidgetReady)return;
 const raw=JSON.stringify(sandboxPayload(state));if(raw===lastSandboxOffer)return;
 lastSandboxOffer=raw;
 try{await nativeRpc('sandboxOffer',{progress:raw});}catch(err){if(lastSandboxOffer===raw)lastSandboxOffer='';sandboxStatus.status=err.message;renderAndroidStatus();throw err;}
}
async function applySandboxProgress(){
 if(!sandboxStatus.enabled||syncBusy||importing||document.hidden||page==='lesson'||page==='cards')return;
 syncBusy=true;let changed=false;
 try{
  const cloud=await nativeRpc('sandboxRead');if(!cloud||cloud.version!==1||!cloud.updatedAt)return;
  const local=await store.progress(),merged=mergeSandboxProgress(local,cloud),next={...local,...merged};
  if(stableProgress(sandboxPayload(local))!==stableProgress(sandboxPayload(next))){await store.saveProgress(next);await reloadLocal();changed=true;}
 }catch(err){sandboxStatus.status='测试合并未完成，保留本机：'+err.message;}
 finally{syncBusy=false;if(changed)render();}
}
async function refreshAndroidExtras(){
 if(extrasRunning||extraActionBusy||document.hidden)return;extrasRunning=true;
 try{
  sandboxStatus=await nativeRpc('sandboxStatus');reminderStatus=await nativeRpc('reminderStatus');renderAndroidStatus();
  if(sandboxStatus.enabled){await offerSandboxProgress();await applySandboxProgress();renderAndroidStatus();}
 }catch(err){console.warn('Android extra status unavailable');}finally{extrasRunning=false;}
}
function syncTone(success){if(tonesEnabled())void nativeRpc('syncTone',{success}).catch(()=>{});}
function syncError(err){return /Unable to resolve host|UnknownHostException/i.test(err.message)?'无法解析 Google Drive 域名，请检查网络或 DNS。恢复连接后请重新同步以确认进度。':err.message;}
async function androidAction(t){
 if(extraActionBusy||syncBusy||importing){toast('请等待本次数据操作完成');return;}
 extraActionBusy=true;t.disabled=true;
 try{
  const action=t.dataset.androidAction;
  if(action==='tones'){
   const enabled=!tonesEnabled();
   localStorage.setItem(toneKey,enabled?'on':'off');
   t.setAttribute('aria-pressed',String(enabled));
   t.textContent='同步结果提示音 · '+(enabled?'开':'关');
  }else if(action==='progress-write'){
   await nativeRpc('authorizeProgressWrite');productionProgressStatus='authorized';
   const local=await store.progress();
   const result=await submitProgress({progress:JSON.stringify(sandboxPayload(local))});
   productionProgressStatus=result.uploaded?'synced':'already';
   syncTone(true);toast(result.uploaded?'领先学习进度已合并上传并回读验证':'云端已包含本机有效学习进度');
  }else if(action==='enable'){
   sandboxStatus=await nativeRpc('sandboxEnable');lastSandboxOffer='';await offerSandboxProgress();await nativeRpc('sandboxNow');toast('已启用隔离测试同步');
  }else if(action==='disable'){
   sandboxStatus=await nativeRpc('sandboxDisable');lastSandboxOffer='';toast('已关闭后台测试同步，本机学习记录保留');
  }else if(action==='now'){
   lastSandboxOffer='';await offerSandboxProgress();await nativeRpc('sandboxNow');toast('测试同步已排队，完成状态将在此更新');
  }else{
   const time=document.getElementById('android-reminder-time')?.value||reminderStatus.time||'15:00';
   reminderStatus=await nativeRpc('reminderConfigure',{enabled:action==='reminder-on',time});toast(reminderStatus.enabled?'系统学习提醒已开启':'系统学习提醒已关闭');
  }
 }catch(err){if(t.dataset.androidAction==='progress-write')syncTone(false);toast(syncError(err));}
 finally{extraActionBusy=false;t.disabled=false;renderAndroidStatus();void refreshAndroidExtras();}
}

// Only this pre-PATCH conflict is safe to retry. Unconfirmed writes never retry blindly.
async function submitProgress(args){
 try{return await nativeRpc('progressSyncWrite',args)}
 catch(error){
  if(!error.message.includes('云端档案同步期间被修改'))throw error;
  return nativeRpc('progressSyncWrite',args);
 }
}
