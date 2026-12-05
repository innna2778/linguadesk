import {htmlSafe as e} from './engine.js';
import {grammarExamples} from './grammar-examples.js';
import {grammarCatalog} from './grammar-catalog.js';
import {renderReading,readingParts} from './reading-layout.js';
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
 return {blocks:readingParts(original).filter(s=>s.trim()).map((s,i)=>({type:'rule',title: inferTitle(s,i),paragraphs:[s]})),original,structured:false};
}
function inferTitle(s,i){
 const lead=s.trim().match(/^([^：:\n]{1,28})[：:]/u);
 if(lead)return lead[1];
 if(/变位|人称|现在时/u.test(s))return '人称与变位';
 if(/发音|元音|重音|IPA|音节/u.test(s))return '发音与重音';
 if(/例句|例如|举例/u.test(s))return '用法与例句';
 if(/区别|不同|对比|辨析/u.test(s))return '对比辨析';
 if(/注意|不能|不要/u.test(s))return '使用提醒';
 return '补充说明 '+String(i+1).padStart(2,'0');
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
    const card=`<section class="ld-grammar-card"><div class="ld-grammar-eyebrow">${options.math?'KNOWLEDGE':'GRAMMAR'} ${String(i+1).padStart(2,'0')} · ${e(string(b.label)||kinds[b.type]||'语法知识')}</div>${title?`<h3 class="ld-grammar-title" dir="auto">${e(title)}</h3>`:''}${list(b.paragraphs).filter(p=>string(p).trim()).map(p=>`<p class="ld-grammar-paragraph" dir="auto">${renderReading(p)}</p>`).join('')}${formulas}${table}${examples}${tokenHtml}${tip}</section>`;
    return b.collapsed===true?`<details class="ld-grammar-fold"><summary>展开 ${e(title||'语法知识点')}</summary>${card}</details>`:card;
  }).join('');
  return `<div class="ld-grammar" aria-label="${chapter}">${cards+richHtml||'<p>本课暂无知识要点。</p>'}${source}</div>`;
}
