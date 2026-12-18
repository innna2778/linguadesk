// Isolated chemistry publication lane. Never changes existing language/math publication names or state.
import {hash,equal} from './storage-v2.js';
import {hasApprovedSource} from './approved-source.js';
import {checkConflict} from './publication-pub4.js';
import {checkChemistry} from './chemistry-235.js';
const pattern=/^ld-chem-pub-chem-(chem-chat-[0-9]+)-([a-f0-9]{64})\.json$/;
const parent='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV';
export function checkChemLesson(l){
 if(l?.kind!=='chat-original'||!hasApprovedSource(l)||!Array.isArray(l.dialogue)||!Array.isArray(l.pronounce)||!Array.isArray(l.quiz?.choices)||typeof l.sourceContent!=='string'||!l.sourceContent.trim())throw Error('化学原课来源或课程格式错误：'+l?.id);
 checkChemistry(l);
}
export async function readChemPublished(drive,{local=[]}={}){
 const files=await drive.listChemPublications(),rows=[],ids=new Set();
 for(const f of files){
  const m=pattern.exec(f.name);
  if(!m||f.mimeType!=='application/json'||f.parents?.length!==1||f.parents[0]!==parent)throw Error('化学分片身份错误：'+f.name);
  const [,id,digest]=m;
  if(ids.has(id))throw Error('重复化学分片：'+id);ids.add(id);
  const payload=await drive.readData(f.id);
  if(payload?.type!=='courses'||payload.items?.length!==1||await hash(payload)!==digest)throw Error('化学分片哈希错误：'+id);
  const l=payload.items[0];checkChemLesson(l);if(l.id!==id)throw Error('化学课 ID 不符：'+id);
  checkConflict(local,l);checkConflict(rows,l);rows.push(l);
 }
 return rows;
}
export async function publishChemLesson(drive,l,{base=[]}={}){
 checkChemLesson(l);checkConflict(base,l);const prior=await readChemPublished(drive,{local:base});checkConflict(prior,l);
 if([...base,...prior].some(x=>x.id===l.id))return {already:true};
 const payload={type:'courses',items:[l]},name='ld-chem-pub-chem-'+l.id+'-'+await hash(payload)+'.json';
 const f=await drive.ensureV2JSON(name,payload);
 if(!(await readChemPublished(drive)).some(x=>x.id===l.id&&equal(l,x)))throw Error('化学课程发布回读失败：'+l.id);
 return {id:f.id,already:false};
}
