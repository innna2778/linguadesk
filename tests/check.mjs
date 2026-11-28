import assert from 'node:assert/strict';
import {BUNDLED_LESSONS,LANGUAGE_META} from '../js/lessons.js';
import {MATH_LESSONS} from '../js/math-lessons.js';
import {emptyState,gradeAnswer,nextLesson,rotationLanguage,dueCards,reviewCard,normalizeState} from '../js/engine.js';
assert.equal(BUNDLED_LESSONS.length,32);
assert.equal(MATH_LESSONS.length,13);
for(const l of BUNDLED_LESSONS){assert.ok(l.id);assert.ok(['ro','en','ja','de','fr'].includes(l.lang));assert.ok(l.vocab.length>=3&&l.vocab.length<=5,l.id);assert.ok(l.dialogue.length>0);assert.ok(l.quiz.choices.includes(l.quiz.answer),l.id);assert.ok(gradeAnswer(l.quiz,l.quiz.answer).correct,l.id)}
for(const l of MATH_LESSONS){assert.ok(l.id.startsWith('math-'));assert.equal(l.lang,'math');assert.ok(l.vocab.length>=3&&l.vocab.length<=5,l.id);assert.ok(l.derivation.length>=3,l.id);assert.ok(l.quiz.choices.includes(l.quiz.answer),l.id);assert.ok(gradeAnswer(l.quiz,l.quiz.answer).correct,l.id)}
assert.equal(MATH_LESSONS[0].title,'幂和对数：互为逆运算');
assert.equal(LANGUAGE_META.math.label,'数学');
const state=emptyState();assert.equal(nextLesson(MATH_LESSONS,'math',state.completed)?.id,'math-01');assert.ok(nextLesson(BUNDLED_LESSONS,'ro',state.completed)?.id==='ro-12');assert.ok(nextLesson(BUNDLED_LESSONS,'en',state.completed)?.id==='en-02');assert.ok(nextLesson(BUNDLED_LESSONS,'ja',state.completed)?.id==='ja-03');
assert.equal(rotationLanguage(state.settings,new Date('2026-11-28T12:00:00')),'en');
const cards=[{id:'a',dueAt:Date.now()-1},{id:'b',dueAt:Date.now()+2000000}];assert.equal(dueCards(cards).length,1);assert.ok(reviewCard(cards[0],true).dueAt>Date.now());
assert.equal(normalizeState({}).customLessons.length,0);
assert.ok(!gradeAnswer({answer:'zahăr'},'zahar').correct);
assert.ok(!gradeAnswer(MATH_LESSONS[9].quiz,'ρ=1/2').correct);
assert.equal(state.schemaVersion,1); // preserves v1 storage compatibility
console.log(`PASS: ${BUNDLED_LESSONS.length} language + ${MATH_LESSONS.length} math lessons, answer keys, scheduling, review, spelling checks`);
