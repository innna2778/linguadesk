// Keep today's roster stable after completing a lesson; share only widget fields.
export function makeWidgetSnapshot({date,rows,completed,rotation,existing,theme,mode,languageName}){
 const byId=new Map(rows.map(l=>[l.id,l]));
 const subjects=[...new Set(['ro',rotation].filter(Boolean))];
 const previous=existing?.date===date&&Array.isArray(existing.ids)?existing.ids:[];
 const ids=[];
 for(const id of previous){
  const l=byId.get(id);
  if(l&&subjects.includes(l.lang)&&l.track!=='extension'&&l.kind!=='review'&&!ids.some(old=>byId.get(old)?.lang===l.lang))ids.push(id);
 }
 for(const lang of subjects){
  if(ids.some(id=>byId.get(id)?.lang===lang))continue;
  const candidates=rows.filter(l=>l.lang===lang&&l.kind!=='review'&&l.track!=='extension').sort((a,b)=>a.number-b.number);
  const todayDone=candidates.find(l=>{const stamp=completed[l.id];if(typeof stamp!=='number'||!Number.isFinite(stamp))return false;const d=new Date(stamp);return date===d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
  const next=todayDone||candidates.find(l=>!completed[l.id]);if(next)ids.push(next.id);
 }
 const snapshot={version:1,date,theme,mode,rows:ids.map(id=>{const l=byId.get(id);return {id,language:String(languageName(l.lang)).slice(0,12),title:String(l.title||id).slice(0,110),done:!!completed[id]}})};
 return {plan:{date,ids},snapshot};
}
