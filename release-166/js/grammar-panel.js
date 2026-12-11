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
 const usable=supplied.filter(b=>b && typeof b==='object' && (string(b.title).trim() || list(b.paragraphs).some(p=>string(p).trim()) || list(b.rows).length || list(b.examples).length || list(b.tokens).length || string(b.tip).trim()));
 if(usable.length)return {blocks:usable,original,structured:true};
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
  if(title){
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
 const nodes=[]; let para=[];
 function flush(){
  if(para.length)nodes.push(`<p class="ld-grammar-prose" dir="auto">${para.map(fmt).join('<br>')}</p>`);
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
    nodes.push(`<div class="ld-grammar-table-wrap" tabindex="0" role="region" aria-label="语法表格"><table class="ld-grammar-table"><thead><tr>${h.map(c=>`<th scope="col" dir="auto">${fmt(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td dir="auto">${fmt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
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
  const {blocks,original,structured}=normalizeGrammar(lesson);
  const rtl=/^(he|iw|ar|fa|ur)(-|$)/i.test(string(lesson?.lang));
  const foreign=`dir="${rtl?'rtl':'auto'}" lang="${e(string(lesson?.lang))}"`;
  const chapter=options.math?'核心知识':'语法要点';
  const source=original.trim()?`<details class="ld-grammar-source"><summary>查看原始${options.math?'核心知识':'语法'}文本</summary><p class="ld-grammar-original" dir="auto">${e(original)}</p></details>`:'';
  const cards=blocks.map((b,i)=>{
    const title=string(b.title);
    const rows=list(b.rows).filter(Array.isArray),headers=list(b.headers);
    const table=rows.length?`<div class="ld-grammar-table-wrap" tabindex="0" role="region" aria-label="${e(title||'语法表格')}"><table class="ld-grammar-table">${headers.length?`<thead><tr>${headers.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead>`:''}<tbody>${rows.map(row=>`<tr>${row.map((v,j)=>`<td dir="auto"${j===1?' class="ld-grammar-accent"':''}>${e(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
    const examples=list(b.examples).filter(x=>x&&typeof x==='object').map(x=>`<div class="ld-grammar-example">${string(x.text)?`<div class="ld-grammar-foreign" ${foreign}>${e(x.text)}</div>`:''}${string(x.en)?`<div class="ld-grammar-gloss" dir="auto">${e(x.en)}</div>`:''}${string(x.zh)?`<div class="ld-grammar-translation">${e(x.zh)}</div>`:''}</div>`).join('');
    const tokens=list(b.tokens).filter(t=>t&&typeof t==='object');
    const tokenHtml=tokens.length?`<dl class="ld-grammar-tokens">${tokens.map(t=>`<dt><strong class="ld-grammar-accent" ${foreign}>${e(t.term)}</strong>${string(t.gloss)?`<span class="ld-grammar-gloss" dir="auto">${e(t.gloss)}</span>`:''}</dt><dd dir="auto">${renderReading(t.note)}</dd>`).join('')}</dl>`:'';
    const tip=string(b.tip)?`<aside class="ld-grammar-tip"><strong>记忆要点</strong><p dir="auto">${renderReading(b.tip)}</p></aside>`:'';
    const formulas=list(b.formulas).filter(x=>string(x).trim()).map(f=>`<div class="ld-grammar-formula" dir="ltr">${e(f)}</div>`).join('');
    const card=`<section class="ld-grammar-card"><div class="ld-grammar-eyebrow">${options.math?'KNOWLEDGE':'GRAMMAR'} ${String(i+1).padStart(2,'0')} · ${e(string(b.label)||kinds[b.type]||'语法知识')}</div>${title?`<h3 class="ld-grammar-title" dir="auto">${e(title)}</h3>`:''}${list(b.paragraphs).filter(p=>string(p).trim()).map(p=>`<p class="ld-grammar-paragraph" dir="auto">${renderReading(p)}</p>`).join('')}${Array.isArray(b.body)?renderGrammarBody(b.body):''}${formulas}${table}${examples}${tokenHtml}${tip}</section>`;
    return b.collapsed===true?`<details class="ld-grammar-fold"><summary>展开 ${e(title||'语法知识点')}</summary>${card}</details>`:card;
  }).join('');
  return `<div class="ld-grammar" aria-label="${chapter}">${cards+richHtml||'<p>本课暂无知识要点。</p>'}${source}</div>`;
}
