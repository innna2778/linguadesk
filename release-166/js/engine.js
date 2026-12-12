import {LANGUAGE_META} from './lessons.js?v=aero8';
export const APP_SCHEMA = 1;
export const DEFAULT_SETTINGS = { rotation: ['en','ja','de','fr'], primary:'ro', dailyDate:'2026-11-28', prefer24:true };
export const STORAGE_KEY='linguadesk_state_v1';
export const DRIVE_CONFIG_KEY='linguadesk_drive_config_v1';
export const SYNC_KEY='linguadesk_sync_v1';

export function emptyState(){return {schemaVersion:APP_SCHEMA,updatedAt:0,completed:{},answers:{},flashcards:[],customLessons:[],settings:{...DEFAULT_SETTINGS}}}
export function normalizeState(value){const s=emptyState();if(!value||typeof value!=='object') return s;return { ...s, ...value, settings:{...s.settings,...(value.settings||{})}, completed:value.completed||{}, answers:value.answers||{}, flashcards:Array.isArray(value.flashcards)?value.flashcards:[], customLessons:Array.isArray(value.customLessons)?value.customLessons:[]};}
export function loadState(){try{return normalizeState(JSON.parse(localStorage.getItem(STORAGE_KEY)))}catch(e){return emptyState()}}
export function saveState(s){s.updatedAt=Date.now();localStorage.setItem(STORAGE_KEY,JSON.stringify(s));return s}
export function dateLocal(now=new Date()){return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`}
export function daysSince(iso,now=new Date()){const start=new Date(iso+'T00:00:00'),today=new Date(now.getFullYear(),now.getMonth(),now.getDate());return Math.max(0,Math.floor((today-start)/86400000))}
export function rotationLanguage(settings,now=new Date()){const seq=settings.rotation?.length?settings.rotation:DEFAULT_SETTINGS.rotation;return seq[daysSince(settings.dailyDate||DEFAULT_SETTINGS.dailyDate,now)%seq.length]}
export function nextLesson(lessons,lang,completed={}){const by=lessons.filter(l=>l.lang===lang&&l.kind!=='review'&&l.track!=='extension').sort((a,b)=>a.number-b.number);return by.find(l=>!completed[l.id])||null}
export function normalizeAnswer(s){return String(s||'').trim().toLowerCase().normalize('NFC').replace(/[.!?？。！]+$/g,'').replace(/\s+/g,' ')}
export function gradeAnswer(quiz,answer){const expected=normalizeAnswer(quiz.answer),actual=normalizeAnswer(answer);if(!actual)return {correct:false,explanation:'请先作答。'};if(actual===expected||(quiz.aliases||[]).some(a=>normalizeAnswer(a)===actual))return {correct:true,explanation:quiz.explanation||'回答正确。'};const strip=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ș/g,'s').replace(/ț/g,'t');if(strip(actual)===strip(expected)) return {correct:false,almost:true,explanation:`答案接近，但请保留目标语言的变音符号。标准形式：${quiz.answer}`};return {correct:false,explanation:`建议答案：${quiz.answer}。${quiz.explanation||''}`}}
export function makeCard(lang,term,meaning,detail){return {id:`${lang}:${term.normalize('NFC')}`,lang,front:term,back:meaning,hint:detail||'',level:0,dueAt:Date.now(),lastReviewed:null}}
export function dueCards(cards,now=Date.now()){return cards.filter(c=>(c.dueAt||0)<=now).sort((a,b)=>(a.dueAt||0)-(b.dueAt||0))}
export function reviewCard(card,known){const intervals=[1,3,7,14,30,60,120]; const level=known?Math.min((card.level||0)+1,intervals.length):0;return {...card,level,lastReviewed:Date.now(),dueAt:Date.now()+(known?intervals[level-1]*86400000:600000)}}
export function validateLesson(l){return l&&typeof l.id==='string'&&l.id.trim().length>0&&typeof l.lang==='string'&&Object.hasOwn(LANGUAGE_META,l.lang)&&typeof l.title==='string'&&Array.isArray(l.vocab)&&l.vocab.length>=1&&Array.isArray(l.dialogue)&&l.quiz&&typeof l.quiz.prompt==='string'&&typeof l.quiz.answer==='string';}
export function htmlSafe(v){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')}
