import {hasApprovedSource} from './approved-source.js';
// Display and export only identifiable archived chat lessons. Never promote examples
// or reconstructed built-in courses into the official catalogue. Existing progress
// is stored independently and is not deleted by this policy.
export function isChatOriginal(l){return !!(l&&l.kind==='chat-original'&&typeof l.id==='string'&&typeof l.lang==='string'&&Number.isInteger(l.number)&&l.number>=0&&[l.sourceContent,l.sourceRaw].some(s=>typeof s==='string'&&s.trim())&&hasApprovedSource(l));}
export function courseKey(l){return l.track==='extension'?`${l.lang}:extension:${l.series||l.id}:${l.extensionNumber??l.id}`:`${l.lang}:${l.number}`;}
export function originalCatalog(state){
 const by=new Map();
 for(const l of state?.customLessons||[]){if(!isChatOriginal(l))continue; const k=courseKey(l); const prior=by.get(k);if(!prior||quality(l)>quality(prior))by.set(k,l);}
 return [...by.values()];
}
const quality=l=>(l.sourceCapture==='user-pasted-original'?4:0)+(l.sourceRaw?2:0)+(l.richSections?1:0);
// Deduplicate identical vocabulary cards without changing original indices used by review.
export function vocabularyEntries(l){const seen=new Set();return (l.vocab||[]).map((v,i)=>({v,i})).filter(({v})=>{const key=JSON.stringify([String(v.term||'').normalize('NFC').trim(),String(v.meaning||'').normalize('NFC').trim()]);if(seen.has(key))return false;seen.add(key);return true;});}
