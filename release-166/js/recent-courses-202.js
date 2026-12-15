// Device-local presentation metadata; never writes courses or learning progress.
export const RECENT_KEY='linguadesk_recent_cloud_courses_v1';
const dateOf=l=>typeof l?.sourceDate==='string'&&/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(l.sourceDate)?l.sourceDate.slice(0,10):'';
const formal=l=>l&&typeof l.id==='string'&&l.kind==='chat-original'&&l.track!=='extension'&&Number.isInteger(l.number)&&l.number>0;
function entries(rows){return [...new Map(rows.filter(formal).map(l=>[l.id,{id:l.id,date:dateOf(l)}])).values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));}
export function loadRecent(storage){try{const x=JSON.parse(storage.getItem(RECENT_KEY)||'null');if(!x||!['pulled','published'].includes(x.mode)||!Array.isArray(x.items)||!x.items.every(i=>i&&typeof i.id==='string'&&typeof i.date==='string')||!Number.isFinite(x.at))return null;return x;}catch{return null;}}
export function saveRecent(storage,value){try{storage.setItem(RECENT_KEY,JSON.stringify(value));}catch(err){console.warn('Recent course display metadata could not be saved',err);}return value;}
export function seedRecent(previous,rows,now=Date.now()){if(previous)return previous;const items=entries(rows).filter(x=>x.date);if(!items.length)return null;return {mode:'published',at:now,items:items.filter(x=>x.date===items[0].date)};}
export function recordRecent(previous,added,now=Date.now()){const items=entries(added);return items.length?{mode:'pulled',at:now,items}:previous;}
export function recentRows(record,catalog){const map=new Map(catalog.map(l=>[l.id,l]));return (record?.items||[]).flatMap(i=>map.has(i.id)?[{...map.get(i.id),publicationDate:i.date}]:[]);}
