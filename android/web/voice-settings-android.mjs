/* Shared language-specific playback policy. Preferences are device-local. */
import {playBundled,cancelBundled} from './ro-voice/player.js?v=ld21';
import {nativeRpc} from './native-bridge.mjs';
const nativeAvailable=!!globalThis.LinguaNative;
const MIHAI='ro_RO-mihai-medium', JAPANESE='ja-supertonic-3-int8', VOICEVOX='ja-voicevox-016';
const models={ro:{id:MIHAI,name:'Piper Mihai',engine:'piper',mb:67},ja:{id:JAPANESE,name:'Supertonic 3',engine:'supertonic',mb:129}};
const voicevoxModel={id:VOICEVOX,name:'VOICEVOX · 青山龍星 / 麒ヶ島宗麟',engine:'voicevox',mb:148};
const modelSnapshots={};
const CREDIT='VOICEVOX:青山龍星 / VOICEVOX:麒ヶ島宗麟';
export const VOICEVOX_STYLES=[
 {sid:13,name:'青山龍星 · 普通（ノーマル）'},
 {sid:81,name:'青山龍星 · 热血（熱血）'},
 {sid:82,name:'青山龍星 · 不悦（不機嫌）'},
 {sid:83,name:'青山龍星 · 喜悦（喜び）'},
 {sid:84,name:'青山龍星 · 温柔沉静（しっとり）'},
 {sid:85,name:'青山龍星 · 悲伤（かなしみ）'},
 {sid:86,name:'青山龍星 · 耳语（囁き）'},
 {sid:53,name:'麒ヶ島宗麟 · 普通（ノーマル）'}
];
const defaultVoicevoxStyle=13;
const voicevoxStyle=sid=>VOICEVOX_STYLES.find(v=>v.sid===sid)||VOICEVOX_STYLES[0];
const selectedModel=(l,p=getVoiceSettings(l))=>l==='ja'&&p.engine!=='supertonic'?voicevoxModel:models[l];
const modelRpc=(m,method,args={})=>m.engine==='voicevox'?nativeRpc('voicevox'+method,args):nativeRpc('piper'+method,{id:m.id,...args});

// The upstream voice.bin exporter sorts F1..F5 then M1..M5 (sid 0..9).
export const JAPANESE_SPEAKERS=[5,6,7,8,9,0,1,2,3,4].map(sid=>({
 sid,name:sid>=5?'男声 M'+(sid-4):'女声 F'+(sid+1)
}));
const defaultJapaneseSpeaker=5;
const japaneseSpeaker=sid=>JAPANESE_SPEAKERS.find(v=>v.sid===sid)||JAPANESE_SPEAKERS[0];
export async function refreshPiperModel(lang='ro'){
 const l=langBase(lang),m=selectedModel(l);if(!nativeAvailable||!m)return null;
 try{const result=m.engine==='voicevox'?await nativeRpc('voicevoxStatus'):await nativeRpc('piperStatus',{id:m.id});if(result?.id!==m.id)return null;modelSnapshots[m.id]=result;return result}catch{return null}
}
export function prewarmPiper(lang){
 const l=langBase(lang),p=getVoiceSettings(l),m=selectedModel(l,p);if(!nativeAvailable||!m)return;
 if(m.engine==='voicevox'){
  if(p.engine==='voicevox'||p.engine==='auto')void refreshPiperModel(l).then(v=>{const current=getVoiceSettings(l);if(v?.installed&&(current.engine==='voicevox'||current.engine==='auto'))return nativeRpc('voicevoxWarm',{sid:current.voicevoxStyle})}).catch(()=>{});
 }else if(p.engine===m.engine)void nativeRpc('piperWarm',{id:m.id}).catch(()=>{});
}
// Only unambiguous lexical phrases are rewritten for speech; display/lesson data is untouched.
export function japaneseSpeechText(text){
 return text.normalize('NFC').replace(/一理(?=(?:が|は|も)?(?:ある|あった|あり|ない|なかった|なく))/g,'いちり')
  .replace(/腑に(?=落ち)/g,'ふに').replace(/一概に/g,'いちがいに')
  .replace(/嫋やか/g,'たおやか').replace(/淑やか/g,'しとやか').replace(/奥ゆかし/g,'おくゆかし')
  .replace(/慎まし/g,'つつまし').replace(/気品/g,'きひん');
}

