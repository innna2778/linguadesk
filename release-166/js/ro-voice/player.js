let context,worker,source,request=0,pending=null;
const loadedVoices=new Set();

export function cancelBundled(){
  request++;
  if(source){try{source.stop()}catch{}source=null}
  if(pending){clearTimeout(pending.timer);pending=null;}
}

function resetWorker(){
  worker?.terminate();
  worker=null;
  loadedVoices.clear();
}

export function playBundled(text,voice,{onError=()=>{},onLoading=()=>{},onEnd=()=>{},rate=1}={}){
  cancelBundled();
  const language={ro:"罗语",de:"德语",en:"英语"}[voice];
  if(!language)return;
  const ready=loadedVoices.has(voice);
  const id=request;
  const fail=message=>{if(id===request)onError(message);};
  if(typeof text!=='string'||!text.trim()||text.length>4000){fail('这段文字无法朗读。');return;}
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio||!window.Worker){fail(`此浏览器无法播放内置${language}，请试试 Chrome。`);return;}
    if(!context||context.state==='closed')context=new Audio();
    // Unlock audio in the original tap, before loading voice data in the worker.
    const resumed=context.state==='running'?Promise.resolve():context.resume();
    resumed.catch(()=>{});
    if(!worker){
      worker=new Worker(new URL('./worker.js?v=ld21',import.meta.url),{type:'module'});
      worker.onerror=()=>{
        const job=pending; resetWorker();
        if(job){clearTimeout(job.timer);pending=null;job.fail(`内置${job.language}音色未能加载，请联网后再试。`);}
      };
      worker.onmessage=async({data})=>{
        const job=pending;
        if(!job||data.id!==job.id)return;
        clearTimeout(job.timer);pending=null;
        if(data.error){job.fail(data.error);return;}
        try{
          await job.resumed;
          if(request!==job.id)return;
          const {samples,sampleRate}=data;
          loadedVoices.add(job.voice);
          const buffer=context.createBuffer(1,samples.length,sampleRate);
          const channel=buffer.getChannelData(0);
          for(let i=0;i<samples.length;i++)channel[i]=samples[i]/32768;
          const next=context.createBufferSource();
          next.buffer=buffer;next.connect(context.destination);
          next.onended=()=>{next.disconnect();if(source===next){source=null;if(request===job.id)job.onEnd();}};
          source=next; next.start();
        }catch{job.fail('浏览器暂停了音频。请再点一次 ▶。');}
      };
    }
    if(!ready)onLoading(`正在载入内置${language}音色…`);
    pending={id,voice,language,fail,resumed,onEnd,timer:setTimeout(()=>{
      if(request!==id)return;
      pending=null; resetWorker();
      fail(`载入${language}音色超时，请检查网络后再试。`);
    },12000)};
    worker.postMessage({id,text,voice,rate});
  }catch{fail(`内置${language}音色暂不可用，本次不会用其他语言替读。`);}
}
