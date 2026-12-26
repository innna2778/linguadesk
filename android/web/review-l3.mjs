// FSRS-6, default weights. See https://github.com/open-spaced-repetition/py-fsrs/blob/main/fsrs/scheduler.py
// LinguaDesk policy: 90% target, no fuzz, one 10-minute relearning step.
export const DAY=86400000;
const W=[.212,1.2931,2.3065,8.2956,6.4133,.8334,3.0194,.001,1.8722,.1666,.796,1.4835,.0614,.2629,1.6483,.6014,1.8729,.5425,.0912,.0658,.1542];
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const initialD=g=>W[4]-Math.expm1(W[5]*(g-1));
const factor=Math.pow(.9,-1/W[20])-1;
export function recall(s,days){
 return Math.pow(1+factor*Math.max(0,days)/s,-W[20]);
}
export function schedule(previous,g,at){
 if(![1,2,3,4].includes(g)||!Number.isSafeInteger(at)||at<=0||at>8e15)throw Error('评分或时间无效');
 let s=W[g-1],d=initialD(g);
 if(previous){
  const {stability:S,difficulty:D,lastReviewed:last}=previous;
  const days=Math.floor((at-last)/DAY);
  if(days<0)throw Error('请检查设备时间');
  const r=recall(S,days);
  d=W[7]*initialD(4)+(1-W[7])*(D-W[6]*(g-3)*(10-D)/9);
  if(!days){
   const change=Math.exp(W[17]*(g-3+W[18]))*S**(-W[19]);
   s=S*(g===1?change:Math.max(1,change));
  }else if(g===1){
   s=Math.min(S/Math.exp(W[17]*W[18]),W[11]*D**(-W[12])*Math.expm1(W[13]*Math.log1p(S))*Math.exp((1-r)*W[14]));
  }else{
   const bonus=g===2?W[15]:g===4?W[16]:1;
   s=S*(1+Math.exp(W[8])*(11-D)*S**(-W[9])*Math.expm1((1-r)*W[10])*bonus);
  }
 }
 s=Math.max(.001,s);
 const delay=g===1?600000:clamp(Math.round(s),1,36500)*DAY;
 return {stability:s,difficulty:clamp(d,1,10),lastReviewed:at,dueAt:at+delay};
}
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function seed(card){
 if(card.fsrs6)return card.fsrs6.seed??null;
 if(!(card.lastReviewed>0))return null;
 // A legacy interval is an estimate, never an invented rating.
 return {lastReviewed:card.lastReviewed,difficulty:5,stability:clamp((card.dueAt-card.lastReviewed)/DAY||1,.1,36500)};
}
export function replay(card,events=card.fsrs6?.events||[]){
 if(!events.length)return card;
 const unique=new Map();
 for(const e of events){
  if(e.v!==6||typeof e.id!=='string'||!e.id||e.id.length>100||!Number.isSafeInteger(e.at)||![1,2,3,4].includes(e.g))throw Error('无法读取复习事件');
  const old=unique.get(e.id);
  if(old&&(old.at!==e.at||old.g!==e.g))throw Error('复习事件冲突');
  unique.set(e.id,e);
 }
 const sorted=[...unique.values()].sort((a,b)=>a.at-b.at||cmp(a.id,b.id));
 const start=seed(card);
 let memory=start;
 for(const e of sorted)memory=schedule(memory,e.g,e.at);
 return {...card,lastReviewed:memory.lastReviewed,dueAt:memory.dueAt,
  fsrs6:{seed:start,events:sorted,stability:memory.stability,difficulty:memory.difficulty}};
}
export function newEventId(){
 return crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
}
export function rate(card,g,at=Date.now(),id=newEventId()){
 const events=card.fsrs6?.events||[];
 return replay(card,[...events,{id,g,at,v:6}]);
}
export function mergeReview(a,b,winner){
 if(!a?.fsrs6&&!b?.fsrs6)return winner;
 if(!a||!b)return replay(winner);
 const events=[...(a.fsrs6?.events||[]),...(b.fsrs6?.events||[])];
 const seeds=[a,b].filter(c=>c.fsrs6).map(seed);
 const start=seeds.sort((x,y)=>(x?.lastReviewed||0)-(y?.lastReviewed||0)||(x?.stability||0)-(y?.stability||0))[0];
 return replay({...winner,fsrs6:{seed:start}},events);
}
export function estimate(card,now){
 if(!card.fsrs6)return null;
 return recall(card.fsrs6.stability,(now-card.lastReviewed)/DAY);
}
export function preview(card,g,now){
 const prior=card.fsrs6?{...card.fsrs6,lastReviewed:card.lastReviewed}:seed(card);
 const delay=schedule(prior,g,Math.max(now,card.lastReviewed||0)).dueAt-Math.max(now,card.lastReviewed||0);
 return delay<DAY?'10 分钟':delay/DAY+' 天';
}
export function queue(cards,now,minutes){
 const today=new Date(now);today.setHours(0,0,0,0);
 const due=cards.filter(c=>(c.dueAt||0)<=now).sort((a,b)=>(a.dueAt||0)-(b.dueAt||0));
 const seen=cards.filter(c=>c.fsrs6&&!c.fsrs6.seed&&c.fsrs6.events[0]?.at>=+today).length;
 const old=due.filter(c=>c.lastReviewed),fresh=due.filter(c=>!c.lastReviewed);
 const free=minutes?Math.max(0,minutes*2-seen):fresh.length;
 return {due:due.length,waiting:Math.max(0,fresh.length-free),card:old[0]||(free?fresh[0]:null),seen};
}
const answer=q=>Array.isArray(q.correctChoices)?q.correctChoices.join('、'):String(q.answer??'');
export function recordError(state,lesson,index,q,input,correct,at=Date.now()){
 const id=lesson.id+'::'+index,errors=state.reviewErrors??={};
 const old=errors[id];
 if(correct){
  if(old&&old.prompt===q.prompt)old.resolved=at;
  return;
 }
 errors[id]={id,lesson:lesson.id,lang:lesson.lang,title:lesson.title,index,prompt:q.prompt,
  answer:answer(q),explanation:q.explanation||'',input:String(input),at,resolved:0,
  times:[...(old?.times||(old?.at?[old.at]:[])),at],
  count:(old?.prompt===q.prompt?old.count:0)+1};
}
export function errorCardId(row){return 'ld-quiz:'+row.id}
export function errorCard(row,now=Date.now()){
 if(!row.answer||!row.prompt||errorCardId(row).length>220)throw Error('题目或答案不完整，无法制卡');
 return {id:errorCardId(row),front:row.prompt,back:row.answer,hint:row.explanation,lang:row.lang,level:0,
  dueAt:now,lastReviewed:null,origin:{lesson:row.lesson,index:row.index,prompt:row.prompt,answer:row.answer}};
}
export function sameQuestion(row,q){return !!q&&row.prompt===q.prompt&&row.answer===answer(q)}
export function minutes(){
 try{const m=Number(localStorage.getItem('ld.reviewMinutes'));if([0,5,10,20].includes(m)&&localStorage.getItem('ld.reviewMinutes')!==null)return m}catch{}
 return 10;
}
export function setMinutes(n){localStorage.setItem('ld.reviewMinutes',String(n))}
export const grades=['忘记','困难','良好','简单'];
