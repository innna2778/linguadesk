import {splitMath,protectMathLines,renderMathText} from './math-typeset-12.js';
import {htmlSafe as e} from './engine.js';
// Keep every character; split only at sentence/line boundaries, or at a natural
// top-level clause when a sentence is long. Never split inside IPA/quoted text.
export function readingParts(value, limit=65){
 const text=String(value??''); const out=[];let start=0,stack=[],ipa=false,lastSoft=-1;
 const pairs={'（':'）','(' : ')','【':'】','[':']','《':'》','「':'」','『':'』','“':'”','‘':'’','{':'}'};
 const push=end=>{if(end>start)out.push(text.slice(start,end));start=end;lastSoft=-1};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  // IPA starts after whitespace or punctuation; close only at a slash. Avoid treating a/b as IPA.
  if(c==='/'&&(ipa||(!stack.length&&(i===0||/[\s：:（(，、]/u.test(text[i-1]))&&/[^\s/]/u.test(text[i+1]||'')&&text.slice(i+1).includes('/')))){ipa=!ipa;continue}
  if(ipa)continue;
  if(stack.length&&c===stack.at(-1))stack.pop();else if(Object.hasOwn(pairs,c))stack.push(pairs[c]);
  if(stack.length)continue;
  if(/[。！？；;\n]/u.test(c)){push(i+1);continue}
  if(/[，、：]/u.test(c)){
    lastSoft=i+1;
    if(i-start>=limit)push(i+1);
  }
  // Split a long English sentence only at a genuine whitespace after terminal punctuation;
  // do not split a decimal or an IPA token.
  if(/[.!?]/u.test(c)&&/\s/u.test(text[i+1]||'')&&i-start>=limit)push(i+1);
 }
 push(text.length);return out;
}
const inline=s=>e(s).replace(/\*\*([^*\n]+)\*\*/gu,'<strong>$1</strong>');
export function renderReading(value,tag='p'){
 const allowed=['p','span','div'].includes(tag)?tag:'p';
 return '<span class="ld-reading">'+splitMath(value).map(p=>p.type==='math'?renderMathText(p.raw):readingParts(p.value).filter(x=>x.trim()).map(s=>'<'+(allowed==='p'?'span':allowed)+' class="ld-reading-part" dir="auto">'+inline(s)+'</'+(allowed==='p'?'span':allowed)+'>').join('')).join('')+'</span>';
}
// A separate reading view for archived text. The original text remains available
// in an adjacent collapsed source view; this is presentation only.
export function archiveSections(value){
 const text=protectMathLines(value);const sections=[];let current={title:'课程信息',lines:[]};
 for(const line of text.split('\n')){
  const heading=line.match(/^\s*(?:#{1,6}\s+|[一二三四五六七八九十]+[、．.]\s*|\d{1,2}\\?[.、．]\s+|[①②③④⑤⑥⑦⑧⑨⑩]\s*)(\S[\s\S]*)/u);
  if(heading){
   const colon=heading[1].match(/^(.{1,38}?)[：:]\s*(.+)$/u);
   if(colon||line.length<110){
    if(current.lines.length||current.title!=='课程信息')sections.push(current);
    current={title:colon?line.slice(0,line.indexOf(colon[2])).trim():line,lines:colon?[colon[2]]:[]};continue;
   }
  }
  if(!line.trim()){
   if(current.lines.length&&current.lines.at(-1)!=='')current.lines.push('');
  }else current.lines.push(line);
 }
 if(current.lines.length||current.title!=='课程信息')sections.push(current);return sections;
}
function archiveLines(lines){
 let html='';
 for(let i=0;i<lines.length;i++){
  const line=lines[i];if(!line.trim())continue;
  if(/^\s*\|.*\|\s*$/u.test(line)&&/^\s*\|[ |:-]+\|\s*$/u.test(lines[i+1]||'')){
   const cells=s=>s.trim().slice(1,-1).split('|').map(c=>c.trim());
   const head=cells(line);const rows=[];i+=2;
   while(i<lines.length&&/^\s*\|.*\|\s*$/u.test(lines[i])){rows.push(cells(lines[i]));i++}i--;
   html+=`<div class="ld-grammar-table-wrap" tabindex="0" role="region" aria-label="存档表格"><table class="ld-grammar-table"><thead><tr>${head.map(c=>`<th scope="col">${renderMathText(c,inline)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td dir="auto">${renderReading(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }else html+=`<div class="ld-archive-line">${renderReading(line,'span')}</div>`;
 }
 return html;
}
export function renderArchive(value){
 return `<div class="ld-archive-reading">${archiveSections(value).map(s=>`<section class="ld-archive-card"><h4 dir="auto">${inline(s.title)}</h4>${archiveLines(s.lines)}</section>`).join('')}</div>`;
}
