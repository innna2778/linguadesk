import assert from 'node:assert/strict';
import fs from 'node:fs';
const fixture=process.argv[2]; if(!fixture){console.log('SKIP: provide local backup path');process.exit(0)}
const state=JSON.parse(fs.readFileSync(fixture,'utf8')).state;
const handlers={},elements={};function node(id){return elements[id]??(elements[id]={innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){}})}
globalThis.document={getElementById:node,querySelectorAll:()=>[],querySelector:()=>node('placeholder'),addEventListener:(event,fn)=>handlers[event]=fn};globalThis.window={scrollTo(){},addEventListener(){}};globalThis.location={protocol:'file:'};const stored=JSON.stringify(state);let writes=0;
globalThis.localStorage={getItem:k=>k==='linguadesk_state_v1'?stored:null,setItem(){writes++}};
await import('../release-165/js/app.js');
const trigger=async data=>handlers.click({target:{closest:()=>({dataset:data})}});
for(const l of state.customLessons){await trigger({open:l.id});assert.match(node('content').innerHTML,/ld-grammar-card/,l.id)}
await trigger({open:'ro-chat-01'});const html=node('content').innerHTML;
assert.equal((html.match(/class="ld-grammar-card"/g)||[]).length,3);assert.equal((html.match(/<tr>/g)||[]).length,7);assert.equal((html.match(/<dt>/g)||[]).length,5);assert.match(html,/新版 · v1.6.5/);assert.equal(writes,0);console.log(`PASS: ${state.customLessons.length} actual archived lessons rendered through release app, RO01 3 cards/6 rows/5 terms, no state writes`);

await trigger({page:'library'});assert.match(node('content').innerHTML,/全部 \(33\)/);assert.doesNotMatch(node('content').innerHTML,/data-open="(?:ja-06|ro-14|math-01)"/);
await trigger({open:'de-chat-05'});let de=node('content').innerHTML;assert.equal((de.match(/<article class="rich-mouth panel">/g)||[]).length,2);assert.equal((de.match(/class="panel rich-listen"/g)||[]).length,2);assert.equal((de.match(/<article class="vocab">/g)||[]).length,5);assert.match(de,/mögen 与 hören：ich \/ du 变位/);assert.match(de,/Ich übe gern Deutsch/);
await trigger({open:'fr-chat-05'});assert.equal((node('content').innerHTML.match(/<article class="rich-mouth panel">/g)||[]).length,2);assert.equal(writes,0);console.log('PASS: actual release app library 33, German 5 vocab / 2 mouth / 2 listening / combined table, French 2 mouth, no storage writes');
