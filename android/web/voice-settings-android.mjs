/* Shared language-specific playback policy. Preferences are device-local. */
import {playBundled,cancelBundled} from './ro-voice/player.js?v=ld21';
import {nativeRpc} from './native-bridge.mjs';
const nativeAvailable=!!globalThis.LinguaNative;
const MIHAI='ro_RO-mihai-medium';
let modelSnapshot=null;
export async function refreshPiperModel(){
 if(!nativeAvailable)return null;
 try{modelSnapshot=await nativeRpc('piperStatus');return modelSnapshot}catch{return null}
}
export function prewarmPiper(lang){
 // Never download implicitly and never pre-synthesize or store audio.
 if(nativeAvailable&&langBase(lang)==='ro'&&getVoiceSettings('ro').engine==='piper')
  void nativeRpc('piperWarm',{id:MIHAI}).catch(()=>{});
}

let nativeSnapshot=null, nativeRefresh=null;
export function refreshNativeVoices(){
 if(!nativeAvailable)return Promise.resolve(null);
 if(!nativeRefresh)nativeRefresh=nativeRpc('ttsVoices').then(x=>{nativeSnapshot=x;return x}).catch(()=>{nativeSnapshot=null;return null}).finally(()=>{nativeRefresh=null});
 return nativeRefresh;
}
export const locales={en:'en-GB',ja:'ja-JP',de:'de-DE',fr:'fr-FR',ro:'ro-RO',ko:'ko-KR',he:'he-IL'};
const names={en:'英语',ja:'日语',de:'德语',fr:'法语',ro:'罗马尼亚语',ko:'韩语',he:'希伯来语'};
const examples={en:'Good morning. It is a lovely day to learn something new.',ja:'おはようございます。今日は新しいことを学びましょう。',de:'Guten Morgen! Heute lernen wir etwas Neues.',fr:'Bonjour ! Aujourd’hui, nous allons apprendre quelque chose de nouveau.',ro:'Bună dimineața! Îmi place să învăț limba română. Ce mai faci?',ko:'안녕하세요. 오늘도 새로운 것을 배워 봅시다.',he:'בוקר טוב! היום נלמד משהו חדש.'};
const KEY='linguadesk-voice-settings-v1',clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const langBase=x=>String(x||'').toLowerCase().split(/[-_]/)[0].replace(/^iw$/,'he');
const hasFallback=l=>l==='ro'||l==='de';
let stored={};try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))stored=v}catch{}
export function getVoiceSettings(lang){
 const l=langBase(lang),p=stored[l]||{};const allowed=['auto','system',...(hasFallback(l)?['bundled']:[]),...(l==='ro'?['piper']:[])];
 return {engine:allowed.includes(p.engine)?p.engine:'auto',voice:typeof p.voice==='string'?p.voice:'',rate:Number.isFinite(p.rate)?clamp(p.rate,.5,1.25):l==='ja'?.92:l==='ro'?1:.85,pitch:Number.isFinite(p.pitch)?clamp(p.pitch,.7,1.3):1}
}
export function saveVoiceSettings(lang,patch){const l=langBase(lang);if(!Object.hasOwn(locales,l))return;stored[l]={...getVoiceSettings(l),...patch};stored[l]=getVoiceSettings(l);try{localStorage.setItem(KEY,JSON.stringify(stored))}catch{};window.dispatchEvent(new CustomEvent('ld-voice-settings',{detail:{lang:l}}))}
export function matchingVoices(lang){const l=langBase(lang);if(nativeAvailable)return (nativeSnapshot?.voices||[]).filter(v=>langBase(v.lang)===l).map(v=>({voiceURI:'native:'+v.id,nativeId:v.id,name:v.name+(v.network?'（需联网）':''),lang:v.lang}));return (globalThis.speechSynthesis?.getVoices?.()||[]).filter(v=>langBase(v.lang)===l).sort((a,b)=>Number(b.lang.toLowerCase()===locales[l]?.toLowerCase())-Number(a.lang.toLowerCase()===locales[l]?.toLowerCase())||Number(b.default)-Number(a.default))}
const voiceId=v=>v.voiceURI||v.name+'|'+v.lang;
export function voiceOptions(lang){const l=langBase(lang);return matchingVoices(l).map(v=>({id:voiceId(v),name:v.name+' · '+v.lang}))}
export function resolveVoice(lang,p=getVoiceSettings(lang),voices=matchingVoices(lang)){
 const l=langBase(lang),v=voices.find(x=>voiceId(x)===p.voice)||voices[0];
 if(p.engine==='piper'&&l==='ro')return {engine:nativeAvailable?'piper-native':'piper'};
 if(p.engine==='bundled'&&hasFallback(l))return {engine:'bundled'};
 if(nativeAvailable)return {engine:'native',voice:v};
 if(v)return {engine:'system',voice:v};
 if(p.engine==='system')return {engine:'unavailable'};
 if(l==='ro')return {engine:'piper'};
 return {engine:hasFallback(l)?'bundled':'unavailable'}
}
let token=0,release=null,timeout=0;
function clearTimer(){clearTimeout(timeout);timeout=0}
export function stopVoice(){token++;clearTimer();if(nativeAvailable)void nativeRpc('ttsStop').catch(()=>{});try{globalThis.speechSynthesis?.cancel()}catch{}cancelBundled();release?.();release=null;window.LinguaImmersion?.endSpeech()}
export function speakVoice(text,lang,{rate,pitch,onEnd=()=>{},onError=()=>{},onStatus=()=>{}}={}){
 stopVoice();const id=token,l=langBase(lang),p=getVoiceSettings(l);
 if(!Object.hasOwn(locales,l)||typeof text!=='string'||!text.trim()||text.length>4000){onError('没有可朗读的文字或语言');return}
 const speed=Number.isFinite(rate)?clamp(rate,.5,1.25):p.rate,hi=Number.isFinite(pitch)?clamp(pitch,.7,1.3):p.pitch;
 const chosen=resolveVoice(l,p);release=window.LinguaImmersion?.beginSpeech()||(()=>{});
 const active=()=>id===token;
 const finish=(error)=>{if(!active())return;clearTimer();release?.();release=null;if(error)onError(String(error));else onEnd()};
 const fallback=(message)=>{if(!active())return;if(p.engine==='auto'&&hasFallback(l)){onStatus(message+'；正在使用 eSpeak 应急音色（机械音）');playBundled(text,l,{rate:speed,onLoading:onStatus,onEnd:()=>finish(),onError:finish})}else finish(message)};
 if(chosen.engine==='piper-native'){
  onStatus('Mihai · 原生实时合成');
  void nativeRpc('piperSpeak',{id:MIHAI,text:text.normalize('NFC'),rate:speed}).then(()=>finish()).catch(e=>{if(active())finish(e.message||'Mihai 原生合成失败')});
  return;
 }
 if(chosen.engine==='piper'){finish('请使用 Android 原生版本的 Mihai 模型');return}
 if(chosen.engine==='bundled'){onStatus('正在朗读 · eSpeak 应急音色');playBundled(text,l,{rate:speed,onLoading:onStatus,onEnd:()=>finish(),onError:finish});return}
 if(chosen.engine==='native'){
  onStatus('正在朗读 · Android 系统语音');
  void nativeRpc('ttsSpeak',{text:text.normalize('NFC'),locale:locales[l],voice:chosen.voice?.nativeId||'',rate:speed,pitch:hi}).then(()=>finish()).catch(e=>{if(active())fallback(e.message||'Android 系统语音失败')});
  return;
 }
 if(chosen.engine==='unavailable'){finish('浏览器未提供 '+locales[l]+' 音色。请检查系统语音包或选择其他引擎。');return}
 try{const v=chosen.voice,u=new SpeechSynthesisUtterance(text.normalize('NFC'));u.voice=v;u.lang=v.lang;u.rate=speed;u.pitch=hi;u.onend=()=>finish();u.onerror=e=>{if(!active())return;if(e.error==='canceled'||e.error==='interrupted')finish('朗读已停止');else fallback('系统语音播放失败：'+e.error)};onStatus('正在朗读 · '+v.name);globalThis.speechSynthesis.speak(u)}catch(e){fallback('系统语音无法启动')}
}
export function bindVoiceSettings(cancel=stopVoice){
 const $=id=>document.getElementById(id),modal=$('voice-dialog'),launcher=$('voice-launcher');if(!modal||!launcher)return;
 const lang=$('voice-lang'),eng=$('voice-engine'),voice=$('voice-voice'),rate=$('voice-rate'),pitch=$('voice-pitch'),status=$('voice-status'),sample=$('voice-sample');
 const add=(el,v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;el.append(o)};
 for(const [k,v] of Object.entries(names))add(lang,k,v);lang.value='ro';
 const write=(text)=>{status.textContent=text};
 function render(){const l=lang.value,p=getVoiceSettings(l);eng.replaceChildren();add(eng,'auto',nativeAvailable?'自动 · Android 系统优先':'自动 · 系统优先');add(eng,'system',nativeAvailable?'仅 Android 系统语音':'仅系统语音');if(l==='ro'&&nativeAvailable)add(eng,'piper','Piper Mihai · 原生离线');if(hasFallback(l))add(eng,'bundled','eSpeak · 应急机械音');eng.value=p.engine;voice.replaceChildren();add(voice,'','自动匹配');const options=voiceOptions(l);for(const v of options)add(voice,v.id,v.name);voice.value=options.some(v=>v.id===p.voice)?p.voice:'';voice.disabled=!options.length||['piper','bundled'].includes(p.engine);rate.value=p.rate;pitch.value=p.pitch;$('voice-rate-value').textContent=p.rate.toFixed(2)+'×';$('voice-pitch-value').textContent=p.pitch.toFixed(2);pitch.disabled=['piper','bundled'].includes(p.engine)||!['system','native'].includes(resolveVoice(l,p).engine);sample.textContent=examples[l];const resolved=resolveVoice(l,p);write('检测到 '+options.length+' 个同语言系统音色 · 当前：'+(resolved.engine==='native'?(!nativeSnapshot?'等待系统语音检测':!nativeSnapshot.ready?'系统语音引擎未就绪':resolved.voice?.name||(nativeSnapshot.availability?.[locales[l]]?.available?'Android 自动匹配':'请安装对应语言语音包')):resolved.engine==='system'?resolved.voice.name:resolved.engine==='piper-native'?'Piper Mihai · 实时离线合成':resolved.engine==='bundled'?'eSpeak 应急音色':'暂无可用音色'))}
 const modelPanel=$('voice-model-panel'),modelState=$('voice-model-status'),modelInstall=$('voice-model-install'),modelRemove=$('voice-model-remove');
 function paintModel(){
  if(!modelPanel)return;
  const show=nativeAvailable&&lang.value==='ro';modelPanel.hidden=!show;if(!show)return;
  const s=modelSnapshot;
  const label=!s?'正在检查模型…':s.error?'模型状态：'+s.error:s.busy?(s.stage==='downloading'?'下载模型 '+s.progress+'%':s.stage==='verifying'?'校验并安装模型…':'正在处理…'):s.ready?(s.stage==='speaking'?'正在实时合成':'已就绪 · 原生实时合成'):s.stage==='warming'?'正在初始化原生模型…':s.installed?'已安装 · 点击即可实时合成':'未安装 · 单独下载约 67 MB';
  modelState.textContent=label;
  modelInstall.hidden=!!s?.installed;modelInstall.disabled=!s||!!s.busy;
  modelRemove.hidden=!s?.installed;modelRemove.disabled=!s||!!s.busy;
 }
 let modelTimer=0,modelRefreshing=false;
 async function pollModel(){
  if(!modal.open||modelRefreshing)return;
  modelRefreshing=true;
  try{await refreshPiperModel();paintModel()}finally{modelRefreshing=false}
 }
 function update(patch){cancel();saveVoiceSettings(lang.value,patch);render();paintModel();prewarmPiper(lang.value)}
 if(modelInstall)modelInstall.addEventListener('click',async()=>{
  modelInstall.disabled=true;
  try{await nativeRpc('piperInstall',{id:MIHAI});await pollModel()}catch(e){modelState.textContent=e.message;modelInstall.disabled=false}
 });
 if(modelRemove)modelRemove.addEventListener('click',async()=>{
  if(!window.confirm('删除 Mihai 离线模型？可以稍后重新下载。'))return;
  cancel();modelRemove.disabled=true;
  try{await nativeRpc('piperRemove',{id:MIHAI});await pollModel()}catch(e){modelState.textContent=e.message;modelRemove.disabled=false}
 });

 const refresh=()=>{if(nativeAvailable)void refreshNativeVoices().then(()=>{if(modal.open)render()})};
 launcher.addEventListener('click',()=>{cancel();render();modal.showModal();refresh();paintModel();void pollModel();clearInterval(modelTimer);modelTimer=setInterval(pollModel,800)});
 const settings=$('voice-native-settings');
 if(settings){settings.hidden=!nativeAvailable;settings.addEventListener('click',()=>{cancel();nativeSnapshot=null;write('正在打开 Android 语音设置');void nativeRpc('ttsSettings').catch(e=>write(e.message))})}
 window.addEventListener('ld-tts-resume',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 refresh();$('voice-close').addEventListener('click',()=>modal.close());modal.addEventListener('close',()=>{clearInterval(modelTimer);modelTimer=0;cancel()});
 lang.addEventListener('change',()=>{cancel();render();paintModel();prewarmPiper(lang.value)});eng.addEventListener('change',()=>update({engine:eng.value}));voice.addEventListener('change',()=>update({voice:voice.value}));rate.addEventListener('input',()=>update({rate:Number(rate.value)}));pitch.addEventListener('input',()=>update({pitch:Number(pitch.value)}));
 $('voice-preview').addEventListener('click',()=>speakVoice(examples[lang.value],lang.value,{onStatus:write,onEnd:()=>write('试听完成'),onError:write}));$('voice-stop').addEventListener('click',()=>{cancel();write('已停止')});$('voice-reset').addEventListener('click',()=>{cancel();delete stored[lang.value];saveVoiceSettings(lang.value,{});render()});globalThis.speechSynthesis?.addEventListener('voiceschanged',()=>{if(modal.open)render()});render()
}
