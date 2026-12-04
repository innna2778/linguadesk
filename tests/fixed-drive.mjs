import assert from 'node:assert/strict';
import {CANONICAL_FILE_ID, authorize, findData, pushData} from '../js/drive.js';
assert.equal(CANONICAL_FILE_ID, '1citlNOth7n0P8X1SafmAv7daEjUnEpXJ');
globalThis.location={protocol:'https:',hostname:'example.com'};
globalThis.window={google:{accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:'mock'})})}}}};
const calls=[];
globalThis.fetch=async (url,options={})=>{
 calls.push([url,options.method||'GET']);
 if(url.includes('/files/')&&url.includes('fields=id,name,modifiedTime,size')) return {ok:true,status:200,json:async()=>({id:CANONICAL_FILE_ID,name:'linguadesk-data.json',modifiedTime:'2026-12-04T00:00:00Z',size:'123'})};
 if(url.includes('upload/drive/v3'))return {ok:true,status:200,json:async()=>({id:CANONICAL_FILE_ID})};
 throw Error('Unexpected network request: '+url);
};
await authorize('123-abc.apps.googleusercontent.com');
const target=await findData();assert.equal(target.id,CANONICAL_FILE_ID);
assert.equal(calls.filter(x=>x[0].includes('files?q=')).length,0,'no name-only search');
await assert.rejects(()=>pushData({app:'LinguaDesk'},'wrong-file-id'),/拒绝写入/);
const id=await pushData({app:'LinguaDesk'},CANONICAL_FILE_ID);assert.equal(id,CANONICAL_FILE_ID);
assert.equal(calls.filter(x=>x[1]==='POST').length,0,'no duplicate file creation');
console.log('PASS: fixed Drive file ID, refuses wrong file, never creates third archive');
