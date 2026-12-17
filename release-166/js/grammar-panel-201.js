import {protectMathLines,renderMathText,renderFormulaField} from './math-typeset-12.js';
import {htmlSafe as e} from './engine.js';
import {grammarExamples} from './grammar-examples.js';
import {grammarCatalog} from './grammar-catalog.js';
import {renderReading} from './reading-layout.js';
const string = x => typeof x === 'string' ? x : '';
const list = x => Array.isArray(x) ? x : [];
const raw = lesson => string(lesson && lesson.grammar);
// Match equivalent legacy text despite NFC and whitespace variations, without changing source text.
const canon = s => string(s).normalize('NFC').replace(/\s+/gu,'');
const entries = {...grammarCatalog,...grammarExamples};

// Keep punctuation and all original text. Split only at safe Chinese sentence boundaries
// outside quotes and parentheses, not Latin periods or IPA slash delimiters.
export function splitLegacy(text) {
  const out=[]; let start=0, depth=0, quote='', ipa=false;
  const opens={'（':'）','(' : ')','【':'】','[':']','《':'》','「':'」','『':'』','“':'”','‘':'’'};
  const stack=[];
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(stack.length && c===stack[stack.length-1]) stack.pop();
    else if(Object.hasOwn(opens,c) && c!=='‘') stack.push(opens[c]);
    if(!stack.length && /[。！？；\n]/u.test(c)) {
      let end=i+1; while(end<text.length && /[。！？；\n]/u.test(text[end])) end++;
      const s=text.slice(start,end); if(s.trim())out.push(s); else if(out.length)out[out.length-1]+=s; else if(s)out.push(s);
      start=end; i=end-1;
    }
  }
  if(start<text.length)out.push(text.slice(start));
  return out;
}
export function normalizeGrammar(lesson){
 const original=raw(lesson); const supplied=list(lesson?.grammarBlocks);
 // Compatibility with publisher text blocks. Normalize only the presentation, never the archived object.
 const hasText=x=>!!string(x).trim();
 const bodyExists=b=>list(b.paragraphs).some(hasText)||list(b.body).some(hasText)||list(b.formulas).some(hasText)||list(b.rows).some(r=>Array.isArray(r)&&r.some(x=>x!==null&&x!==undefined&&String(x).trim()))||list(b.examples).some(x=>x&&[x.text,x.en,x.zh].some(hasText))||list(b.tokens).some(x=>x&&[x.term,x.gloss,x.note].some(hasText))||hasText(b.tip);
 // The exact December 13 original archive has a verified richer teaching layout.
 if(lesson?.id==='ro-chat-16'&&lesson.lang==='ro'&&canon(original)===canon("① Unde este + 单数名词？表示“……在哪里？”，对应 Where is...?。Unde sunt + 复数名词？对应 Where are...?。\n② 定冠词后置：un magazin → magazinul；o farmacie → farmacia。\n③ lângă + 名词表示在旁边：Farmacia este lângă magazin. 药店在商店旁边。Este aproape. 很近。Este departe. 很远。"))return {blocks:[{"type":"rule","title":"Unde este…? — ……在哪里？","paragraphs":["unde 相当于英语的 where，este 相当于 is。","询问单数事物使用 Unde este…?，询问复数事物使用 Unde sunt…?，对应英语的 Where are…?。"],"examples":[{"text":"Unde este farmacia?","zh":"药店在哪里？","en":"Where is the pharmacy?"}],"tokens":[{"term":"Unde","gloss":"Where","note":"哪里"},{"term":"este","gloss":"is","note":"是"},{"term":"farmacia","gloss":"the pharmacy","note":"药店"}]},{"type":"comparison","title":"罗马尼亚语的后置定冠词","paragraphs":["英语将 the 放在名词前面，罗马尼亚语则通常将定冠词附加在名词末尾。"],"headers":["不定指","定指","英语"],"rows":[["un magazin","magazinul","the shop"],["o farmacie","farmacia","the pharmacy"]]},{"type":"rule","title":"lângă — 在……旁边","paragraphs":["相当于英语的 next to。"],"examples":[{"text":"Farmacia este lângă magazin.","zh":"药店在商店旁边。","en":"The pharmacy is next to the shop."},{"text":"Este aproape.","zh":"很近。","en":"It's nearby."},{"text":"Este departe.","zh":"很远。","en":"It's far away."}]}],original,structured:true};
 const normalized=supplied.filter(b=>b&&typeof b==='object'&&!Array.isArray(b)).map(b=>{
   const p=list(b.paragraphs).filter(hasText), body=typeof b.body==='string'?b.body.split(/\r?\n/u):list(b.body).filter(hasText);
   const text=string(b.text);
   // A text field can coexist with a table or examples; do not discard unique prose.
   const duplicate=[...p,...body].some(x=>canon(x)===canon(text))||canon([...p,...body].join('\n'))===canon(text);
   const extra=hasText(text)&&!duplicate?text.split(/\r?\n/u):[];
   return {...b,paragraphs:p,body:[...body,...extra]};
 });
 const usable=normalized.filter(bodyExists);
 if(usable.length)return {blocks:usable,original,structured:true,incomplete:usable.length!==supplied.length};
 const direct=entries[lesson?.id];
 const language=string(lesson?.lang);
 const entry=(direct && canon(direct.original)===canon(original))?direct:
  (original.trim() && language ? Object.entries(entries).find(([id,item])=>id.startsWith(language+'-') && canon(item.original)===canon(original))?.[1]:null);
 if(entry)return {blocks:entry.blocks,original,structured:true};
 return {blocks:groupGrammar(original),original,structured:false};
}
// Keep generic imports readable without pretending that every sentence is a
// knowledge point. Only explicit section headings create separate cards.
function grammarHeading(line){
 const t=line.trim();
 const md=t.match(/^#{2,6}\s+(\S.*)$/u);
 const m=t.match(/^(?:\*\*)?([①②③④⑤⑥⑦⑧⑨⑩]\s*|[一二三四五六七八九十]+[、．]\s*)(\S.*?)(?:\*\*)?$/u);
 const boldNumber=t.match(/^\*\*\d{1,2}\s*[.)、．]\s*(.+?)\*\*$/u);
 const title=(md&&!/[.!?。！？]$/u.test(md[1])?md[1]:null)||m?.[2]||boldNumber?.[1];
 return title?.length<=100?title.replace(/^\*\*|\*\*$/g,'').trim():'';
}
function groupGrammar(text){
 const blocks=[];
 let block={type:'rule',title:'',body:[]};
 for(const line of text.split(/\r?\n/u)){
  const title=grammarHeading(line);
  const proseNumber=/^\s*[①②③④⑤⑥⑦⑧⑨⑩]/u.test(line)&&(/[。！？；]/u.test(line)||line.length>70);
  if(proseNumber){
   if(block.title||block.body.some(x=>x.trim()))blocks.push(block);
   block={type:'rule',title:'',body:[line]};
  }else if(title){
   if(block.title||block.body.some(x=>x.trim()))blocks.push(block);
   block={type:'rule',title,body:[]};
  }else block.body.push(line);
 }
 if(block.title||block.body.some(x=>x.trim()))blocks.push(block);
 return blocks;
}
const fmt=s=>e(s).replace(/\*\*([^*\n]+)\*\*/gu,'<strong>$1</strong>').replace(/`([^`\n]+)`/gu,'<code>$1</code>');
const cells=line=>line.trim().replace(/^\|/u,'').replace(/(?<!\\)\|$/u,'').split(/(?<!\\)\|/u).map(c=>c.trim().replace(/\\\|/gu,'|'));
const rule=s=>/^\s*(?:-{3,}|_{3,}|\*{3,})\s*$/u.test(s);
const markdownRow=s=>s?.includes('|')&&cells(s).length>1;
const dividerRow=s=>markdownRow(s)&&cells(s).every(c=>/^:?-{3,}:?$/u.test(c));
const targetLine=s=>s&&/^\p{Script=Latin}[\p{Script=Latin}\p{M}\s.,’'!?-]*[.!?]$/u.test(s);
// Capture imported rich-chat fragments: a one-hash foreign lead followed by
// a short continuation and translation. The source remains available verbatim.
function renderGrammarBody(lines){
 lines=protectMathLines(lines.join('\n')).split('\n');
 const nodes=[]; let para=[];
 function flush(){
  if(para.length)nodes.push(`<p class="ld-grammar-prose" dir="auto">${para.map(s=>renderMathText(s,fmt)).join('<br>')}</p>`);
  para=[];
 }
 function nextNonblank(start){while(start<lines.length&&!lines[start].trim())start++;return start;}
 for(let i=0;i<lines.length;i++){
  const t=lines[i].trim();
  if(!t||rule(t)){flush();continue;}
  if(markdownRow(t)&&dividerRow(lines[i+1])){
   const h=cells(t), rows=[];
   if(cells(lines[i+1]).length===h.length){
    flush();i+=2;
    while(i<lines.length&&markdownRow(lines[i])&&!dividerRow(lines[i])&&cells(lines[i]).length===h.length){rows.push(cells(lines[i]));i++;}
    i--;
    nodes.push(`<div class="ld-grammar-table-wrap" tabindex="0" role="region" aria-label="语法表格"><table class="ld-grammar-table"><thead><tr>${h.map(c=>`<th scope="col" dir="auto">${renderMathText(c,fmt)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td dir="auto">${renderMathText(c,fmt)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    continue;
   }
  }
  if(/^>\s?/u.test(t)){
   flush();const quote=[t.replace(/^>\s?/u,'')];
   while(/^\s*>\s?/u.test(lines[i+1]||''))quote.push(lines[++i].trim().replace(/^>\s?/u,''));
   nodes.push(`<blockquote class="ld-grammar-quotation" dir="auto">${quote.map(fmt).join('<br>')}</blockquote>`);
   continue;
  }
  const lead=t.match(/^#\s+([\p{Script=Latin}][\p{Script=Latin}\p{M}\s’'-]*)$/u);
  if(lead){
   const j=nextNonblank(i+1), k=nextNonblank(j+1);
   if(targetLine(lines[j]?.trim())&&/^\p{Script=Han}.*[。！？]$/u.test(lines[k]?.trim()||'')){
    flush();const labelIdx=nextNonblank(k+1);
    const label=/^(?:单数|复数)主语$/u.test(lines[labelIdx]?.trim()||'')?lines[labelIdx].trim():'';
    nodes.push(`<div class="ld-grammar-example"><div class="ld-grammar-foreign" dir="auto">${fmt(lead[1]+' '+lines[j].trim())}</div><div class="ld-grammar-translation" dir="auto">${fmt(lines[k].trim())}</div>${label?`<span class="ld-grammar-gloss">${fmt(label)}</span>`:''}</div>`);
    i=label?labelIdx:k;continue;
   }
  }
  para.push(t.replace(/^#{1,6}\s+/u,''));
 }
 flush();return nodes.join('');
}
// All imported lesson fields are escaped; only this module generates markup.
const kinds={rule:'语法规则',conjugation:'动词变位',example:'例句解析',demonstrative:'指示词',pronunciation:'发音提示',comparison:'对比辨析'};
export function renderGrammar(lesson, richHtml='', options={}){
  const {blocks,original,structured,incomplete}=normalizeGrammar(lesson);
  const rtl=/^(he|iw|ar|fa|ur)(-|$)/i.test(string(lesson?.lang));
  const foreign=`dir="${rtl?'rtl':'auto'}" lang="${e(string(lesson?.lang))}"`;
  const chapter=options.math?'核心知识':'语法要点';
  const source=original.trim()?`<details class="ld-grammar-source"${incomplete?' open':''}><summary>查看原始${options.math?'核心知识':'语法'}文本</summary><p class="ld-grammar-original" dir="auto">${renderMathText(protectMathLines(original))}</p></details>`:'';
  const cards=blocks.map((b,i)=>{
    const title=string(b.title);
    const rows=list(b.rows).filter(Array.isArray),headers=list(b.headers);
    const table=rows.length?`<div class="ld-grammar-table-wrap" tabindex="0" role="region" aria-label="${e(title||'语法表格')}"><table class="ld-grammar-table">${headers.length?`<thead><tr>${headers.map(h=>`<th scope="col">${renderMathText(h)}</th>`).join('')}</tr></thead>`:''}<tbody>${rows.map(row=>`<tr>${row.map((v,j)=>`<td dir="auto"${j===1?' class="ld-grammar-accent"':''}>${renderMathText(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
    const examples=list(b.examples).filter(x=>x&&typeof x==='object').map(x=>`<div class="ld-grammar-example">${string(x.text)?`<div class="ld-grammar-foreign" ${foreign}>${e(x.text)}</div>`:''}${string(x.en)?`<div class="ld-grammar-gloss" dir="auto">${e(x.en)}</div>`:''}${string(x.zh)?`<div class="ld-grammar-translation">${e(x.zh)}</div>`:''}</div>`).join('');
    const tokens=list(b.tokens).filter(t=>t&&typeof t==='object');
    const tokenHtml=tokens.length?`<dl class="ld-grammar-tokens">${tokens.map(t=>`<dt><strong class="ld-grammar-accent" ${foreign}>${e(t.term)}</strong>${string(t.gloss)?`<span class="ld-grammar-gloss" dir="auto">${e(t.gloss)}</span>`:''}</dt><dd dir="auto">${renderReading(t.note)}</dd>`).join('')}</dl>`:'';
    const tip=string(b.tip)?`<aside class="ld-grammar-tip"><strong>记忆要点</strong><p dir="auto">${renderReading(b.tip)}</p></aside>`:'';
    const formulas=list(b.formulas).filter(x=>string(x).trim()).map(f=>`<div class="ld-grammar-formula" dir="ltr">${renderFormulaField(f)}</div>`).join('');
    const card=`<section class="ld-grammar-card"><div class="ld-grammar-eyebrow">${options.math?'KNOWLEDGE':'GRAMMAR'} ${String(i+1).padStart(2,'0')} · ${e(string(b.label)||kinds[b.type]||'语法知识')}</div>${title?`<h3 class="ld-grammar-title" dir="auto">${e(title)}</h3>`:''}${list(b.paragraphs).filter(p=>string(p).trim()).map(p=>`<p class="ld-grammar-paragraph" dir="auto">${renderReading(p)}</p>`).join('')}${Array.isArray(b.body)?renderGrammarBody(b.body):''}${formulas}${table}${examples}${tokenHtml}${tip}</section>`;
    return b.collapsed===true?`<details class="ld-grammar-fold"><summary>展开 ${e(title||'语法知识点')}</summary>${card}</details>`:card;
  }).join('');
  return `<div class="ld-grammar" aria-label="${chapter}">${cards+richHtml||'<p>本课暂无知识要点。</p>'}${source}</div>`;
}
