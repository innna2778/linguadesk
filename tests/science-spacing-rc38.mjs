import assert from 'node:assert/strict';
import {scienceParagraphs} from '../release-166/js/chemistry-235.js';
const input=Object.freeze(['淀粉和纤维素都由：','葡萄糖','组成。','淀粉','主要：']);
assert.deepEqual(scienceParagraphs(input),['淀粉和纤维素都由：葡萄糖组成。','淀粉主要：']);
for(const special of ['- 例子','1. 说明','中文|表格','中文 $x$','分行\n排版','中文。']){
 const lines=[special,'正文'];
 assert.deepEqual(scienceParagraphs(lines),lines);
}
