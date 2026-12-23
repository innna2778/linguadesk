// Independent AI01 publication lane, using the shared safe scientific lesson renderer.
import {hash,equal} from './storage-v2.js';
import {hasApprovedSource} from './approved-source.js';
import {checkConflict} from './publication-pub4.js';
import {checkScienceContent} from './chemistry-235.js';
const parent='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV';
const pattern=/^ld-ai-pub-ai-(ai-chat-[0-9]{2})-([a-f0-9]{64})\.json$/;
export function checkAiLesson(l){
 if(!l||l.kind!=='chat-original'||l.lang!=='ai'||l.track==='extension'||l.series!=='ai01'||!Number.isSafeInteger(l.number)||l.number<1||l.number>30||l.seriesLesson!==l.number||l.id!=='ai-chat-'+String(l.number).padStart(2,'0')||!hasApprovedSource(l)||typeof l.sourceContent!=='string'||!l.sourceContent.trim()||!Array.isArray(l.dialogue)||!Array.isArray(l.pronounce)||typeof l.title!=='string'||!l.title.trim()||!Array.isArray(l.ai?.sources)||!l.ai.sources.length)throw Error('人工智能原课身份或结构错误：'+l?.id);
 checkScienceContent(l);
 if(new Set(l.grammarBlocks.map(x=>x.section)).size!==l.grammarBlocks.length||l.grammarBlocks.some(b=>!b.paragraphs.every(p=>typeof p==='string'))||!Array.isArray(l.illustrations)||!l.illustrations.length||l.vocab.some(v=>typeof v.term!=='string'||typeof v.meaning!=='string'))throw Error('人工智能课正文或图示不完整：'+l.id);
}
export async function readAiPublished(drive,{local=[]}={}){
 const rows=[],ids=new Set();
 for(const f of await drive.listAiPublications()){
  const m=pattern.exec(f.name);if(!m||f.mimeType!=='application/json'||f.parents?.length!==1||f.parents[0]!==parent)throw Error('人工智能分片身份错误：'+f.name);
  const [,id,digest]=m;if(ids.has(id))throw Error('人工智能分片重复：'+id);ids.add(id);
  const payload=await drive.readData(f.id);
  if(payload?.type!=='courses'||payload.items?.length!==1||await hash(payload)!==digest)throw Error('人工智能分片哈希错误：'+id);
  const l=payload.items[0];checkAiLesson(l);if(l.id!==id)throw Error('人工智能课 ID 不符：'+id);
  checkConflict(local,l);checkConflict(rows,l);rows.push(l);
 }
 rows.sort((a,b)=>a.number-b.number);
 if(rows.some((l,i)=>l.number!==i+1))throw Error('AI01 课程序列不连续');
 return rows;
}
export async function publishAiLesson(drive,l,{base=[]}={}){
 checkAiLesson(l);checkConflict(base,l);const prior=await readAiPublished(drive,{local:base});checkConflict(prior,l);
 if(prior.some(x=>x.id===l.id))return {already:true};
 if(l.number!==prior.length+1)throw Error('AI01 不允许跳号');
 const payload={type:'courses',items:[l]},name='ld-ai-pub-ai-'+l.id+'-'+await hash(payload)+'.json';
 const f=await drive.ensureV2JSON(name,payload);
 if(!(await readAiPublished(drive)).some(x=>x.id===l.id&&equal(l,x)))throw Error('人工智能课程发布回读失败：'+l.id);
 return {id:f.id,already:false};
}

