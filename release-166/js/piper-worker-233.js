/* Experimental Piper runtime: pinned package; model inference in a dedicated worker. */
self.onmessage=async({data})=>{
 const {id,text}=data||{};if(typeof text!=='string'||!text.trim()||text.length>4000)return;
 const status=s=>self.postMessage({id,status:s});
 try{
  status('正在加载 Piper 浏览器运行库…');
  const tts=await import('https://esm.sh/@mintplex-labs/piper-tts-web@1.0.3?deps=onnxruntime-web@1.18.0');
  if(typeof tts.predict!=='function')throw Error('Piper 接口不可用');
  const blob=await tts.predict({text,voiceId:'ro_RO-mihai-medium'},p=>{if(p&&p.total>0)status('正在下载 Piper 模型：'+Math.min(100,Math.round(p.loaded/p.total*100))+'%')});
  if(!(blob instanceof Blob)||!blob.size)throw Error('未生成语音');
  const wav=await blob.arrayBuffer();self.postMessage({id,wav},[wav]);
 }catch(e){self.postMessage({id,error:'Piper 实验音色暂不可用：'+String(e?.message||e)})}
};