let nativeSnapshot=null, nativeRefresh=null;
export function refreshNativeVoices(){
 if(!nativeAvailable)return Promise.resolve(null);
 if(!nativeRefresh)nativeRefresh=nativeRpc('ttsVoices').then(x=>{nativeSnapshot=x;return x}).catch(()=>{nativeSnapshot=null;return null}).finally(()=>{nativeRefresh=null});
 return nativeRefresh;
}
export const locales={en:'en-GB',ja:'ja-JP',de:'de-DE',fr:'fr-FR',ro:'ro-RO',ko:'ko-KR',he:'he-IL'};
const names={en:'英语',ja:'日语',de:'德语',fr:'法语',ro:'罗马尼亚语',ko:'韩语',he:'希伯来语'};
const examples={en:'Good morning. It is a lovely day to learn something new.',ja:'では、始めましょう。一理ある。嫋やかな人ですね。次に進みましょう。',de:'Guten Morgen! Heute lernen wir etwas Neues.',fr:'Bonjour ! Aujourd’hui, nous allons apprendre quelque chose de nouveau.',ro:'Bună dimineața! Îmi place să învăț limba română. Ce mai faci?',ko:'안녕하세요. 오늘도 새로운 것을 배워 봅시다.',he:'בוקר טוב! היום נלמד משהו חדש.'};
const KEY='linguadesk-voice-settings-v1',clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const langBase=x=>String(x||'').toLowerCase().split(/[-_]/)[0].replace(/^iw$/,'he');
export const hasFallback=l=>['ro','de','en'].includes(l);
let stored={};try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))stored=v}catch{}
// Migrate the rejected Supertonic default once, retaining its previous speaker for optional use.
if(stored.ja&&!stored.ja.rc18Migration){
 stored.ja={...stored.ja,engine:stored.ja.engine==='supertonic'?'voicevox':stored.ja.engine,rc18Migration:true};
 try{localStorage.setItem(KEY,JSON.stringify(stored))}catch{}
}
export function getVoiceSettings(lang){
 const l=langBase(lang),p=stored[l]||{};const allowed=['auto','system',...(hasFallback(l)?['bundled']:[]),...(models[l]?[models[l].engine]:[]),...(l==='ja'?['voicevox']:[])];
 return {engine:allowed.includes(p.engine)?p.engine:'auto',voice:typeof p.voice==='string'?p.voice:'',speaker:Number.isInteger(p.speaker)&&p.speaker>=0&&p.speaker<=9?p.speaker:defaultJapaneseSpeaker,rate:Number.isFinite(p.rate)?clamp(p.rate,.5,1.25):l==='ja'?.92:l==='ro'?1:.85,pitch:Number.isFinite(p.pitch)?clamp(p.pitch,.7,1.3):1,...(l==='ja'?{voicevoxStyle:voicevoxStyle(p.voicevoxStyle).sid,rc18Migration:true}:{})}
}
export function saveVoiceSettings(lang,patch){const l=langBase(lang);if(!Object.hasOwn(locales,l))return;stored[l]={...getVoiceSettings(l),...patch};stored[l]=getVoiceSettings(l);try{localStorage.setItem(KEY,JSON.stringify(stored))}catch{};window.dispatchEvent(new CustomEvent('ld-voice-settings',{detail:{lang:l}}))}
export function matchingVoices(lang){const l=langBase(lang);if(nativeAvailable)return (nativeSnapshot?.voices||[]).filter(v=>langBase(v.lang)===l).map(v=>({voiceURI:'native:'+v.id,nativeId:v.id,name:v.name+(v.network?'（需联网）':''),lang:v.lang}));return (globalThis.speechSynthesis?.getVoices?.()||[]).filter(v=>langBase(v.lang)===l).sort((a,b)=>Number(b.lang.toLowerCase()===locales[l]?.toLowerCase())-Number(a.lang.toLowerCase()===locales[l]?.toLowerCase())||Number(b.default)-Number(a.default))}
const voiceId=v=>v.voiceURI||v.name+'|'+v.lang;
export function voiceOptions(lang){const l=langBase(lang);return matchingVoices(l).map(v=>({id:voiceId(v),name:v.name+' · '+v.lang}))}
export function resolveVoice(lang,p=getVoiceSettings(lang),voices=matchingVoices(lang)){
 const l=langBase(lang),v=voices.find(x=>voiceId(x)===p.voice)||voices[0];
 if(models[l]&&p.engine===models[l].engine)return {engine:nativeAvailable?'piper-native':'piper'};
 if(l==='ja'&&p.engine==='voicevox')return {engine:nativeAvailable?'voicevox-native':'unavailable'};
 if(l==='ja'&&p.engine==='auto'&&nativeAvailable&&modelSnapshots[VOICEVOX]?.installed)return {engine:'voicevox-native'};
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
 const spoken=l==='ja'?japaneseSpeechText(text):text.normalize('NFC');
 const speed=Number.isFinite(rate)?clamp(rate,.5,1.25):p.rate,hi=Number.isFinite(pitch)?clamp(pitch,.7,1.3):p.pitch;
 const chosen=resolveVoice(l,p);release=window.LinguaImmersion?.beginSpeech()||(()=>{});
 const active=()=>id===token;
 const finish=(error)=>{if(!active())return;clearTimer();release?.();release=null;if(error)onError(String(error));else onEnd()};
 const fallback=(message)=>{if(!active())return;if(p.engine==='auto'&&hasFallback(l)){onStatus(message+'；正在使用 eSpeak 应急音色（机械音）');playBundled(text,l,{rate:speed,onLoading:onStatus,onEnd:()=>finish(),onError:finish})}else finish(message)};
 if(chosen.engine==='voicevox-native'){
  const speaker=voicevoxStyle(p.voicevoxStyle);
  onStatus('VOICEVOX · '+speaker.name+' · 正在合成');
  // Preserve context and particles: Open JTalk handles pronunciation; lexical corrections occur natively.
  void nativeRpc('voicevoxSpeak',{text:text.normalize('NFC'),rate:speed,sid:speaker.sid}).then(()=>finish()).catch(e=>{if(active())finish(e.message||'VOICEVOX 原生合成失败')});
  return;
 }
 if(chosen.engine==='piper-native'){
  const model=models[l];const speaker=l==='ja'?japaneseSpeaker(p.speaker):null;
  onStatus(model.name+(speaker?' · '+speaker.name:'')+' · 正在合成，随后连续播放');
  void nativeRpc('piperSpeak',{id:model.id,text:spoken,rate:l==='ja'?Math.max(.7,speed):speed,...(speaker?{sid:speaker.sid}:{})}).then(()=>finish()).catch(e=>{if(active())finish(e.message||model.name+' 原生合成失败')});
  return;
 }
 if(chosen.engine==='piper'){finish('请使用 Android 原生版本的离线模型');return}
 if(chosen.engine==='bundled'){onStatus('正在朗读 · eSpeak 应急音色');playBundled(text,l,{rate:speed,onLoading:onStatus,onEnd:()=>finish(),onError:finish});return}
 if(chosen.engine==='native'){
  onStatus('正在朗读 · Android 系统语音');
  void nativeRpc('ttsSpeak',{text:spoken,locale:locales[l],voice:chosen.voice?.nativeId||'',rate:speed,pitch:hi}).then(()=>finish()).catch(e=>{if(active())fallback(e.message||'Android 系统语音失败')});
  return;
 }
 if(chosen.engine==='unavailable'){finish('浏览器未提供 '+locales[l]+' 音色。请检查系统语音包或选择其他引擎。');return}
 try{const v=chosen.voice,u=new SpeechSynthesisUtterance(spoken);u.voice=v;u.lang=v.lang;u.rate=speed;u.pitch=hi;u.onend=()=>finish();u.onerror=e=>{if(!active())return;if(e.error==='canceled'||e.error==='interrupted')finish('朗读已停止');else fallback('系统语音播放失败：'+e.error)};onStatus('正在朗读 · '+v.name);globalThis.speechSynthesis.speak(u)}catch(e){fallback('系统语音无法启动')}
}
// A bounded native Piper batch keeps one PCM output and prefetches upcoming
// model chunks; each batch reports its actual current line.
export function usesPiperSequence(lang){
 return langBase(lang)==='ro'&&resolveVoice('ro').engine==='piper-native'
}
export function speakPiperSequence(lines,{onStatus=()=>{},onLine=()=>{},onEnd=()=>{},onError=()=>{}}={}){
 // The new native sequence atomically supersedes the prior Piper ticket.
 // Avoid a second separate ttsStop command at every natural batch boundary.
 token++;clearTimer();try{globalThis.speechSynthesis?.cancel()}catch{}cancelBundled();release?.();release=null;
 const id=token,active=()=>id===token;
 if(!usesPiperSequence('ro')||!Array.isArray(lines)||!lines.length||lines.length>20||lines.some(x=>typeof x!=='string'||!x.trim()||x.length>4000)||lines.reduce((n,x)=>n+x.length,0)>4000){onError('无效的 Piper 连续朗读请求');return}
 const prefs=getVoiceSettings('ro');release=window.LinguaImmersion?.beginSpeech()||(()=>{});
 const finish=err=>{if(!active())return;clearTimer();release?.();release=null;if(err)onError(String(err));else onEnd()};
 onStatus('Piper Mihai · 准备对话 1/'+lines.length);
 void nativeRpc('piperSpeakSequence',{id:MIHAI,lines:lines.map(t=>t.normalize('NFC')),rate:prefs.rate},info=>{
  if(!active()||!Number.isInteger(info?.line)||info.line<0||info.line>=lines.length)return;
  const stage=info.stage==='retrying'?'音频轨重连，重播当前片段':info.stage==='playing'?'正在播放':'正在合成';
  onLine(info.line,info.stage);onStatus('Piper Mihai · '+stage+' '+(info.line+1)+'/'+lines.length+'：'+lines[info.line]);
 }).then(()=>finish()).catch(e=>finish(e.message||'Piper 连续朗读失败'));
}
export function bindVoiceSettings(cancel=stopVoice){
 const $=id=>document.getElementById(id),modal=$('voice-dialog'),launcher=$('voice-launcher');if(!modal||!launcher)return;
 const lang=$('voice-lang'),eng=$('voice-engine'),voice=$('voice-voice'),rate=$('voice-rate'),pitch=$('voice-pitch'),status=$('voice-status'),sample=$('voice-sample');
 const add=(el,v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;el.append(o)};
 for(const [k,v] of Object.entries(names))add(lang,k,v);lang.value='ro';
 const write=(text)=>{status.textContent=text};
 function render(){
  const l=lang.value,p=getVoiceSettings(l),resolved=resolveVoice(l,p);
  eng.replaceChildren();
  add(eng,'auto',nativeAvailable?(l==='ja'?'自动 · VOICEVOX 优先':'自动 · Android 系统优先'):'自动 · 系统优先');
  add(eng,'system',nativeAvailable?'仅 Android 系统语音':'仅系统语音');
  if(l==='ja'&&nativeAvailable)add(eng,'voicevox','VOICEVOX · 日语专用离线');
  if(models[l]&&nativeAvailable)add(eng,models[l].engine,models[l].name+(l==='ja'?' · 旧版备选':' · 原生离线'));
  if(hasFallback(l))add(eng,'bundled','eSpeak · 应急机械音');eng.value=p.engine;
  voice.replaceChildren();
  const isVoicevox=l==='ja'&&(resolved.engine==='voicevox-native'||p.engine==='voicevox'),isJapaneseNeural=l==='ja'&&resolved.engine==='piper-native',options=voiceOptions(l);
  if(isVoicevox){
   for(const sp of VOICEVOX_STYLES)add(voice,'voicevox:'+sp.sid,sp.name+(sp.sid===defaultVoicevoxStyle?' · 默认':''));
   voice.value='voicevox:'+p.voicevoxStyle;voice.disabled=false;
  }else if(isJapaneseNeural){
   for(const sp of JAPANESE_SPEAKERS)add(voice,'neural:'+sp.sid,sp.name+(sp.sid===defaultJapaneseSpeaker?' · 默认':''));
   voice.value='neural:'+p.speaker;voice.disabled=false;
  }else{
   add(voice,'','自动匹配');for(const v of options)add(voice,v.id,v.name);
   voice.value=options.some(v=>v.id===p.voice)?p.voice:'';
   voice.disabled=!options.length||['piper','supertonic','voicevox','bundled'].includes(p.engine)||resolved.engine==='piper-native';
  }
  rate.value=p.rate;pitch.value=p.pitch;$('voice-rate-value').textContent=p.rate.toFixed(2)+'×';$('voice-pitch-value').textContent=p.pitch.toFixed(2);
  pitch.disabled=!['system','native'].includes(resolved.engine);
  sample.textContent=examples[l];
  const description=resolved.engine==='native'?(!nativeSnapshot?'等待系统语音检测':!nativeSnapshot.ready?'系统语音引擎未就绪':resolved.voice?.name||(nativeSnapshot.availability?.[locales[l]]?.available?'Android 自动匹配':'请安装对应语言语音包')):
   resolved.engine==='system'?resolved.voice.name:resolved.engine==='voicevox-native'?'VOICEVOX · '+voicevoxStyle(p.voicevoxStyle).name:resolved.engine==='piper-native'?models[l].name+(isJapaneseNeural?' · '+japaneseSpeaker(p.speaker).name:'')+' · 实时离线合成':
   resolved.engine==='bundled'?'eSpeak 应急音色':'暂无可用音色';
  write((isVoicevox?'青山龍星 7 种风格 · 麒ヶ島宗麟 1 种风格':isJapaneseNeural?'5 种男声 · 5 种女声 · 可切换试听':'检测到 '+options.length+' 个同语言系统音色')+' · 当前：'+description);
 }
 const modelPanel=$('voice-model-panel'),modelState=$('voice-model-status'),modelInstall=$('voice-model-install'),modelRemove=$('voice-model-remove');
 function paintModel(){
  if(!modelPanel)return;
  const m=selectedModel(lang.value),show=nativeAvailable&&!!m;modelPanel.hidden=!show;if(!show)return;
  const title=$('voice-model-title');if(title)title.textContent='离线神经语音 · '+m.name;
  const s=modelSnapshots[m.id];
  const credit=$('voicevox-credit');if(credit)credit.hidden=m.engine!=='voicevox';
  const label=!s?'正在检查模型…':s.error?'模型状态：'+s.error:s.busy?(s.stage==='downloading'?'下载模型 '+s.progress+'%':s.stage==='verifying'?'校验并安装模型…':'正在处理…'):s.ready?(['speaking','synthesizing'].includes(s.stage)?'正在合成…':s.stage==='playing'?'正在连续播放':'已就绪 · 原生实时合成'):s.stage==='warming'?'正在初始化原生模型…':s.installed?'已安装 · 点击即可实时合成':'未安装 · 单独下载约 '+m.mb+' MB';
  modelState.textContent=label+(s?.readingWarning?" · "+s.readingWarning:"")+(lang.value==="ja"&&s?.firstAudioMs>0?" · 最近首段启动 "+(s.firstAudioMs/1000).toFixed(2)+" 秒 · 缓存 "+(s.cachedChunks||0)+" 段 · 句间等待 "+(s.underflows||0)+" 次":"");
  modelInstall.textContent=m.engine==='voicevox'?'安装两位男声 · 约 148 MB':'安装原生模型';modelInstall.hidden=!!s?.installed;modelInstall.disabled=!s||!!s.busy;
  modelRemove.hidden=!s?.installed;modelRemove.disabled=!s||!!s.busy;
 }
 let modelTimer=0,modelRefreshing=false;
 async function pollModel(){
  if(!modal.open||modelRefreshing)return;
  modelRefreshing=true;
  try{const l=lang.value,m=selectedModel(l),before=modelSnapshots[m?.id]?.installed;await refreshPiperModel(l);if(l===lang.value&&m?.id===selectedModel(l)?.id&&before!==modelSnapshots[m?.id]?.installed){render();if(modelSnapshots[m?.id]?.installed)prewarmPiper(l)}paintModel()}finally{modelRefreshing=false}
 }
 function update(patch){cancel();saveVoiceSettings(lang.value,patch);render();paintModel();prewarmPiper(lang.value)}
 if(modelInstall)modelInstall.addEventListener('click',async()=>{
  const m=selectedModel(lang.value);if(!m)return;
  if(m.engine==='voicevox'&&!window.confirm('安装 VOICEVOX 的两位男声及 Open JTalk 词典（约 148 MB）？\n仅用于个人学习。请遵守 VOICEVOX 及角色利用规约，保留署名：'+CREDIT+'。\n完整条款：https://github.com/VOICEVOX/voicevox_vvm/blob/0.16.4/README.md'+ '\n确认后从官方 GitHub 下载，朗读全程离线。'))return;
  modelInstall.disabled=true;
  try{if(m.engine==='voicevox'){saveVoiceSettings('ja',{engine:'voicevox'});render();await modelRpc(m,'Install',{consent:true})}else await modelRpc(m,'Install');await pollModel()}catch(e){modelState.textContent=e.message;modelInstall.disabled=false}
 });
 if(modelRemove)modelRemove.addEventListener('click',async()=>{
  const m=selectedModel(lang.value);if(!m||!window.confirm('删除 '+m.name+' 离线模型？可以稍后重新下载。'))return;
  cancel();modelRemove.disabled=true;
  try{await modelRpc(m,'Remove');await pollModel()}catch(e){modelState.textContent=e.message;modelRemove.disabled=false}
 });

 const refresh=()=>{if(nativeAvailable)void refreshNativeVoices().then(()=>{if(modal.open)render()})};
 launcher.addEventListener('click',()=>{cancel();render();modal.showModal();refresh();paintModel();void pollModel();clearInterval(modelTimer);modelTimer=setInterval(pollModel,800)});
 const settings=$('voice-native-settings');
 if(settings){settings.hidden=!nativeAvailable;settings.addEventListener('click',()=>{cancel();nativeSnapshot=null;write('正在打开 Android 语音设置');void nativeRpc('ttsSettings').catch(e=>write(e.message))})}
 window.addEventListener('ld-tts-resume',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 refresh();void refreshPiperModel('ja');$('voice-close').addEventListener('click',()=>modal.close());modal.addEventListener('close',()=>{clearInterval(modelTimer);modelTimer=0;cancel()});
 lang.addEventListener('change',()=>{cancel();render();paintModel();void pollModel();prewarmPiper(lang.value)});eng.addEventListener('change',()=>update({engine:eng.value}));voice.addEventListener('change',()=>{if(lang.value==='ja'&&voice.value.startsWith('voicevox:'))update({voicevoxStyle:Number(voice.value.slice(9))});else if(lang.value==='ja'&&voice.value.startsWith('neural:'))update({speaker:Number(voice.value.slice(7))});else update({voice:voice.value})});rate.addEventListener('input',()=>update({rate:Number(rate.value)}));pitch.addEventListener('input',()=>update({pitch:Number(pitch.value)}));
 $('voice-preview').addEventListener('click',()=>speakVoice(examples[lang.value],lang.value,{onStatus:write,onEnd:()=>write('试听完成'),onError:write}));$('voice-stop').addEventListener('click',()=>{cancel();write('已停止')});$('voice-reset').addEventListener('click',()=>{cancel();delete stored[lang.value];saveVoiceSettings(lang.value,{});render()});globalThis.speechSynthesis?.addEventListener('voiceschanged',()=>{if(modal.open)render()});render()
}

