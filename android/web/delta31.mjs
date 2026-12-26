// Checkpoints are scoped to immutable publications. Never cache the mutable progress archive.
export async function retryRead(run,wait=ms=>new Promise(r=>setTimeout(r,ms))){
 for(let i=0;;i++){
  try{return await run()}
  catch(error){
   if(i>=2||globalThis.navigator?.onLine===false||!/(?:读取失败（(?:408|429|500|502|503|504)）|timeout|timed out|connection reset|unexpected end|unable to resolve host|failed to connect)/i.test(error.message))throw error;
   await wait(450*3**i);
  }
 }
}
let dbPromise;
function database(){
 return dbPromise??=new Promise((ok,bad)=>{
  const r=indexedDB.open('LinguaDesk-publication-checkpoints',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('shards',{keyPath:'id'});
  r.onerror=r.onblocked=()=>bad(Error('cache unavailable'));r.onsuccess=()=>ok(r.result);
 });
}
const cache={
 async get(id){
  const db=await database();
  return new Promise((ok,bad)=>{
   const req=db.transaction('shards').objectStore('shards').get(id);
   req.onsuccess=()=>ok(req.result);req.onerror=bad;
  });
 },
 async put(entry){
  const db=await database();
  return new Promise((ok,bad)=>{
   const tx=db.transaction('shards','readwrite');tx.oncomplete=ok;tx.onabort=bad;
   tx.objectStore('shards').put(entry);
  });
 }
};
export async function readShard(drive,file,digest,hash,storage=cache){
 const {id,name,modifiedTime,md5Checksum,size}=file;
 if(!modifiedTime||!md5Checksum||!size)return drive.readData(id);
 const stamp=JSON.stringify([name,modifiedTime,md5Checksum,size]);
 let saved;
 try{saved=await storage.get(id)}catch{}
 if(saved?.stamp===stamp&&await hash(saved.payload)===digest)return saved.payload;
 const payload=await drive.readData(id);
 if(payload?.type==='courses'&&payload.items?.length===1&&await hash(payload)===digest){
  try{await storage.put({id,stamp,payload})}catch{}
 }
 // The original reader still validates format, identity, digest, origin, ordering and revisions.
 return payload;
}
