/**
 * LinguaDesk old-lesson reconciliation only (v1.2, no AI generation / no API calls).
 *
 * Required Script Properties:
 *   DRIVE_FILE_ID          Existing linguadesk-data.json file id.
 *   HISTORY_MANIFEST_ID    File id of the owner-maintained history-manifest.json.
 *   HISTORY_INBOX_FOLDER_ID Folder id containing already converted old chat lessons (.json).
 *
 * IMPORTANT: Google Apps Script cannot read the owner's private ChatGPT conversations.
 * The owner must export/convert the chat lessons to JSON and list their source IDs in the
 * manifest. This publisher reconciles THAT inventory against the Drive archive, not
 * against ChatGPT servers. It fails closed if the inventory is incomplete/ambiguous.
 */
const PUBLISHER_PROPS = [
  'DRIVE_FILE_ID', 'HISTORY_MANIFEST_ID', 'HISTORY_INBOX_FOLDER_ID'
];
function requiredProperties_() {
  const p=PropertiesService.getScriptProperties();
  const missing=PUBLISHER_PROPS.filter(k=>!p.getProperty(k));
  if(missing.length)throw Error('发布器配置缺失：'+missing.join(', ')+'。为避免跳过旧课，已停止。');
  return p;
}
/**
 * Disable legacy API-driven daily publishing. Optionally install old-chat reconciliation
 * after setting Drive inventory properties. Does not generate lessons and costs no API tokens.
 */
