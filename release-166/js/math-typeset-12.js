// Presentation only. Course strings are never executable.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const delimiters=[['\\[','\\]',true],['\\(','\\)',false],['$$','$$',true],['$','$',false]];
const isEscaped=(s,i)=>{let n=0;while(i>0&&s[--i]==='\\')n++;return n%2===1;};
export function splitMath(value){
 const s=String(value??'');const tokens=[];let start=0,i=0;
 while(i<s.length){
  if(s.charCodeAt(i)===96&&!isEscaped(s,i)){let j=i;while(s.charCodeAt(j)===96)j++;const mark=s.slice(i,j),end=s.indexOf(mark,j);i=end<0?j:end+mark.length;continue;}
  const d=delimiters.find(([open])=>s.startsWith(open,i)&&!isEscaped(s,i));
  if(!d){i++;continue;}
  const [open,close,display]=d;let end=i+open.length;
  if(open==='$'&&(/\s/.test(s[end]||'')||s[end]==='$'||/\d/.test(s[end]||''))){i++;continue;}
  while((end=s.indexOf(close,end))>=0&&(isEscaped(s,end)||(close==='$'&&(s[end-1]==='$'||s[end+1]==='$'||/\s/.test(s[end-1]||'')))))end+=close.length;
  if(end<0||end===i+open.length||(!display&&s.slice(i+open.length,end).includes('\n'))){i+=open.length;continue;}
  if(i>start)tokens.push({type:'text',value:s.slice(start,i)});
  tokens.push({type:'math',tex:s.slice(i+open.length,end).trim(),display,raw:s.slice(i,end+close.length)});
  i=end+close.length;start=i;
 }
 if(start<s.length)tokens.push({type:'text',value:s.slice(start)});
 return tokens;
}
export function protectMathLines(value){return splitMath(value).map(p=>p.type==='math'?p.raw.replace(/\r?\n/g,' '):p.value).join('');}
const supers={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁺':'+','⁻':'-','⁼':'=','⁽':'(','⁾':')','ⁱ':'i','ⁿ':'n','ˣ':'x','ʸ':'y'};
const subs={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9','₊':'+','₋':'-','ₙ':'n','ₖ':'k','ₜ':'t','ᵢ':'i'};
export function legacyTex(value){
 let s=String(value??'').trim();
 if(!s||s.length>4096||/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s))return null;
 if(splitMath(s).some(x=>x.type==='math'))return null;
 if(!/[=≈≠<>≤≥∑Σ∫√∞^_′²³₀₁₂ⁿˣ\\]/u.test(s))return null;
 if(/\\[A-Za-z]+/.test(s))return s;
 s=s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁱⁿˣʸ]+/gu,m=>'^'+'{'+[...m].map(c=>supers[c]).join('')+'}');
 s=s.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋ₙₖₜᵢ]+/gu,m=>'_{'+[...m].map(c=>subs[c]).join('')+'}');
 s=s.replace(/\^\(([^()]*)\)/g,'^{$1}').replace(/_([A-Za-z]{2,})\b/g,'_{\\mathrm{$1}}');
 s=s.replace(/[−–]/g,'-').replace(/…/g,'\\ldots ').replace(/∞/g,'\\infty ').replace(/≤/g,'\\leq ').replace(/≥/g,'\\geq ').replace(/≈/g,'\\approx ').replace(/≠/g,'\\ne ').replace(/∫/g,'\\int ').replace(/∑/g,'\\sum ').replace(/′/g,"'");
 return s;
}
function placeholder(tex,display,raw){
 return '<span class="ld-tex '+(display?'ld-tex-display':'ld-tex-inline')+'" dir="ltr" data-ld-tex="'+esc(tex)+'" data-ld-display="'+(display?'1':'0')+'">'+esc(raw??tex)+'</span>';
}
export function renderMathText(value,renderPlain=esc){return splitMath(value).map(p=>p.type==='math'?placeholder(p.tex,p.display,p.raw):renderPlain(p.value)).join('');}
export function renderFormulaField(value){const s=String(value??'');const parts=splitMath(s);if(parts.some(p=>p.type==='math'))return renderMathText(s);const tex=legacyTex(s);return tex===null?esc(s):placeholder(tex,true,s);}
const bad=/\\(?:require|href|url|htmlClass|htmlId|htmlStyle|htmlData|class|style|cssId|unicode|includegraphics|input|def|gdef|edef|xdef|newcommand|renewcommand|providecommand|let|catcode|csname|expandafter|loop)\b/i;
export function checkTex(tex){
 if(typeof tex!=='string'||!tex.trim()||tex.length>8192||bad.test(tex))throw Error('不支持或不安全的公式');
 let depth=0;
 for(let i=0;i<tex.length;i++){if(isEscaped(tex,i))continue;if(tex[i]==='{')depth++;if(tex[i]==='}'&&--depth<0)throw Error('公式花括号不匹配');}
 if(depth!==0)throw Error('公式花括号不匹配');return tex;
}
let ready=null;
function engine(){
 if(ready)return ready;
 ready=new Promise((resolve,reject)=>{
  const finish=()=>{const mj=globalThis.MathJax;if(!mj?.startup?.promise){reject(Error('公式引擎未初始化'));return;}mj.startup.promise.then(()=>{if(typeof mj.tex2svg!=='function')throw Error('公式引擎不可用');resolve(mj);}).catch(reject);};
  if(globalThis.MathJax?.tex2svg||globalThis.MathJax?.startup?.promise){finish();return;}
  globalThis.MathJax={startup:{typeset:false},tex:{packages:['base','ams'],maxBuffer:8192,maxMacros:1000,formatError:(_jax,error)=>{throw error;}},svg:{fontCache:'none'},options:{enableMenu:false}};
  const script=document.createElement('script');script.src=new URL('../vendor/mathjax-3.2.2/tex-svg.js',import.meta.url).href;script.async=true;script.onload=finish;script.onerror=()=>{script.remove();reject(Error('公式引擎加载失败'));};document.head.append(script);
 }).catch(e=>{ready=null;throw e;});return ready;
}
export function mountFormulaTypesetting(root){
 const list=[...(root?.querySelectorAll('.ld-tex[data-ld-tex]')||[])].filter(n=>!n.dataset.ldRendered&&!n.closest('pre,code,textarea,svg'));
 if(!list.length)return Promise.resolve({total:0,failed:0});
 return engine().then(mj=>{let failed=0;for(const n of list){if(!n.isConnected)continue;try{const tex=checkTex(n.dataset.ldTex);const node=mj.tex2svg(tex,{display:n.dataset.ldDisplay==='1'});if(node.querySelector('merror,[data-mml-node="merror"]')||!node.querySelector('svg'))throw Error('公式转换失败');n.replaceChildren(node);n.dataset.ldRendered='1';n.classList.remove('ld-tex-error');}catch(e){failed++;n.classList.add('ld-tex-error');n.title='公式未能转换，原始表达式已保留';console.warn('LinguaDesk formula render:',e.message);}}
 return {total:list.length,failed};}).catch(e=>{for(const n of list){n.classList.add('ld-tex-error');n.title='公式引擎暂不可用，已保留原文';}console.warn('LinguaDesk formula engine:',e.message);return {total:list.length,failed:list.length};});
}


