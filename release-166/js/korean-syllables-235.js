// Korean beginner pronunciation: derive orthographic syllables from the stored word;
// connected IPA is taken only from an explicitly syllabified source transcription.
// This module never rewrites a lesson or guesses sandhi from its spelling.
const INITIAL=[...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const VOWEL=[...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const FINAL=['',...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const onsetRR=['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h'];
const vowelRR=['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i'];
const finalRR=['','k','k','k','n','n','n','t','l','k','m','l','l','l','p','l','m','p','p','t','t','ng','t','t','k','t','p','t'];
const starts={
 'ㄱ':'舌根轻抵软腭再放开；词首常偏 k，元音间可偏 g。','ㄲ':'舌根收紧再放开，不强送气。','ㄴ':'舌尖抵上齿龈，气流走鼻腔。','ㄷ':'舌尖轻抵上齿龈再放开；词首常偏 t，元音间可偏 d。','ㄸ':'舌尖抵上齿龈，收紧后迅速放开。','ㄹ':'舌尖轻弹上齿龈，像很短的 r。','ㅁ':'双唇闭合，气流走鼻腔。','ㅂ':'双唇轻闭再放开；词首常偏 p，元音间可偏 b。','ㅃ':'双唇收紧后放开，不强送气。','ㅅ':'舌尖靠近上齿龈，让气流摩擦；遇 i/y 常变为更靠后的音。','ㅆ':'类似 s，但发音更紧。','ㅇ':'在音节开头不发音，直接发元音。','ㅈ':'舌面前部靠近硬腭，轻阻气再放开。','ㅉ':'舌面前部收紧，阻气后迅速放开。','ㅊ':'舌面前部阻气后放开，明显送气。','ㅋ':'舌根抵软腭，放开时明显送气。','ㅌ':'舌尖抵上齿龈，放开时明显送气。','ㅍ':'双唇闭合再放开，明显送气。','ㅎ':'喉部轻轻送气，像 h。'
};
const nuclei={
 'ㅏ':'[a] 张嘴，舌位低，嘴唇不圆。','ㅐ':'[ɛ]（常与ㅔ合流）；嘴唇不圆，前舌位置偏中低。','ㅑ':'[ja] 从短促的 y 滑向 a，一口气发完。','ㅒ':'[jɛ] 或 [je]，从 y 滑向 ae。','ㅓ':'[ʌ] 或接近 [ɔ̜]；嘴唇自然、不像ㅗ那样圆，舌位偏后。','ㅔ':'[e] 舌面偏前，嘴唇自然；很多现代说话者与ㅐ合流。','ㅕ':'[jʌ] 从 y 滑向 eo，嘴唇不要刻意圆起。','ㅖ':'[je] 从 y 滑向 e。','ㅗ':'[o] 舌位偏后、嘴唇收圆。','ㅘ':'[wa] 先圆唇，再迅速滑到 a。','ㅙ':'[wɛ] / [we]，从短促 w 滑向 e/ae。','ㅚ':'常见 [we]，也有单元音读法，嘴唇先圆。','ㅛ':'[jo] 从 y 滑向圆唇 o。','ㅜ':'[u] 舌位向后偏高，嘴唇收圆。','ㅝ':'[wʌ] 从 w 滑向 eo。','ㅞ':'[we] 从 w 滑向 e。','ㅟ':'常见 [wi]，也有单元音读法；从圆唇向 i 滑动。','ㅠ':'[ju] 从 y 滑向圆唇 u。','ㅡ':'[ɯ] 舌位偏后偏高，嘴唇不圆；不是圆唇的 u。','ㅢ':'拼写 ui；实际可能读 [ɯi]、[i] 或 [e]，取决于位置及语法。','ㅣ':'[i] 舌位向前偏高，嘴唇不圆。'
};
const codas={
 'ㄱ':'舌根抵软腭收住 [k̚]，不释放、不加元音。','ㄲ':'通常收作 [k̚]，不释放。','ㄴ':'舌尖抵上齿龈，以鼻音 [n] 收尾。','ㄷ':'通常收作不释放的 [t̚]，不加元音。','ㄹ':'舌尖抵上齿龈，以 [l] 收尾。','ㅁ':'双唇闭住，以鼻音 [m] 收尾。','ㅂ':'双唇闭住，收作 [p̚]，不要弹开嘴唇或补元音。','ㅅ':'独立收尾收作 [t̚]，不读 s。','ㅆ':'独立收尾收作 [t̚]。','ㅇ':'舌根抵软腭，以鼻音 [ŋ]（ng）收尾。','ㅈ':'独立收尾收作 [t̚]。','ㅊ':'独立收尾收作 [t̚]。','ㅋ':'独立收尾收作 [k̚]。','ㅌ':'独立收尾收作 [t̚]。','ㅍ':'独立收尾收作 [p̚]。','ㅎ':'独立收尾通常作 [t̚]；遇到后一个音节时可能发生其他变化。'
};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function decomposeKoreanSyllable(ch){
 if(typeof ch!=='string'||[...ch].length!==1)return null;
 const n=ch.codePointAt(0)-0xac00;
 if(n<0||n>=11172)return null;
 const i=Math.floor(n/588),v=Math.floor(n%588/28),f=n%28;
 return {syllable:ch,initial:INITIAL[i],vowel:VOWEL[v],final:FINAL[f],cue:onsetRR[i]+vowelRR[v]+finalRR[f]};
}
export function koreanSyllableRows(entry){
 const chars=[...String(entry?.text??'').normalize('NFC')].filter(c=>/[가-힣]/u.test(c));
 if(!chars.length||chars.length>48)return [];
 const ipa=String(entry?.ipa??'').match(/^\s*(?:\/([^\/\r\n]+)\/|\[([^\]\r\n]+)\])/u);
 const segments=(ipa?.[1]??ipa?.[2]??'').split('.').map(x=>x.trim());
 // Do not pretend a transcription without explicit one-to-one syllable boundaries is aligned.
 const aligned=Boolean(ipa&&segments.length===chars.length&&segments.every(s=>s&&!/\s/u.test(s))&&!/[^가-힣\s.,!?'’…·-]/u.test(String(entry?.text??'')));
 return chars.map((ch,i)=>{
  const row=decomposeKoreanSyllable(ch);
  const connected=aligned?segments[i]:'';
  const changes=[];
  if(row.final==='ㅂ'&&/m$/u.test(connected))changes.push('整词中这个收音发生鼻音化：ㅂ → [m]。');
  if(row.final==='ㄱ'&&/ŋ$/u.test(connected))changes.push('整词中这个收音发生鼻音化：ㄱ → [ŋ]。');
  if(row.initial==='ㅅ'&&/^s͈/u.test(connected))changes.push('整词中ㅅ发生紧音化，读紧的 [s͈]。');
  return {...row,connected,initialGuide:starts[row.initial],vowelGuide:nuclei[row.vowel],finalGuide:row.final?(codas[row.final]??'这是复合收音，具体实际读音随语境变化，优先参考整词发音。'):'无收音：元音结束即可。',changes};
 });
}
export function renderKoreanSyllables(entry){
 const rows=koreanSyllableRows(entry);if(!rows.length)return '';
 const aligned=rows.every(x=>x.connected);
 return `<section class="ko-syllable-breakdown" style="flex:1 0 100%;min-width:0;width:100%;display:grid;gap:10px;margin-top:12px"><h3 style="margin:0;font-size:1em">逐音节拼读</h3><p class="small muted" style="margin:0">先看字母，再听单个字块；最后听上方整词。单字朗读不一定等同于连读后的音。${aligned?'「整词中的音」来自本课 IPA。':'本词未提供可一一对齐的分音节 IPA；以下仅拆解拼写，不猜测连读。'}</p>${rows.map(r=>`<article style="padding:10px 0;border-top:1px solid rgba(128,128,128,.25);min-width:0"><div class="row wrap" style="align-items:center;justify-content:space-between;gap:8px"><div><strong lang="ko" style="font-size:1.45em">${esc(r.syllable)}</strong> <span lang="ko">${esc([r.initial,r.vowel,r.final].filter(Boolean).join(' + '))}</span></div><button type="button" class="btn secondary" data-speak="${encodeURIComponent(r.syllable)}" data-lang="ko" aria-label="单独朗读 ${esc(r.syllable)}">▶ 单字</button></div><p class="small" style="margin:4px 0 8px">独立拼写提示：<b>${esc(r.cue)}</b>${r.connected?` · 整词中的音：<b>[${esc(r.connected)}]</b>`:''}</p><div class="small" style="line-height:1.6"><div><b>初声 ${esc(r.initial)}</b>：${esc(r.initialGuide)}</div><div><b>中声 ${esc(r.vowel)}</b>：${esc(r.vowelGuide)}</div><div><b>终声 ${esc(r.final||'无')}</b>：${esc(r.finalGuide)}</div>${r.changes.map(s=>`<p style="margin:5px 0 0"><strong>连读：</strong>${esc(s)}</p>`).join('')}</div></article>`).join('')}</section>`;
}
