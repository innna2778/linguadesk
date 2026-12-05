import assert from 'node:assert/strict';
import {normalizeGrammar,splitLegacy,renderGrammar} from '../js/grammar-panel.js';
import {grammarExamples} from '../js/grammar-examples.js';
import {BUNDLED_LESSONS} from '../js/lessons.js';
import {MATH_LESSONS} from '../js/math-lessons.js';
for(const l of [...BUNDLED_LESSONS,...MATH_LESSONS]){assert.equal(splitLegacy(l.grammar).join(''),l.grammar);assert.equal(normalizeGrammar(l).original,l.grammar);assert.ok(renderGrammar(l).includes('查看原始语法文本'));}
const original=grammarExamples['ro-chat-01'].original;
const lesson={id:'ro-chat-01',lang:'ro',grammar:original};
const html=renderGrammar(lesson);assert.equal(normalizeGrammar(lesson).blocks.length,3);assert.equal(normalizeGrammar(lesson).blocks[0].rows.length,6);assert.equal(normalizeGrammar(lesson).blocks[2].tokens.length,5);assert.ok(html.includes('<table'));assert.ok(html.includes('ld-grammar-tokens'));assert.equal(normalizeGrammar({...lesson,grammar:original+'修订。'}).structured,false);
assert.ok(renderGrammar({lang:'he',grammar:'原文',grammarBlocks:[{title:'例句',examples:[{text:'שלום',zh:'你好'}],collapsed:true}]}).includes('dir="rtl" lang="he"'));
assert.ok(renderGrammar({grammar:'<script>alert(1)</script>',grammarBlocks:[{title:'<img onerror=1>'}]}).includes('&lt;img'));assert.ok(!renderGrammar({grammar:'<script>'}).includes('<script>'));
assert.ok(renderGrammar({grammar:'文字。'},'<div>旧版特殊卡</div>').includes('旧版特殊卡'));
console.log('PASS: grammar fallback, 45 bundled originals, Romanian table, RTL, safe escaping, rich card retention');
