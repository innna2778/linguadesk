import assert from 'node:assert/strict';
import {termSpeech,vocabSpeechButton} from '../release-166/js/term-speech-243.js';
import {resolveVoice} from '../release-166/js/voice-settings-233.js';
import {chemistryBody} from '../release-166/js/chemistry-235.js';

for(const [lang,term] of [['chem','Hemiacetal'],['math','Euclidean norm'],['ai','Multi-head attention'],['physics','Electromagnetic induction']]){
 assert.deepEqual(termSpeech(lang,term),{lang:'en',text:term,technical:true});
 assert.match(vocabSpeechButton(lang,term),/data-lang="en"/);
}
assert.equal(termSpeech('math','π(x)').text,'prime counting function');
assert.equal(termSpeech('math','O(g)').text,'big O of g');
assert.equal(termSpeech('chem','半缩醛（Hemiacetal）').text,'Hemiacetal');
assert.equal(termSpeech('chem','β-D-glucose').text,'beta -D-glucose');
assert.equal(termSpeech('math',String.raw`\(\frac{1}{x}\)`),null);
assert.equal(termSpeech('chem','羟基'),null);
assert.equal(termSpeech('fr','présent').lang,'fr');
assert.equal(termSpeech('ja','おはよう').text,'おはよう');
assert.equal(resolveVoice('en',{engine:'auto'},[]).engine,'bundled');
assert.equal(resolveVoice('en',{engine:'system'},[]).engine,'unavailable');
assert.equal(resolveVoice('en',{engine:'auto'},[{lang:'en-GB',name:'English'}]).engine,'system');
assert.match(vocabSpeechButton('en','" onclick="test'),/data-speak="%22%20onclick%3D%22test"/);
for(const lang of ['chem','math','ai']){
 const lesson={lang,id:'test',vocab:[{term:'Hemiacetal',meaning:'测试'}],grammarBlocks:[{section:'concept',title:'测试',paragraphs:['测试']}],quiz:{}};
 const html=chemistryBody(lesson,{badge:()=>'',courseLabel:()=>'',renderQuizzes:()=>'',renderArchivedSource:()=>'',isSaved:()=>true});
 assert.match(html,/data-speak="Hemiacetal" data-lang="en"/);assert.match(html,/data-addcard="test:0"/);assert.match(html,/iconbtn saved/);
}
assert.match(vocabSpeechButton('chem','Hemiacetal',{review:true}),/btn secondary/);
console.log('PASS: science, legacy symbols, future subject, language preservation, safe attributes, English system/fallback and science card rendering');
