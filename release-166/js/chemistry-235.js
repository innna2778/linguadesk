// Chemistry course display. Only typed JSON and escaped text are rendered.
import {htmlSafe as e,gradeAnswer} from './engine.js';
import {renderReading} from './reading-layout.js';
import {renderMathText,renderFormulaField} from './math-typeset-12.js';
import {vocabSpeechButton} from './term-speech-243.js';
import {safeSvg} from './lesson-illustrations-20.js';
const arr=x=>Array.isArray(x)?x:[];
// Inert, self-contained images. No remote URLs or course-supplied markup.
// Scientific SVG is filtered by the established renderer; raster types require
// an explicit MIME and matching magic bytes, with a bounded encoded length.
export function chemistryImage(im){
 if(im?.svg&&!im.raster){const svg=safeSvg(im.svg);return svg?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg):'';}
 if(!im?.svg&&im?.raster){const {mime,base64}=im.raster;
  if(!['image/png','image/jpeg','image/webp'].includes(mime)||typeof base64!=='string'||base64.length>2000000||! /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)||base64.length<16)return '';
  let sample;try{sample=atob(base64.slice(0,24));}catch{return '';}
  const bytes=[...sample].map(x=>x.charCodeAt(0));
  const valid=mime==='image/png'?[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v):mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:sample.slice(0,4)==='RIFF'&&sample.slice(8,12)==='WEBP';
  return valid?'data:'+mime+';base64,'+base64:'';
 }
 return '';
}
function renderChemIllustrations(l,section){
 return arr(l.illustrations).filter(x=>x.section===section).map(x=>{const src=chemistryImage(x);return src?'<figure class="panel ld-lesson-illustration" style="margin:12px 0;padding:16px"><h3 style="margin:0 0 12px">'+e(x.title)+'</h3><img loading="lazy" decoding="async" style="display:block;width:100%;max-width:520px;height:auto;margin:auto" alt="'+e(x.title)+'" src="'+e(src)+'"><figcaption class="small muted" style="margin-top:12px;line-height:1.6">'+e(x.caption)+'</figcaption></figure>':'';}).join('');
}
export function isChemExtension(l){
 return l?.lang==='chem'&&l.track==='extension'&&l.number===0&&typeof l.series==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(l.series)&&Number.isSafeInteger(l.extensionNumber)&&l.extensionNumber>0&&l.id==='chem-extra-'+l.series+'-'+String(l.extensionNumber).padStart(2,'0');
}
export function checkChemistry(l){
 const formal=l?.lang==='chem'&&l.track!=='extension'&&l.id==='chem-chat-'+String(l.number).padStart(2,'0')&&Number.isSafeInteger(l.number)&&l.number>=1&&typeof l.series==='string'&&/^ch[0-9]{2,}$/.test(l.series)&&Number.isSafeInteger(l.seriesLesson)&&l.seriesLesson>=1;
 if(!(formal||isChemExtension(l)))throw Error('化学课标识错误：'+l?.id);
 checkScienceContent(l);
}
export function checkScienceContent(l){
 if(!arr(l.grammarBlocks).length||!arr(l.vocab).length)throw Error('科学课结构错误：'+l?.id);
 const sections=new Set(['preview',...l.grammarBlocks.map(b=>b.section)]);
 if(l.grammarBlocks.some(b=>!b.section||!b.title||!arr(b.paragraphs).length)||arr(l.illustrations).some(im=>!sections.has(im.section)||!chemistryImage(im)||!im.title||!im.caption))throw Error('化学图示或正文格式错误：'+l.id);
 for(const q of [l.quiz,...arr(l.extraExercises)]){if(!q?.prompt||!Array.isArray(q.choices)||!q.choices.length||!Array.isArray(q.correctChoices)||!q.correctChoices.length||new Set(q.choices).size!==q.choices.length||new Set(q.correctChoices).size!==q.correctChoices.length||q.correctChoices.some(c=>!q.choices.includes(c))||!['single','multi','true_false'].includes(q.type)||q.type!=='multi'&&q.correctChoices.length!==1||q.type==='multi'&&q.correctChoices.length<2||q.choices.some(c=>typeof q.optionFeedback?.[c]!=='string')||!q.hint)throw Error('化学测验不完整：'+l.id);}
}
export function selectedChem(q,input){
 if(q?.type!=='multi')return input?[input]:[];
 try{const parsed=JSON.parse(input||'[]');return Array.isArray(parsed)?parsed.filter(x=>q.choices.includes(x)):[];}catch{return [];}
}
export function gradeChemistry(q,input){
 const selected=selectedChem(q,input),key=q.correctChoices;
 if(!selected.length)return {correct:false,explanation:'请先作答。'};
 const correct=selected.length===key.length&&key.every(x=>selected.includes(x));
 const notes=selected.map(x=>q.optionFeedback[x]).filter(Boolean).join(' ');
 return {correct,explanation:notes+(correct?'':(' 建议答案：'+key.join('、')+'。'+q.explanation))};
}
// CH01-01's original chat included a pair of 3D images that were not present
// in the immutable published payload. Restore the comparison at its exact heading.
// Locally rendered from PubChem 3D conformers, not copied from the chat screenshot.
const FIRST_COMPARISON=String.raw`葡萄糖 Glucose：\(\mathrm{C_6H_{12}O_6}\)；果糖 Fructose：\(\mathrm{C_6H_{12}O_6}\)。`;
function restoreComparison(l,b){
 if(l.id!=='chem-chat-01'||l.series!=='ch01'||l.seriesLesson!==1||b.section!=='structure'||!b.paragraphs[0]?.startsWith(FIRST_COMPARISON))return null;
 const specs=[['葡萄糖','Glucose','β-D-吡喃葡萄糖','glucose',64689],['果糖','Fructose','β-D-呋喃果糖','fructose',439709]];
 const html='<figure class="ld-chem-comparison"><div class="ld-chem-molecule-grid">'+specs.map(([zh,en,form,asset,cid])=>{
  const src=new URL('../assets/chemistry/'+asset+'-ball-stick.webp',import.meta.url).href;
  return '<div class="ld-chem-molecule"><img src="'+e(src)+'" width="512" height="512" alt="'+e(form+'的三维球棍模型')+'"><strong>'+zh+'</strong><span class="small muted">'+en+'</span><span class="ld-chem-formula" aria-label="C 6 H 12 O 6">C<sub>6</sub>H<sub>12</sub>O<sub>6</sub></span><small class="muted">'+form+' · <a href="https://pubchem.ncbi.nlm.nih.gov/compound/'+cid+'" target="_blank" rel="noopener noreferrer">PubChem</a></small></div>';
 }).join('')+'</div><figcaption class="small muted">黑色：C（碳）；白色：H（氢）；红色：O（氧）。两种环状构型示例，均含 24 个原子；并非溶液中唯一存在的结构。后文另附开链 Fischer 投影。</figcaption></figure>';
 return {html,paragraphs:[b.paragraphs[0].slice(FIRST_COMPARISON.length),...b.paragraphs.slice(1)]};
}
// Join prose fragments for display only. Keep structured lines and math intact.
export function scienceParagraphs(lines){
 const out=[];
 const prose=s=>/[\u3400-\u9fff]/u.test(s)&&!/(?:[\n\r$\\|`]|^\s*(?:[-*•#>]|[0-9]+[.、)]|[一二三四五六七八九十]+、))/u.test(s);
 for(const line of lines){
  const prev=out.at(-1);
  if(prev && prev.length+line.length<=96 && prose(prev) && prose(line)
    && (!/[。！？；.!?：:]$/u.test(prev) || /(?:都由|是由|包括|分为|主要是)[：:]$/u.test(prev))
    && (prev.length<18 || line.length<14 || /[，、：:]$/u.test(prev))){
   out[out.length-1]=prev+line;
  }else out.push(line);
 }
 return out;
}
// Diagram fences may span several source paragraphs. Keep the alignment and
// isolate horizontal scrolling without parsing the enclosed text as markup.
function chemistryParagraphs(lines){
 let html='',plain=[],diagram=null;
 function flush(){
  html+=scienceParagraphs(plain).map(x=>'<p class="ld-grammar-paragraph">'+renderReading(x)+'</p>').join('');
  plain=[];
 }
 for(const line of lines){
  if(!diagram&&!/^\s*```(?:text|plain|plaintext)?[ \t]*\r?\n/iu.test(line)){plain.push(line);continue}
  if(!diagram){flush();diagram=[]}
  diagram.push(line);
  if(/\n```\s*$/u.test(line)){
   const text=diagram.join('\n').replace(/^\s*```[^\n]*\n/u,'').replace(/\r?\n```\s*$/u,'');
   html+='<pre class="ld-chem-diagram ld-grammar-table-wrap" tabindex="0" aria-label="课程示意图">'+e(text)+'</pre>';
   diagram=null;
  }
 }
 if(diagram)plain.push(...diagram);
 flush();return html;
}
export function chemistryBody(l,{badge,courseLabel,renderQuizzes,renderArchivedSource,isSaved}){
 const blocks=l.grammarBlocks.map(b=>{
  const comparison=restoreComparison(l,b);
  const table=arr(b.rows).length?'<div class="ld-grammar-table-wrap" tabindex="0" role="region" aria-label="'+e(b.title)+'"><table class="ld-grammar-table"><thead><tr>'+arr(b.headers).map(h=>'<th scope="col">'+renderMathText(h)+'</th>').join('')+'</tr></thead><tbody>'+b.rows.map(row=>'<tr>'+row.map(c=>'<td>'+renderReading(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'';
  const terms=b.section==='concept'?'<div class="vocabgrid">'+l.vocab.map((v,i)=>'<article class="vocab math-vocab"><div class="word">'+renderMathText(v.term)+'</div><p>'+renderReading(v.meaning)+'</p>'+(v.detail?'<small>'+renderReading(v.detail)+'</small>':'')+'<div class="actions">'+vocabSpeechButton(l.lang,v.term)+'<button class="iconbtn '+(isSaved(l.lang,v.term)?'saved':'')+'" data-addcard="'+e(l.id)+':'+i+'" aria-label="加入概念复习卡">'+(isSaved(l.lang,v.term)?'✓':'＋')+'</button></div></article>').join('')+'</div>':'';
  return '<h2 class="chapter">'+e(b.title)+'</h2><section class="ld-grammar-card">'+(comparison?.html||'')+(l.lang==='chem'?chemistryParagraphs(arr(comparison?.paragraphs||b.paragraphs)):scienceParagraphs(arr(comparison?.paragraphs||b.paragraphs)).map(x=>'<p class="ld-grammar-paragraph">'+renderReading(x)+'</p>').join(''))+arr(b.formulas).map(f=>'<div class="ld-grammar-formula">'+renderFormulaField(f)+'</div>').join('')+table+'</section>'+renderChemIllustrations(l,b.section)+terms;
 }).join('');
 const ai=l.lang==='ai',math=l.lang==='math';const info=(math?l.math:ai?l.ai:(l.chemistry||l.chem))||{};
 const sources=arr(info.sources).map(s=>'<li>'+e(s.label)+' · <span class="small">'+e(s.url)+'</span></li>').join('');
 return '<div class="lessonview mathematics chemistry"><button class="back" '+(math?'data-math="1"':'data-page="library"')+'>← '+(math?'返回数学模块':'返回课程库')+'</button><div class="row wrap">'+badge(l.lang,math?'数学专题':ai?'人工智能专题':isChemExtension(l)?'课外拓展':'化学专题')+'<span class="small muted">'+e(courseLabel(l))+' · 约 '+e(l.minutes||15)+' 分钟</span></div><h1 class="title">'+e(l.title)+'</h1><p class="sub">'+e(l.subtitle)+'</p>'+blocks+(math?'<div id="ld-math-labs"></div>':'')+'<h2 class="chapter">'+(math||l.lang==='chem'?'随堂测试':'07 · 随堂测试')+'</h2>'+renderQuizzes(l)+'<h2 class="chapter">'+(isChemExtension(l)||ai&&l.number===30?'学习小结':'明日预告')+'</h2><div class="panel"><p>'+renderReading(info.next||'')+'</p><strong>'+renderReading(info.conclusion||'')+'</strong></div>'+renderChemIllustrations(l,'preview')+(sources?'<details class="panel"><summary>参考资料与图示说明</summary><ul>'+sources+'</ul><p>'+e(l.sourceCaptureNote||'')+'</p></details>':'')+renderArchivedSource(l)+'<div class="controlrow"><button class="btn secondary" data-page="library">返回课程库</button><button class="btn secondary" data-page="cards">复习概念卡 →</button></div></div>';
}

