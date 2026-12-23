import {mathModule,moduleById,moduleNumber,independentMath} from './math-modules-240.js';
import {hash,equal} from './storage-v2.js';
import {hasApprovedSource} from './approved-source.js';
import {checkConflict} from './publication-pub4.js';
import {checkScienceContent} from './chemistry-235.js';
const parent='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV';
const pattern=/^ld-math-module-pub-(atg|la04)-(math-(?:atg|la04)-[0-9]{2})-([a-f0-9]{64})\.json$/;
export function checkMathModuleLesson(l){
 const m=mathModule(l),n=moduleNumber(l);
 if(!m?.offset||!independentMath(l)||l.kind!=='chat-original'||l.track==='extension'||l.series!==m.id||l.seriesLesson!==n||!hasApprovedSource(l)||typeof l.sourceContent!=='string'||!l.sourceContent.trim()||!Array.isArray(l.dialogue)||!Array.isArray(l.pronounce)||typeof l.title!=='string'||!l.title.trim()||!Array.isArray(l.math?.sources)||!l.math.sources.length)throw Error('数学模块课身份、来源或结构错误：'+l?.id);
 checkScienceContent(l);
 if(new Set(l.grammarBlocks.map(x=>x.section)).size!==l.grammarBlocks.length||l.grammarBlocks.some(b=>!b.paragraphs.every(p=>typeof p==='string'))||!Array.isArray(l.illustrations)||!l.illustrations.length||l.vocab.some(v=>typeof v.term!=='string'||typeof v.meaning!=='string'))throw Error('数学模块正文或图示不完整：'+l.id);
}
export async function readMathModulePublished(drive,{module=null,local=[]}={}){
 if(module!==null&&!moduleById(module)?.offset)throw Error('未知独立数学模块');
 const rows=[],ids=new Set();
 for(const f of await drive.listMathModulePublications(module)){
  const m=pattern.exec(f.name);if(!m||f.mimeType!=='application/json'||f.parents?.length!==1||f.parents[0]!==parent)throw Error('数学模块分片身份错误：'+f.name);
  const [,lane,id,digest]=m;if(module&&lane!==module)throw Error('数学模块分片目录不符：'+f.name);
  if(ids.has(id))throw Error('数学模块分片重复：'+id);ids.add(id);
  const payload=await drive.readData(f.id);
  if(payload?.type!=='courses'||payload.items?.length!==1||await hash(payload)!==digest)throw Error('数学模块分片哈希错误：'+id);
  const l=payload.items[0];checkMathModuleLesson(l);
  if(l.id!==id||mathModule(l).id!==lane)throw Error('数学模块课 ID/轨道不符：'+id);
  checkConflict(local,l);checkConflict(rows,l);rows.push(l);
 }
 for(const lane of module?[module]:['atg','la04']){
  const seq=rows.filter(l=>l.series===lane).sort((a,b)=>moduleNumber(a)-moduleNumber(b));
  if(seq.some((l,i)=>moduleNumber(l)!==i+1))throw Error(lane+' 课程序列不连续');
 }
 return rows.sort((a,b)=>a.number-b.number);
}
export async function publishMathModuleLesson(drive,l,{base=[]}={}){
 checkMathModuleLesson(l);checkConflict(base,l);
 const module=mathModule(l).id,prior=await readMathModulePublished(drive,{module,local:base});
 checkConflict(prior,l);if(prior.some(x=>x.id===l.id))return {already:true};
 if(moduleNumber(l)!==prior.length+1)throw Error(module+' 不允许跳号');
 const payload={type:'courses',items:[l]},name='ld-math-module-pub-'+module+'-'+l.id+'-'+await hash(payload)+'.json';
 const f=await drive.ensureV2JSON(name,payload);
 if(!(await readMathModulePublished(drive,{module})).some(x=>x.id===l.id&&equal(l,x)))throw Error('数学模块发布回读失败：'+l.id);
 return {id:f.id,already:false};
}
