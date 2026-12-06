import assert from 'node:assert/strict';
import {BUNDLED_LESSONS,LANGUAGE_META} from '../js/lessons.js';
import {MATH_LESSONS} from '../js/math-lessons.js';
import {emptyState,gradeAnswer,nextLesson,rotationLanguage,dueCards,reviewCard,normalizeState} from '../js/engine.js';
import {isChatOriginal,originalCatalog} from '../js/course-policy.js';
assert.equal(BUNDLED_LESSONS.length,0);assert.equal(MATH_LESSONS.length,0);
const state=emptyState();assert.equal(nextLesson(originalCatalog(state),'ro',state.completed),null);assert.equal(LANGUAGE_META.math.label,'数学');
assert.equal(rotationLanguage(state.settings,new Date('2026-11-28T12:00:00')),'en');
const cards=[{id:'a',dueAt:Date.now()-1},{id:'b',dueAt:Date.now()+2000000}];assert.equal(dueCards(cards).length,1);assert.ok(reviewCard(cards[0],true).dueAt>Date.now());assert.equal(normalizeState({}).customLessons.length,0);assert.ok(!gradeAnswer({answer:'zahăr'},'zahar').correct);assert.equal(state.schemaVersion,1);assert.ok(!isChatOriginal({kind:'review'}));console.log('PASS: originals-only catalog, no static lessons, scheduling, review, spelling checks');
