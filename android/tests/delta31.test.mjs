import {readShard,retryRead} from '../web/delta31.mjs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const shards=new Map(),cache={get:k=>shards.get(k),put:x=>shards.set(x.id,structuredClone(x))};
const files=Array.from({length:60},(_,i)=>({id:String(i),modifiedTime:'v1',name:'test'+i,md5Checksum:'m'+i,size:80}));
let calls=0,offline=false;
const body=id=>({type:'courses',items:[{id}]});
const drive={readData:async id=>{calls++;if(offline&&id==='31')throw Error('offline');return body(id)}};
async function sync(){
 for(const f of files)assert.deepEqual(await readShard(drive,f,hash(body(f.id)),hash,cache),body(f.id));
}
offline=true;await assert.rejects(sync);assert.equal(shards.size,31);
offline=false;calls=0;await sync();assert.equal(calls,29);
calls=0;await sync();assert.equal(calls,0);
files[3].modifiedTime='v2';await sync();assert.equal(calls,1);
shards.get('5').payload.items[0].id='corrupt';await sync();assert.equal(calls,2);
let n=0;const noop=async()=>{};
await retryRead(()=>{if(++n<3)throw Error('读取失败（503）')},noop);assert.equal(n,3);
n=0;await assert.rejects(retryRead(()=>{n++;throw Error('读取失败（403）')},noop));assert.equal(n,1);
const ctx=vm.createContext({nativeRpc:async()=>{if(++n===1)throw Error('云端档案同步期间被修改');return true}});
vm.runInContext(fs.readFileSync(new URL('../web/extras-inline.js',import.meta.url),'utf8'),ctx);
n=0;assert(await ctx.submitProgress({}));assert.equal(n,2);
ctx.nativeRpc=async()=>{n++;throw Error('上传后完整回读不一致')};n=0;
await assert.rejects(ctx.submitProgress({}));assert.equal(n,1);
console.log('PASS 60 shards / 31 checkpointed / 29 resumed / 0 unchanged / 1 changed; safe retry and pre-write conflict');