function disableLegacyApiTriggers() {
  let deleted=0;
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction()==='publishDailyLessons') {
      ScriptApp.deleteTrigger(trigger);deleted++;
    }
  }
  Logger.log('已移除 '+deleted+' 个旧版 API 发布触发器。');
  return deleted;
}
function setupDailyTrigger() {
  // No AI/API publisher trigger must remain active.
  disableLegacyApiTriggers();
  requiredProperties_();
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction()==='syncOldLessonsOnly')ScriptApp.deleteTrigger(trigger);
  }
  ScriptApp.newTrigger('syncOldLessonsOnly').timeBased().everyDays(1).atHour(9).create();
  Logger.log('已安装仅用于旧课收件箱的每日同步触发器。新课仍由 ChatGPT 每日任务生成。');
}
function driveJson_(id,label) {
  try { return JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')); }
  catch(e) { throw Error(label+' 无法读取或 JSON 无效：'+e.message); }
}
function validateArchive_(doc) {
  if(!doc||doc.app!=='LinguaDesk'||!doc.state||
     !Array.isArray(doc.state.customLessons)){
    throw Error('Google Drive 主存档格式不符合 LinguaDesk，已停止。');
  }
  return doc;
}
function validateManifest_(manifest) {
  if(!manifest||manifest.schemaVersion!==1||!Array.isArray(manifest.lessons)){
    throw Error('旧课清单格式无效，需要 schemaVersion:1 和 lessons 数组。');
  }
  if(!manifest.lessons.length)throw Error('旧课清单为空，不能认定历史已同步。');
  const seenIds=new Set(),seenSources=new Set();
  for(const x of manifest.lessons){
    if(!x||typeof x.sourceId!=='string'||!x.sourceId.trim()||
       typeof x.lessonId!=='string'||!x.lessonId.trim()||
       !['ro','en','ja','de','fr'].includes(x.lang)){
      throw Error('旧课清单存在不完整项，需要 sourceId、lessonId、lang。');
    }
    if(seenIds.has(x.lessonId)||seenSources.has(x.sourceId)){
      throw Error('旧课清单包含重复 lessonId 或 sourceId：'+x.lessonId);
    }
    seenIds.add(x.lessonId);seenSources.add(x.sourceId);
  }
  // This flag must be set by the owner AFTER ALL old chat lessons are inventoried.
  if(typeof manifest.inventoryComplete!=='boolean'){
    throw Error('旧课清单没有 inventoryComplete 标志，停止发布。');
  }
  if(typeof manifest.chatTasksActive!=='boolean'){
    throw Error('旧课清单必须明确 chatTasksActive：已有 ChatGPT 每日微课任务是否仍运行。');
  }
  if(manifest.chatTasksActive&&manifest.reviewedThrough!=null&&!/^\d{4}-\d{2}-\d{2}$/.test(manifest.reviewedThrough)){
    throw Error('reviewedThrough 必须是 YYYY-MM-DD 或 null。');
  }
  return manifest;
}
function parseImport_(file) {
  const name=file.getName();
  if(!/\.json$/i.test(name))return [];
  let raw;
  try{raw=JSON.parse(file.getBlob().getDataAsString('UTF-8'));}
  catch(e){throw Error('旧课收件箱文件 '+name+' JSON 不合法：'+e.message);}
  const entries=Array.isArray(raw)?raw:(Array.isArray(raw.lessons)?raw.lessons:[raw]);
  if(!entries.length)throw Error('旧课导入文件 '+name+' 为空。');
  return entries;
}
function validateImportedLesson_(lesson,manifestIndex) {
  if(!lesson||typeof lesson.id!=='string'||typeof lesson.lang!=='string'||
     !lesson.title||!Array.isArray(lesson.vocab)||!lesson.vocab.length||
     !lesson.vocab.every(v=>v&&v.term&&v.meaning)||
     !lesson.grammar||!Array.isArray(lesson.dialogue)||!lesson.dialogue.length||
     !lesson.quiz||!lesson.quiz.prompt||!Array.isArray(lesson.quiz.choices)||
     !lesson.quiz.choices.includes(lesson.quiz.answer)||!lesson.quiz.explanation){
    throw Error('旧课数据结构不完整：'+(lesson&&lesson.id||'无ID'));
  }
  const src=lesson.sourceChatId;
  const expected=manifestIndex[lesson.id];
  if(!expected||typeof src!=='string'||src!==expected.sourceId||lesson.lang!==expected.lang){
    throw Error('导入课 '+lesson.id+' 与旧课清单 sourceId/语言不匹配。');
  }
  // An import is a converted transcription, not proof of a verbatim rendering.
  if(!['transcribed','reviewed-reconstruction','user-pasted-original'].includes(lesson.sourceCapture)){
    throw Error('旧课 '+lesson.id+' 缺 sourceCapture 标记（transcribed / reviewed-reconstruction / user-pasted-original）。');
  }
}
function digest_(value) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(value));
  return bytes.map(b=>('0'+(b<0?b+256:b).toString(16)).slice(-2)).join('');
}
function archiveEquals_(left,right){return digest_(left)===digest_(right)}
function collectImports_(folderId,manifestIndex) {
  const files=DriveApp.getFolderById(folderId).getFiles();
  const imported=[];const seen=new Map();
  while(files.hasNext()){
    const file=files.next();
    if(!/\.json$/i.test(file.getName()))continue;
    for(const lesson of parseImport_(file)){
      validateImportedLesson_(lesson,manifestIndex);
      if(seen.has(lesson.id)&&!archiveEquals_(seen.get(lesson.id),lesson)){
        throw Error('旧课收件箱内有同一 ID 的不同版本：'+lesson.id+'。请先解决冲突。');
      }
      if(!seen.has(lesson.id)){seen.set(lesson.id,lesson);imported.push(lesson);}
    }
  }
  return imported;
}
function verifiedHistory_(state,manifest,bundled=[]) {
  const imported=new Map(state.customLessons.map(l=>[l.id,l]));
  const bundledReviews=new Map(bundled.filter(l=>l.kind==='review').map(l=>[l.id,l]));
  const pending=[];
  for(const x of manifest.lessons){
    const lesson=imported.get(x.lessonId);
    // Built-in review lessons, and custom lessons without provenance, do NOT pass.
    const importedOkay=lesson&&lesson.sourceChatId===x.sourceId&&lesson.lang===x.lang&&
      ['transcribed','reviewed-reconstruction','user-pasted-original'].includes(lesson.sourceCapture);
    const prior=bundledReviews.get(x.lessonId);
    const approvedReview=x.acceptBundledReconstruction===true&&prior&&prior.lang===x.lang;
    // Only an explicit owner opt-in counts a built-in reconstructed review.
    if(!importedOkay&&!approvedReview)pending.push(x);
  }
  return pending;
}
/**
 * Reconcile converted old lessons from Drive into the MAIN Drive app archive.
 * The function is idempotent. If it cannot trust the manifest or imported files,
 * nothing is overwritten; it never calls the text-generation API.
 */
