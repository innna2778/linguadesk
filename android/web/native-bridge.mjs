// Only the bundled Android page uses this bridge. No Web OAuth tokens cross it.
const bridge=globalThis.LinguaNative;
const pending=new Map();
let serial=0;
if(bridge)bridge.onmessage=event=>{
 try{const response=JSON.parse(event.data),item=pending.get(response.id);if(!item)return;
 if(response.event==='progress'){try{item.onProgress?.(response.value)}catch{};return}
 pending.delete(response.id);clearTimeout(item.timeout);
 response.ok?item.resolve(response.value):item.reject(Error(response.error||'原生操作失败'));
 }catch(err){console.warn('Android bridge response invalid');}
};
export function nativeRpc(method,args={},onProgress=null){
 if(!bridge)return Promise.reject(Error('请更新 Android System WebView，原生连接暂不可用'));
 return new Promise((resolve,reject)=>{
  const id='ld-'+Date.now()+'-'+(++serial);
  const timeout=setTimeout(()=>{pending.delete(id);reject(Error('原生操作超时，请重试。'))},180000);
  pending.set(id,{resolve,reject,timeout,onProgress});
  try{bridge.postMessage(JSON.stringify({id,method,args}));}catch(err){clearTimeout(timeout);pending.delete(id);reject(err);}
 });
}

