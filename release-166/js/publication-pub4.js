import {hasApprovedSource} from './approved-source.js';
// Immutable subject delta protocol. Historical snapshot remains intact.
import {hash,equal,SUBJECTS} from './storage-v2.js';
export const BASE_MANIFEST_ID='1_YovbEVe1uOuErKOWx6LBSheYKo2NIAd';
export const PROBE_ID='1_HNnj_-5CSJ1RMsOgE93njozaQUOT2Cs';
export const PROBE_NAME='ld-v2-pub-math-math-chat-01-13e14c9bf07142907b825fe6724ccdc71b6b37dc9718f8df9c0f9cddcc77157e.json';
const verifiedFiles=new Map();
const pattern=/^ld-v2-pub-(en|ja|de|fr|ro|ko|he|math)-([a-zA-Z0-9_-]+)-([a-f0-9]{64})\.json$/;
const formal=l=>l?.kind==='chat-original'&&l.track!=='extension'&&Number.isInteger(l.number)&&l.number>0;
const extension=l=>l?.kind==='chat-original'&&l.track==='extension'&&l.lang!=='math'&&l.number===0&&typeof l.series==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(l.series)&&Number.isSafeInteger(l.extensionNumber)&&l.extensionNumber>0;
const extKey=l=>l.lang+':'+l.series+':'+l.extensionNumber;
const identity=l=>formal(l)?new RegExp('^'+l.lang+'-chat-[0-9]+export async function readPublished(drive,{lang=null,local=[]}={}){
 const files=await drive.listV2Publications();
 if(!files.some(f=>f.id===PROBE_ID&&f.name===PROBE_NAME))throw Error('当前授权看不到发布器创建的分片。请在云端档案启用跨应用只读权限并重新连接。');
 const known=new Map(local.map(l=>[l.id,l])),rows=[],names=new Set(),ids=new Set();
 for(const f of files){const m=pattern.exec(f.name);if(!m)throw Error('增量文件名称不合法：'+f.name);const [,subject,id,digest]=m;if(lang&&subject!==lang)continue;
 if(names.has(f.name)||ids.has(id))throw Error('重复或冲突的增量文件：'+id);names.add(f.name);ids.add(id);
 if(f.mimeType!=='application/json'||f.parents?.length!==1||f.parents[0]!=='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV')throw Error('分片身份错误：'+id);
 const revision=f.modifiedTime&&f.md5Checksum?f.modifiedTime+':'+f.md5Checksum+':'+f.size:null;const stamp=revision&&verifiedFiles.get(f.id);let payload=stamp?.revision===revision&&stamp?.name===f.name?stamp.payload:null;if(!payload)payload=await drive.readData(f.id);
 if(payload?.type!=='courses'||payload.items?.length!==1||await hash(payload)!==digest)throw Error('分片内容校验失败：'+id);
 const l=payload.items[0];
// Exact historical migration probe: validate compatibility view without modifying stored lesson.
const historicalProbe=f.id===PROBE_ID&&f.name===PROBE_NAME;
const checkView=historicalProbe&&l?.lang==='math'&&l.id==='math-chat-01'?{...l,quiz:l.quiz?{...l.quiz,choices:l.quiz.choices??[]}:l.quiz,pronounce:l.pronounce??[]}:l;
checkLesson(checkView);await checkExtensionSource(l);if(l.id!==id||l.lang!==subject)throw Error('分片科目或 ID 不符：'+id);
 checkConflict(local,l);checkConflict(rows,l);rows.push(l);if(revision)verifiedFiles.set(f.id,{revision,name:f.name,payload});
 }
 return rows;
}
export async function publishLesson(drive,l,{base=[]}={}){
 checkLesson(l);await checkExtensionSource(l);checkConflict(base,l);const rows=await readPublished(drive,{lang:l.lang,local:base});checkConflict(rows,l);
 if([...base,...rows].some(x=>x.id===l.id))return {already:true};
 const payload={type:'courses',items:[l]},name='ld-v2-pub-'+l.lang+'-'+l.id+'-'+await hash(payload)+'.json';
 const f=await drive.ensureV2JSON(name,payload);
 const readback=await readPublished(drive,{lang:l.lang,local:[]});if(!readback.some(x=>x.id===l.id&&equal(x,l)))throw Error('发布回读未确认：'+l.id);
 return {id:f.id,already:false};
}
).test(l.id):extension(l)&&(l.id===l.lang+'-extra-'+l.series+'-'+String(l.extensionNumber).padStart(2,'0')||(l.id==='ko-chat-00'&&l.lang==='ko'&&l.series==='love-options'&&l.extensionNumber===1));
export function checkLesson(l){if(!l||!SUBJECTS.includes(l.lang)||typeof l.id!=='string'||!identity(l)||!hasApprovedSource(l)||![l.sourceRaw,l.sourceContent].some(t=>typeof t==='string'&&t.trim())||!Array.isArray(l.vocab)||!Array.isArray(l.dialogue)||!Array.isArray(l.quiz?.choices)||!Array.isArray(l.pronounce))throw Error('[pub4] 增量课格式错误：'+l?.id);if(extension(l)&&(typeof l.sourceRaw!=='string'||!l.sourceRaw.trim()||!/^([a-f0-9]{64})$/.test(l.sourceRawSha256||'')))throw Error('[pub4] 拓展课原文校验信息缺失：'+l.id);}
async function checkExtensionSource(l){if(extension(l)&&await hash(l.sourceRaw)!==l.sourceRawSha256)throw Error('[pub4] 拓展课原文哈希错误：'+l.id);}
export function checkConflict(rows,l){for(const r of rows){if(r.id===l.id&&!equal(r,l))throw Error('同 ID 原课内容冲突：'+l.id);if(r.id!==l.id&&formal(r)&&formal(l)&&r.lang===l.lang&&r.number===l.number)throw Error('同科同编号冲突：'+l.id);if(r.id!==l.id&&extension(r)&&extension(l)&&extKey(r)===extKey(l))throw Error('同拓展专题同编号冲突：'+l.id);}}
export async function readPublished(drive,{lang=null,local=[]}={}){
 const files=await drive.listV2Publications();
 if(!files.some(f=>f.id===PROBE_ID&&f.name===PROBE_NAME))throw Error('当前授权看不到发布器创建的分片。请在云端档案启用跨应用只读权限并重新连接。');
 const known=new Map(local.map(l=>[l.id,l])),rows=[],names=new Set(),ids=new Set();
 for(const f of files){const m=pattern.exec(f.name);if(!m)throw Error('增量文件名称不合法：'+f.name);const [,subject,id,digest]=m;if(lang&&subject!==lang)continue;
 if(names.has(f.name)||ids.has(id))throw Error('重复或冲突的增量文件：'+id);names.add(f.name);ids.add(id);
 if(f.mimeType!=='application/json'||f.parents?.length!==1||f.parents[0]!=='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV')throw Error('分片身份错误：'+id);
 const revision=f.modifiedTime&&f.md5Checksum?f.modifiedTime+':'+f.md5Checksum+':'+f.size:null;const stamp=revision&&verifiedFiles.get(f.id);let payload=stamp?.revision===revision&&stamp?.name===f.name?stamp.payload:null;if(!payload)payload=await drive.readData(f.id);
 if(payload?.type!=='courses'||payload.items?.length!==1||await hash(payload)!==digest)throw Error('分片内容校验失败：'+id);
 const l=payload.items[0];
// Exact historical migration probe: validate compatibility view without modifying stored lesson.
const historicalProbe=f.id===PROBE_ID&&f.name===PROBE_NAME;
const checkView=historicalProbe&&l?.lang==='math'&&l.id==='math-chat-01'?{...l,quiz:l.quiz?{...l.quiz,choices:l.quiz.choices??[]}:l.quiz,pronounce:l.pronounce??[]}:l;
checkLesson(checkView);if(l.id!==id||l.lang!==subject)throw Error('分片科目或 ID 不符：'+id);
 checkConflict(local,l);checkConflict(rows,l);rows.push(l);if(revision)verifiedFiles.set(f.id,{revision,name:f.name,payload});
 }
 return rows;
}
export async function publishLesson(drive,l,{base=[]}={}){
 checkLesson(l);checkConflict(base,l);const rows=await readPublished(drive,{lang:l.lang,local:base});checkConflict(rows,l);
 if([...base,...rows].some(x=>x.id===l.id))return {already:true};
 const payload={type:'courses',items:[l]},name='ld-v2-pub-'+l.lang+'-'+l.id+'-'+await hash(payload)+'.json';
 const f=await drive.ensureV2JSON(name,payload);
 const readback=await readPublished(drive,{lang:l.lang,local:[]});if(!readback.some(x=>x.id===l.id&&equal(x,l)))throw Error('发布回读未确认：'+l.id);
 return {id:f.id,already:false};
}
