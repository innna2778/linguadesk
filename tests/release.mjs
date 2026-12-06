import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizeGrammar,renderGrammar} from '../release-165/js/grammar-panel.js';
import {grammarExamples} from '../release-165/js/grammar-examples.js';
const original=grammarExamples['ro-chat-01'].original;
for (const id of ['ro-chat-01','ro-01','imported-ro-01']){
 const lesson={id,lang:'ro',grammar:original.replace('to be','to  be').normalize('NFD')};
 assert.equal(normalizeGrammar(lesson).blocks.length,3);assert.equal(normalizeGrammar(lesson).original,lesson.grammar);assert.ok(renderGrammar(lesson).includes('<table'));
}
for(const folder of ['js','css'])for(const file of fs.readdirSync(folder))assert.equal(fs.readFileSync(`${folder}/${file}`,'utf8'),fs.readFileSync(`release-165/${folder}/${file}`,'utf8'));
assert.match(fs.readFileSync('index.html','utf8'),/release-165\/js\/app.js/);
assert.match(fs.readFileSync('sw.js','utf8'),/cache:'reload'/);
console.log('PASS: release-isolated assets, equivalent legacy text, actual conjugation table, cache reload');