function reconcileHistory_(props) {
  const file=DriveApp.getFileById(props.getProperty('DRIVE_FILE_ID'));
  const manifest=validateManifest_(driveJson_(props.getProperty('HISTORY_MANIFEST_ID'),'旧课清单'));
  const lookup={};for(const row of manifest.lessons)lookup[row.lessonId]=row;
  const imports=collectImports_(props.getProperty('HISTORY_INBOX_FOLDER_ID'),lookup);
  const doc=validateArchive_(driveJson_(props.getProperty('DRIVE_FILE_ID'),'主存档'));
  const originalHash=digest_(doc);
  const existing=new Map(doc.state.customLessons.map(l=>[l.id,l]));
  const bundled=new Set((doc.lessonArchive||[]).map(l=>l.id));
  let appended=0;
  for(const lesson of imports){
    if(bundled.has(lesson.id)){
      throw Error('旧课 '+lesson.id+' 与内置课 ID 重复；请将导入课改用独立 ID（如 ro-chat-01）。');
    }
    if(existing.has(lesson.id)){
      if(!archiveEquals_(existing.get(lesson.id),lesson)){
        throw Error('旧课 '+lesson.id+' 已在云端但内容不同；禁止静默覆盖。');
      }
    } else {
      doc.state.customLessons.push(lesson);existing.set(lesson.id,lesson);appended++;
    }
  }
  // Save verified incremental imports even if some old lessons are still missing.
  if(appended){
    // Browser syncs can still race with this script (DriveApp has no compare-and-swap).
    // Re-read before write and abort on a concurrent change.
    const recent=validateArchive_(driveJson_(props.getProperty('DRIVE_FILE_ID'),'最新主存档'));
    if(digest_(recent)!==originalHash){
      throw Error('检测到其他设备正在修改云端档案，已暂停同步；请先在 App 导出备份，再重试。');
    }
    recent.state.customLessons.push(...imports.filter(l=>!recent.state.customLessons.some(v=>v.id===l.id)));
    recent.state.updatedAt=Date.now();
    file.setContent(JSON.stringify(recent));
  }
  const latest=validateArchive_(driveJson_(props.getProperty('DRIVE_FILE_ID'),'同步后主存档'));
  const pending=verifiedHistory_(latest.state,manifest,latest.lessonArchive||[]);
  const today=Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'yyyy-MM-dd');
  const fresh=!manifest.chatTasksActive||(manifest.reviewedThrough&&manifest.reviewedThrough>=today);
  return {ready:Boolean(manifest.inventoryComplete&&pending.length===0&&fresh),
    inventoryComplete:manifest.inventoryComplete,chatReviewFresh:Boolean(fresh),pending,imported:appended,
    verified:manifest.lessons.length-pending.length,total:manifest.lessons.length};
}
function syncOldLessonsOnly() {
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    // This utility can run without an API key; it never generates new lessons.
    const p=PropertiesService.getScriptProperties();
    for(const k of ['DRIVE_FILE_ID','HISTORY_MANIFEST_ID','HISTORY_INBOX_FOLDER_ID']){
      if(!p.getProperty(k))throw Error('缺少 '+k);
    }
    const status=reconcileHistory_(p);
    Logger.log('历史课同步结果：'+JSON.stringify(status));
    return status;
  }finally{lock.releaseLock()}
}
/**
 * Retained for compatibility with existing triggers. Never calls OpenAI API.
 * It only reconciles already prepared old lessons when inventory is configured.
 */
function publishDailyLessons() {
  Logger.log('旧 API 生成功能已停用。请运行 disableLegacyApiTriggers；每日新课由 ChatGPT 任务产生。');
  const p=PropertiesService.getScriptProperties();
  if (PUBLISHER_PROPS.every(k=>p.getProperty(k))) return syncOldLessonsOnly();
  Logger.log('旧课清单尚未配置，未作任何操作。');
  return {ready:false,reason:'legacy-publisher-disabled'};
}
