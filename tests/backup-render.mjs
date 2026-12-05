import assert from 'node:assert/strict';
import fs from 'node:fs';
const fixture=process.argv[2]; if(!fixture){console.log('SKIP: provide local backup path');process.exit(0)}
const state=JSON.parse(fs.readFileSync(fixture,'utf8')).state;
const handlers={},elements={};function node(id){return elements[id]??(elements[id]={innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){}})}
globalThis.document={getElementById:node,querySelectorAll:()=>[],querySelector:()=>node('placeholder'),addEventListener:(event,fn)=>handlers[event]=fn};globalThis.window={scrollTo(){},addEventListener(){}};globalThis.location={protocol:'file:'};const stored=JSON.stringify(state);let writes=0;
globalThis.localStorage={getItem:k=>k==='linguadesk_state_v1'?stored:null,setItem(){writes++}};
await import('../release-164/js/app.js');
const trigger=async data=>handlers.click({target:{closest:()=>({dataset:data})}});
for(const l of state.customLessons){await trigger({open:l.id});assert.match(node('content').innerHTML,/ld-grammar-card/,l.id)}
await trigger({open:'ro-chat-01'});const html=node('content').innerHTML;
assert.equal((html.match(/class="ld-grammar-card"/g)||[]).length,3);assert.equal((html.match(/<tr>/g)||[]).length,7);assert.equal((html.match(/<dt>/g)||[]).length,5);assert.match(html,/新版 · v1.6.4/);assert.equal(writes,0);console.log(`PASS: ${state.customLessons.length} actual archived lessons rendered through release app, RO01 3 cards/6 rows/5 terms, no state writes`);
