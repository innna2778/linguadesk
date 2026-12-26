// Local wall-clock days. Construct boundaries in local time, including DST changes.
const pad=n=>String(n).padStart(2,'0');
export function dayKey(at,hour=0,offset=0){
 const d=new Date(at);
 d.setDate(d.getDate()+offset-(d.getHours()<hour?1:0));
 return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
}
export function aggregate(spans,state,hour,now=Date.now()){
 const days=new Map(),hours=Array(24).fill(0);
 function row(at){
  const key=dayKey(at,hour);
  if(!days.has(key))days.set(key,{ms:0,reviews:0,errors:0,completed:0});
  return days.get(key);
 }
 // Overlapping sessions, repeated checkpoints and tabs contribute once.
 let end=0;
 for(const s of [...spans].sort((a,b)=>a.start-b.start)){
  if(!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start<=0)continue;
  let t=Math.max(end,s.start),limit=Math.min(now,s.end);
  if(t>=limit)continue;
  end=limit;
  while(t<limit){
   const d=new Date(t),next=Math.min(limit,t+3600000-d.getMinutes()*60000-d.getSeconds()*1000-d.getMilliseconds());
   row(t).ms+=next-t;hours[d.getHours()]+=next-t;t=next;
  }
 }
 const valid=t=>Number.isSafeInteger(t)&&t>0&&t<=now;
 const seen=new Set();
 for(const c of state.flashcards||[])for(const e of c.fsrs6?.events||[]){
  const key=JSON.stringify([c.id,e.id]);
  if(valid(e.at)&&!seen.has(key)){row(e.at).reviews++;seen.add(key)}
 }
 for(const err of Object.values(state.reviewErrors||{})){
  for(const t of err.times||[err.at])if(valid(t))row(t).errors++;
 }
 for(const t of Object.values(state.completed||{}))if(valid(t))row(t).completed++;
 return {days,hours};
}
// One journal row per continuous activity period. 15s checkpoints update the same key.
export function makeClock(write){
 let span=null,last=0,interaction=0,enabled=false;
 function tick(now,close=false){
  if(!span)return;
  // Suspended WebViews can miss visibility events. Never charge long timer gaps.
  if(now<last||now-last>45000){span=null;return}
  last=now;
  span.end=Math.min(now,interaction+90000);
  if(span.end>span.start)write({...span});
  if(close||span.end<now)span=null;
 }
 function touch(now){
  if(!enabled)return;
  if(span&&(now-interaction>=90000||now-last>45000||now<last))tick(now,true);
  interaction=now;
  if(!span){last=now;span={id:crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),start:now,end:now}}
 }
 return {tick,touch,set(on,now){
  if(on===enabled)return;
  enabled=on;
  if(on)touch(now);else tick(now,true);
 }};
}
export function studyClock(){
 let opening,failed=false,studying=false,paused=false,covered=false;
 function db(){
  return opening??=new Promise((ok,bad)=>{
   const req=indexedDB.open('LinguaDesk-study-l5',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('sessions',{keyPath:'id'});
   req.onsuccess=()=>ok(req.result);req.onerror=bad;
  });
 }
 const clock=makeClock(async span=>{
  try{
   const tx=(await db()).transaction('sessions','readwrite');
   tx.onabort=()=>{failed=true};
   tx.objectStore('sessions').put(span);
  }catch{failed=true}
 });
 const update=()=>clock.set(studying&&!paused&&!covered&&!document.hidden,Date.now());
 const stop=()=>{paused=true;update()},resume=()=>{paused=false;update()};
 for(const name of ['pagehide','ld-study-pause','blur'])window.addEventListener(name,stop);
 for(const name of ['pageshow','ld-study-resume','focus'])window.addEventListener(name,resume);
 document.addEventListener('visibilitychange',update);
 for(const name of ['keydown','pointerdown','scroll','input'])window.addEventListener(name,()=>clock.touch(Date.now()),{capture:true,passive:true});
 setInterval(()=>clock.tick(Date.now()),15000);
 return {mount(on){studying=on;update()},cover(on){covered=on;update()},async read(){
  try{
   const database=await db();
   const spans=await new Promise((ok,bad)=>{
    const r=database.transaction('sessions').objectStore('sessions').getAll();
    r.onsuccess=()=>ok(r.result);r.onerror=bad;
   });
   return {spans,failed};
  }catch{return {spans:[],failed:true}}
 }};
}
const matrix=/矩阵乘法|矩阵相乘|矩阵乘积|matrix multiplication|matrix product/i;
const attention=/注意力|attention|transformer/i;
export function concepts(lesson){
 const terms=new Set((lesson.vocab||[]).map(v=>String(v.term||'').trim()).filter(Boolean));
 const text=[lesson.title,lesson.subtitle,lesson.sourceContent,lesson.sourceRaw,...terms].join('\n');
 if(lesson.lang==='math'&&matrix.test(text))terms.add(text.match(matrix)[0]);
 if(lesson.lang==='ai'&&attention.test(text)&&![...terms].some(t=>attention.test(t)))terms.add(text.match(attention)[0]);
 return [...terms];
}
export const needsMatrix=l=>l?.lang==='ai'&&attention.test([l.title,l.subtitle,l.sourceContent,l.sourceRaw,...concepts(l)].join(' '));
export async function prerequisite(rows,load,cancel=()=>false){
 const math=rows.filter(l=>l.lang==='math');
 const weight=l=>matrix.test(l.title)?2:l.vocab?.some(v=>matrix.test(v.term))?1:0;
 for(const l of math.sort((a,b)=>weight(b)-weight(a))){
  if(cancel())return null;
  const full=await load(l.id);
  if(!full)continue;
  const match=[...(full.vocab||[]).map(v=>v.term),full.sourceContent,full.sourceRaw,full.title].join('\n').match(matrix);
  if(match)return {id:l.id,title:l.title,term:match[0],query:match[0]};
 }
 return null;
}
