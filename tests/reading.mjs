import assert from 'node:assert/strict';
import {grammarCatalog} from '../js/grammar-catalog.js';
import {grammarExamples} from '../js/grammar-examples.js';
import {normalizeGrammar,renderGrammar} from '../js/grammar-panel.js';
import {readingParts,renderReading,renderArchive} from '../js/reading-layout.js';
import {BUNDLED_LESSONS} from '../js/lessons.js';
import {MATH_LESSONS} from '../js/math-lessons.js';
const entries={...grammarCatalog,...grammarExamples};
assert.equal(Object.keys(entries).length,78);
for(const [id,entry] of Object.entries(entries)){
 const lesson={id,lang:id.startsWith('math')?'math':id.split('-')[0],grammar:entry.original};
 assert.equal(normalizeGrammar(lesson).structured,true,id);
 assert.equal(normalizeGrammar(lesson).original,entry.original,id);
 const html=renderGrammar(lesson,'',{math:lesson.lang==='math'});
 assert.ok(html.includes('ld-grammar-card'),id);assert.ok(html.includes('查看原始'),id);
 assert.equal(readingParts(entry.original).join(''),entry.original,id);
 if(entry.blocks.every(b=>b.sourceSpan))assert.equal(entry.blocks.map(b=>b.sourceSpan).join(''),entry.original,id);
 assert.ok(entry.blocks.every(b=>b.title&&!/^知识点 \d/.test(b.title)),id);
}
for(const l of [...BUNDLED_LESSONS,...MATH_LESSONS])assert.equal(normalizeGrammar(l).structured,true,l.id);
assert.ok(renderGrammar({id:'math-01',lang:'math',grammar:entries['math-01'].original},'',{math:true}).includes('ld-grammar-formula'));
assert.ok(renderArchive('标题\n\n1. 词汇\n第一行。第二行。\n2. 练习\n答案').includes('ld-archive-card'));
assert.ok(!renderReading('<img src=x onerror=alert(1)>').includes('<img'));
const sample='中文句子；例 /a.b/。另一个例子（不拆；这里）。';assert.equal(readingParts(sample).join(''),sample);
assert.equal(normalizeGrammar({id:'ro-chat-07',grammar:'更新后的课文。'}).structured,false);
console.log('PASS: 78 lesson-specific layouts, source preservation, formulas, archive sections, safe text and revised-lesson fallback');
