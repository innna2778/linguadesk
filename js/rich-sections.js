// Shared, language-neutral presentation model. Only trusted geometric primitives
// are rendered, never imported raw SVG or executable HTML.
import {htmlSafe as e} from './engine.js';
import {renderReading} from './reading-layout.js';
const list=x=>Array.isArray(x)?x:[];
const germanDay19={
 grammar:[
 {title:'mögen — 喜欢某种事物',tokens:[{text:'Ich'},{text:'mag',tone:'verb'},{text:'Musik.'}],translation:'I like music. · 我喜欢音乐。'},
 {title:'gern — 喜欢做某件事',tokens:[{text:'Ich'},{text:'höre',tone:'verb'},{text:'gern',tone:'accent'},{text:'Musik.'}],translation:'I like listening to music. · 我喜欢听音乐。'}],
 mouth:[
 {symbol:'ö /øː/',word:'hören /ˈhøːʁən/',shape:'transition',from:'/eː/',to:'/øː/',fromShape:'mid-wide',toShape:'mid-round',tip:'先发长音 e，保持舌位不动，再将嘴唇收圆。'},
 {symbol:'ü /yː/',word:'üben /ˈyːbən/',shape:'transition',from:'/iː/',to:'/yː/',fromShape:'high-wide',toShape:'high-round',tip:'先发长音 i，再将嘴唇收圆，类似汉语拼音的 ü。'}],
 pronunciationNotes:['这两个变音字母的关键是舌头保持前元音的位置，同时将嘴唇收圆。','注意 ö 和 ü 不等于普通的 o 和 u。','先慢速跟读两遍，再以正常速度跟读三遍。Musik 的重音在第二个音节，höre 和 übe 的重音在第一个音节。'],
 listen:[{text:'Ich höre gern Musik.',ipa:'/ɪç ˈhøːʁə ɡɛʁn muˈziːk/',url:'https://translate.google.com/?sl=de&tl=zh-CN&text=Ich%20h%C3%B6re%20gern%20Musik.&op=translate'},{text:'Ich übe gern Deutsch.',ipa:'/ɪç ˈyːbə ɡɛʁn dɔʏtʃ/',url:'https://translate.google.com/?sl=de&tl=zh-CN&text=Ich%20%C3%BCbe%20gern%20Deutsch.&op=translate'}]
};
export function richSectionsFor(l){
 const supplied=l?.richSections||{}; const src=String(l?.sourceContent||'')+'\n'+String(l?.sourceRaw||'');
 // Recover the two original diagrams from the confirmed Day 19 transcript.
 // Guard on source content, not language alone; no invented diagrams for other lessons.
 const match=l?.lang==='de'&&l?.number===5&&src.includes('mögen')&&src.includes('hören')&&src.includes('üben')&&src.includes('/øː/')&&src.includes('/yː/')&&src.includes('舌位');
 if(!match)return supplied;
 const result={...germanDay19,...supplied};for(const key of Object.keys(germanDay19))if(!list(supplied[key]).length)result[key]=germanDay19[key];
 return result;
}
export function renderRichSentences(l){const r=richSectionsFor(l);if(!list(r.grammar).length&&!list(r.rules).length)return '';return `<div class="rich-grammar">${list(r.grammar).map(g=>`<article class="rich-sentence panel"><div class="small muted">${e(g.title)}</div><div class="rich-tokens">${list(g.tokens).map(t=>`<span class="rich-token ${['verb','negative','accent'].includes(t.tone)?t.tone:'normal'}" dir="auto">${e(t.text)}</span>`).join('')}</div><p class="small muted" style="text-align:center">${renderReading(g.translation)}</p></article>`).join('')}${list(r.rules).length?`<ul class="rich-rules">${r.rules.map(x=>`<li>${renderReading(x)}</li>`).join('')}</ul>`:''}</div>`;}
const dims={'mid-wide':[24,9,17,4],'mid-round':[15,13,9,8],'high-wide':[27,7,20,3],'high-round':[12,12,6,7],wide:[37,20,29,12],round:[19,20,10,12]};
function lip(shape,x,y){const [rx,ry,ix,iy]=dims[shape]||dims.wide;return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#B97575"/><ellipse cx="${x}" cy="${y}" rx="${ix}" ry="${iy}" fill="#482C2C"/>`;}
function mouthSvg(x){if(x.shape==='transition')return `<svg viewBox="0 0 150 85" role="img" aria-label="${e(x.from)} 到 ${e(x.to)} 的口型变化">${lip(x.fromShape,35,40)}<path d="M68 40 H90 M84 34 L90 40 L84 46" stroke="currentColor" stroke-width="1.5" fill="none"/>${lip(x.toShape,117,40)}<g fill="currentColor" font-size="12" text-anchor="middle"><text x="35" y="75">${e(x.from)}</text><text x="117" y="75">${e(x.to)}</text></g></svg>`;return `<svg viewBox="0 0 140 90" role="img" aria-label="${e(x.symbol)} 的口型示意">${lip(x.shape,70,40)}${x.shape==='wide'?'<path d="M45 33 Q70 28 95 33 L92 37 H48Z" fill="#FFF8ED"/>':''}</svg>`;}
function safeListen(url){try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='translate.google.com'?u.href:''}catch{return ''}}
export function renderRichPronunciation(l){const r=richSectionsFor(l);if(!list(r.mouth).length&&!list(r.pronunciationNotes).length&&!list(r.listen).length)return '';return `${list(r.mouth).length?`<h2 class="chapter">发音与口型示意</h2><div class="rich-mouth-grid">${r.mouth.map(x=>`<article class="rich-mouth panel"><strong>${e(x.symbol||'')}</strong>${mouthSvg(x)}<div class="small muted" dir="auto">${e(x.word||'')}</div><p>${renderReading(x.tip)}</p></article>`).join('')}</div>`:''}${list(r.listen).length?`<h2 class="chapter">今日听读练习</h2>${r.listen.map(x=>`<article class="panel rich-listen"><b dir="auto">${e(x.text)}</b><div class="small muted">${e(x.ipa)}</div><div class="controlrow"><button class="btn secondary" data-speak="${e(encodeURIComponent(x.text||''))}" data-lang="${e(l.lang)}">▶ 系统朗读</button>${safeListen(x.url)?`<a class="btn secondary" href="${e(safeListen(x.url))}" target="_blank" rel="noopener noreferrer">原课外部听读</a>`:''}</div></article>`).join('')}`:''}${list(r.pronunciationNotes).length?`<div class="panel rich-notes">${r.pronunciationNotes.map(x=>`<p>${renderReading(x)}</p>`).join('')}</div>`:''}`;}
