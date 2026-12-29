// Shared vocabulary playback, independent of course publication and progress.
// Course language identifies the subject; it is not the TTS voice for science.
import {htmlSafe as e} from './engine.js';
import {locales} from './voice-settings-233.js';

const mathNames=new Map([
 ['O(g)','big O of g'],['Li(x)','logarithmic integral'],['π(x)','prime counting function']
]);
const greek={α:'alpha',β:'beta',γ:'gamma',δ:'delta',ε:'epsilon',θ:'theta',λ:'lambda',μ:'mu',π:'pi',ρ:'rho',σ:'sigma',τ:'tau',φ:'phi',ψ:'psi',ω:'omega',Δ:'delta',Σ:'sigma',Ω:'omega'};

export function termSpeech(subject,term){
 if(typeof term!=='string'||!term.trim()||term.length>4000)return null;
 if(Object.hasOwn(locales,subject))return {text:term,lang:subject,technical:false};
 let text=term.trim().normalize('NFC');
 if(subject==='math'&&mathNames.has(text))text=mathNames.get(text);
 // Bilingual labels: prefer an explicitly supplied English phrase, not a
 // guessed translation. Never read raw TeX or complex symbolic expressions.
 if(/[\\\u3400-\u9fff]/u.test(text)){
  const match=text.match(/[（(]([A-Za-z][A-Za-z0-9 .’'\-/]*[A-Za-z0-9])[）)]/u);
  if(!match)return null;
  text=match[1];
 }
 text=text.replace(/[αβγδεθλμπρστφψωΔΣΩ]/gu,c=>' '+greek[c]+' ').replace(/\s+/g,' ').trim();
 if(!/[A-Za-z]/.test(text)||/[=∫∑√^_{}<>]/u.test(text))return null;
 return {text,lang:'en',technical:true};
}

export function vocabSpeechButton(subject,term,{review=false}={}){
 const speech=termSpeech(subject,term);if(!speech)return '';
 const label=speech.technical?'朗读英文术语 '+speech.text:'朗读 '+speech.text;
 return '<button type="button" class="'+(review?'btn secondary':'iconbtn')+'" data-speak="'+e(encodeURIComponent(speech.text))+'" data-lang="'+e(speech.lang)+'" title="'+(speech.technical?'播放英文术语发音':'播放系统发音')+'" aria-label="'+e(label)+'">'+(review?'▶ 朗读':'▶')+'</button>';
}
