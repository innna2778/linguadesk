export function createForegroundSync({
 enabled, authorized, idle, sync, refreshStatus=()=>{},
 doc=document, win=window, net=navigator, now=Date.now,
 interval=15*60*1000, returnGap=60*1000
}){
 let active=false, started=false, lastAttempt=null, lastSuccess=null;
 function markSynced(){lastSuccess=now();}
 async function trigger(reason){
  refreshStatus();
  if(active||!enabled()||doc.visibilityState!=='visible'||!net.onLine||!authorized()||!idle())return;
  const time=now();
  const gap=reason==='timer'?interval:returnGap;
  if(lastAttempt!==null&&time-lastAttempt<returnGap)return;
  if(lastSuccess!==null&&time-lastSuccess<gap)return;
  if(reason==='timer'&&lastAttempt!==null&&time-lastAttempt<interval)return;
  active=true;lastAttempt=time;
  try{if(await sync())markSynced();}finally{active=false;}
 }
 function start(){
  if(started)return;started=true;
  doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible')void trigger('return');});
  win.addEventListener('online',()=>void trigger('return'));
  win.addEventListener('focus',()=>void trigger('return'));
  // Check more often than the sync interval so a skipped tick can be retried after studying.
  win.setInterval(()=>void trigger('timer'),30000);
 }
 return {start,trigger,markSynced};
}
