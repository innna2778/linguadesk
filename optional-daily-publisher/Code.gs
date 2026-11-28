/**
 * OPTIONAL: automatic daily lesson publisher for an OWNER-RUN Google Apps Script.
 * Required Script Properties: OPENAI_API_KEY, DRIVE_FILE_ID. Does not expose secrets to PWA.
 * The daily trigger runs in the timezone set in the Apps Script project's settings.
 * This is an optional integration; it is NOT active just because the source is in the zip.
 */
const MODEL = 'gpt-4.1-mini';
const LANGS = ['en','ja','de','fr'];
const META = {ro:'罗马尼亚语 A0→A1',en:'英式英语中级、文学评论与自然表达',ja:'日本語 JLPT N1、自然书面与口语语感',de:'德语 A0→A1',fr:'法语 A0→A1'};
function setupDailyTrigger() {
  const p=PropertiesService.getScriptProperties();
  if(!p.getProperty('OPENAI_API_KEY')||!p.getProperty('DRIVE_FILE_ID'))throw Error('请先在「项目设置 → 脚本属性」填写 OPENAI_API_KEY 和 DRIVE_FILE_ID。');
  for(const trig of ScriptApp.getProjectTriggers())if(trig.getHandlerFunction()==='publishDailyLessons')ScriptApp.deleteTrigger(trig);
  ScriptApp.newTrigger('publishDailyLessons').timeBased().everyDays(1).atHour(8).create();
  Logger.log('已创建每日触发器。触发器按 Apps Script 项目时区执行，可能在 8–9 点之间运行。');
}
function publishDailyLessons() {
  const script=PropertiesService.getScriptProperties();
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    const id=script.getProperty('DRIVE_FILE_ID'),apiKey=script.getProperty('OPENAI_API_KEY');
    if(!id||!apiKey)throw Error('缺少 DRIVE_FILE_ID 或 OPENAI_API_KEY。');
    const file=DriveApp.getFileById(id),snapshot=JSON.parse(file.getBlob().getDataAsString('UTF-8'));
    if(snapshot.app!=='LinguaDesk'||!snapshot.state||!Array.isArray(snapshot.state.customLessons))throw Error('目标文件不是 LinguaDesk 课程 JSON；停止写入。');
    const tz=Session.getScriptTimeZone();
    const date=Utilities.formatDate(new Date(),tz,'yyyy-MM-dd');
    const anchor=Date.UTC(2026,10,28),today=Date.UTC(...date.split('-').map((x,i)=>i===1?Number(x)-1:Number(x)));
    const rotation=LANGS[Math.max(0,Math.floor((today-anchor)/86400000))%4];
    const lessons=[];
    for(const lang of ['ro',rotation]){
      const lessonId=`${lang}-auto-${date}`;
      if(snapshot.state.customLessons.some(l=>l.id===lessonId))continue;
      const previous=snapshot.state.customLessons.filter(l=>l.lang===lang).slice(-5).map(l=>l.title+'; '+l.vocab.map(v=>v.term).join(', '));
      const obj=requestLesson(lang,lessonId,date,previous,apiKey);
      validateLesson(obj,lang,lessonId);
      lessons.push(obj);
    }
    if(!lessons.length)return Logger.log('今天的新课已存在，不重复生成。');
    // Read again just before replacing, so existing newer app-side edits are preserved as much as practical.
    const current=JSON.parse(file.getBlob().getDataAsString('UTF-8'));
    if(current.app!=='LinguaDesk'||!current.state)throw Error('存档已变化，停止写入。');
    const existing=new Set(current.state.customLessons.map(x=>x.id));
    current.state.customLessons.push(...lessons.filter(l=>!existing.has(l.id)));
    current.state.updatedAt=Date.now();
    current.dailyPublisher={lastDate:date,lastRun:new Date().toISOString(),model:MODEL};
    file.setContent(JSON.stringify(current));
    Logger.log('新增课程：'+lessons.map(l=>l.id).join(', '));
  } finally { lock.releaseLock(); }
}
function requestLesson(lang,id,date,previous,key){
 const system=`你是语言教学编辑。必须用严格合法的 JSON 对象输出一节 8 分钟的微课，不要外层 markdown。目标语言：${META[lang]}。要包含 3–5 组规范高频词/表达、对应中文释义与可靠 IPA 或假名提示，一段自然目标语言对话配中文、一个精确语法点、一题客观可批改的三选一练习，正确答案必须逐字等于 choices 中的一个选项。严禁凭空声称学习者掌握了未答过的课题。罗语请保证 ă/â/î/ș/ț 正字和性数变位；日语学员已 JLPT N1，无须基础假名发音卡，侧重 N1 词语与语感；英语侧重自然英式。只输出对象 JSON，必须包含 id,lang,number,title,subtitle,minutes,vocab:[{term,meaning,detail}],grammar,dialogue:[{speaker,text,translation}],quiz:{prompt,choices,answer,explanation},pronounce:[{text,ipa}]。字段严格按要求。`;
 const user=`ID: ${id}; 日期: ${date}; 新课不重复这些题目/词：${JSON.stringify(previous)}。请写一节比之前稍进阶且实用的新课。number 用 1000。`;
 const response=UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+key},payload:JSON.stringify({model:MODEL,response_format:{type:'json_object'},messages:[{role:'system',content:system},{role:'user',content:user}],temperature:0.5}),muteHttpExceptions:true});
 if(response.getResponseCode()!==200)throw Error('API '+response.getResponseCode()+'：'+response.getContentText().slice(0,300));
 const body=JSON.parse(response.getContentText());const json=JSON.parse(body.choices[0].message.content);
 json.id=id;json.lang=lang;json.kind='generated';json.number=1000;json.minutes=8;
 return json;
}
function validateLesson(l,lang,id){
 if(l.id!==id||l.lang!==lang||!l.title||!Array.isArray(l.vocab)||l.vocab.length<3||l.vocab.length>5||!Array.isArray(l.dialogue)||!l.dialogue.length||!l.grammar||!l.quiz||!l.quiz.prompt||!Array.isArray(l.quiz.choices)||l.quiz.choices.length!==3||!l.quiz.choices.includes(l.quiz.answer)||!l.quiz.explanation)throw Error('新课结构校验失败。');
 if(!l.vocab.every(v=>v.term&&v.meaning))throw Error('新课词汇缺字段。');
 if(lang!=='ja'&&(!Array.isArray(l.pronounce)||!l.pronounce.length))throw Error('新课缺发音资料。');
}