// Shared publishing preflight: extract original and visible math separately.
export function auditLessonFormulas(lesson,{strict=true}={}){
 const issues=[],all=[],visible=[],raw=[];
 const skip=/^(?:id|lang|kind|track|series|sourceUrl|sourceChatId|sourceRawSha256|sourceDate|svg|html|sourceRunId)$/;
 function visit(v,path,dst,typed=false){
  if(typeof v==='string'){
   const parts=splitMath(v);
   for(const p of parts){if(p.type==='math'){try{checkTex(p.tex);dst.push({path,tex:p.tex,display:p.display});}catch(e){issues.push(path+': '+e.message);}}
    else if(strict&&/\\[\[\]()]/.test(p.value.replace(/\x60{3}[\s\S]*?\x60{3}|\x60[^\x60]*\x60/g,'')))issues.push(path+': 未配对的公式分隔符');
   }
   if(typed&&!parts.some(p=>p.type==='math')&&v.trim()){
    const tex=legacyTex(v);if(tex){try{checkTex(tex);dst.push({path,tex,display:true});}catch(e){issues.push(path+': '+e.message);}}
    if(strict)issues.push(path+': 新公式字段必须使用明确的 LaTeX 分隔符');
   }
  }else if(Array.isArray(v))v.forEach((x,i)=>visit(x,path+'['+i+']',dst,typed));
  else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))if(!skip.test(k))visit(x,path+'.'+k,dst,k==='formulas'||k==='formula');
 }
 for(const key of ['vocab','grammar','grammarBlocks','derivation','dialogue','quiz','extraExercises','richSections','pronounce'])visit(lesson[key],key,visible);
 visit(lesson.sourceRaw||lesson.sourceContent||'','sourceRaw',raw);
 if(lesson.sourceContent&&lesson.sourceRaw&&lesson.sourceContent!==lesson.sourceRaw)visit(lesson.sourceContent,'sourceContent',all);
 const norm=s=>s.replace(/\s+/g,'');
 const vis=new Set(visible.map(p=>norm(p.tex)));
 if(strict){for(const p of raw)if(!vis.has(norm(p.tex)))issues.push('原课公式未进入可见结构：'+p.tex.slice(0,180));
 if(lesson.lang==='math'&&!raw.length&&!visible.length)issues.push('数学课未声明任何可排版公式');}
 const formulas=[...visible,...raw,...all].filter((p,i,a)=>a.findIndex(q=>q.tex===p.tex&&q.display===p.display)===i);
 return {id:lesson.id,formulas,issues,rawCount:raw.length,visibleCount:visible.length};
}
