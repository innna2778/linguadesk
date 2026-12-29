import {locales,getVoiceSettings,saveVoiceSettings,voiceOptions,resolveVoice,speakVoice,stopVoice,usesPiperSequence,speakPiperSequence} from './voice-settings-233.js';
let generation=0,cleanup=null;
export function disposePronunciation(){cleanup?.();cleanup=null;}
export function stopInteractiveAudio(){generation++;stopVoice()}
function element(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
function option(select,value,label){const o=element('option','',label);o.value=value;select.append(o)}
function safeText(x){return typeof x==='string'?x.trim().slice(0,4000):''}
export function pronunciationItems(lesson){
 const seen=new Set(),rows=[];
 function add(text,ipa,meaning){text=safeText(text);if(!text)return;if(seen.has(text)){const prior=rows.find(x=>x.text===text);if(!prior.ipa)prior.ipa=safeText(ipa);if(!prior.meaning)prior.meaning=safeText(meaning);return}seen.add(text);rows.push({text,ipa:safeText(ipa),meaning:safeText(meaning)})}
 for(const p of Array.isArray(lesson.pronounce)?lesson.pronounce:[])add(p?.text,p?.ipa,'');
 for(const v of Array.isArray(lesson.vocab)?lesson.vocab:[]){const m=String(v?.detail||'').match(/^\s*(\/[^\/\r\n]+\/)/);add(v?.term,m?.[1]||'',v?.meaning)}
 for(const d of Array.isArray(lesson.dialogue)?lesson.dialogue:[])add(d?.text,'',d?.translation);
 return rows.slice(0,100)
}
export function mountPronunciation(root,lesson){
 if(!root||!lesson||!Object.hasOwn(locales,lesson.lang))return;
 const items=pronunciationItems(lesson);if(!items.length)return;
 const synth=globalThis.speechSynthesis,base=lesson.lang,locale=locales[base],bundled=['ro','de','en'].includes(base);
 const panel=element('section','panel ld-lab');panel.append(element('h2','chapter','发音训练 · 互动朗读'));if(base==='ja')panel.append(element('p','small muted','N1+ 按需朗读，不增加基础发音任务。'));
 const selection=element('select','');selection.setAttribute('aria-label','选择朗读内容');items.forEach((x,i)=>option(selection,String(i),x.text));panel.append(selection);
 const title=element('h3',''),ipa=element('p','muted'),meaning=element('p','');panel.append(title,ipa,meaning);
 const voices=element('select','');voices.setAttribute('aria-label','选择语音');const speed=element('select','');speed.setAttribute('aria-label','语速');for(const r of [.5,.65,.75,.85,.9,.92,1,1.1,1.25])option(speed,String(r),r+'×');
 const controls=element('div','ld-lab-audio-controls');const voiceLabel=element('label','','音色');voiceLabel.append(voices);const speedLabel=element('label','','语速');speedLabel.append(speed);controls.append(voiceLabel,speedLabel);panel.append(controls);
 const repeat=element('input');repeat.type='checkbox';const repeatLabel=element('label','','循环跟读 ');repeatLabel.prepend(repeat);panel.append(repeatLabel);
 const actions=element('div','ld-lab-audio-controls'),play=element('button','btn','▶ 播放'),stop=element('button','btn secondary','■ 停止'),dialog=element('button','btn secondary','连续播放对话');for(const b of [play,stop,dialog])b.type='button';actions.append(play,stop,dialog);panel.append(actions);
 const status=element('p','muted','');status.setAttribute('role','status');panel.append(status);
 function refreshVoices(){
  const prefs=getVoiceSettings(base);voices.replaceChildren();option(voices,'auto','自动 · 系统优先');option(voices,'system','仅系统语音');if(base==='ro')option(voices,'piper','Piper Mihai');if(bundled)option(voices,'bundled','eSpeak（应急机械音）');
  for(const v of voiceOptions(base))option(voices,'system:'+v.id,v.name);
  const explicit=prefs.engine==='system'&&prefs.voice?'system:'+prefs.voice:prefs.engine;voices.value=[...voices.options].some(o=>o.value===explicit)?explicit:prefs.engine;
  const r=String(prefs.rate);if(![...speed.options].some(o=>o.value===r))option(speed,r,r+'×');speed.value=r;
  const chosen=resolveVoice(base,prefs);status.textContent='当前：'+(chosen.engine==='system'?chosen.voice.name:chosen.engine==='piper'?'Piper Mihai':chosen.engine==='bundled'?'eSpeak 应急音色':'设备暂无可用音色');
  play.disabled=false;dialog.disabled=!dialogue.length;
 }
 const dialogue=(Array.isArray(lesson.dialogue)?lesson.dialogue:[]).map(d=>safeText(d?.text)).filter(Boolean);
 function show(){const item=items[Number(selection.value)]||items[0];title.textContent=item.text;title.lang=locale;ipa.textContent=item.ipa;meaning.textContent=item.meaning}
 function stopNow(){stopInteractiveAudio();status.textContent='已停止'}
 function start(list,loop){
  stopInteractiveAudio();const run=generation;if(!list.length)return;
  let index=0;
  // Native Mihai plays a bounded dialogue batch, not a chain of separately
  // stopped/restarted utterances. Break long lessons into safe batches.
  if(usesPiperSequence(base)){
   let batchStart=0;
   function batch(){
    if(run!==generation||!root.isConnected)return;
    if(batchStart>=list.length){if(!loop){status.textContent='播放完成';return}batchStart=0}
    const offset=batchStart, group=[];let chars=0;
    while(batchStart<list.length&&group.length<20){
     const t=list[batchStart];if(group.length&&chars+t.length>900)break;
     group.push(t);chars+=t.length;batchStart++;
    }
    speakPiperSequence(group,{
     onStatus:m=>{if(run===generation)status.textContent=m},
     onLine:i=>{if(run!==generation)return;const text=list[offset+i];const ix=items.findIndex(x=>x.text===text);if(ix>=0){selection.value=String(ix);show()}},
     onEnd:()=>{if(run===generation)setTimeout(batch,loop&&batchStart>=list.length?350:120)},
     onError:m=>{if(run===generation){stopInteractiveAudio();status.textContent=String(m||'Piper 连续朗读失败')}}
    });
   }
   batch();return
  }
  function next(){
   if(run!==generation||!root.isConnected)return;
   if(index>=list.length){if(!loop){status.textContent='播放完成';return}index=0}
   const text=list[index++];const ix=items.findIndex(x=>x.text===text);if(ix>=0){selection.value=String(ix);show()}status.textContent='正在朗读：'+text;
   speakVoice(text,base,{onStatus:m=>{if(run===generation)status.textContent=m},onEnd:()=>{if(run===generation)setTimeout(next,loop?350:120)},onError:m=>{if(run===generation){stopInteractiveAudio();status.textContent=String(m||'播放失败')}}});
  }
  next()
 }
 selection.addEventListener('change',()=>{stopNow();show()});
 voices.addEventListener('change',()=>{stopNow();const v=voices.value;saveVoiceSettings(base,v.startsWith('system:')?{engine:'system',voice:v.slice(7)}:{engine:v,voice:''});refreshVoices()});
 speed.addEventListener('change',()=>{stopNow();saveVoiceSettings(base,{rate:Number(speed.value)});refreshVoices()});
 play.addEventListener('click',()=>start([items[Number(selection.value)].text],repeat.checked));
 stop.addEventListener('click',stopNow);dialog.addEventListener('click',()=>start(dialogue,repeat.checked));
 const voiceChange=()=>{if(root.isConnected)refreshVoices();else synth?.removeEventListener('voiceschanged',voiceChange)};
 synth?.addEventListener('voiceschanged',voiceChange);const settingsChange=e=>{if(e.detail?.lang===base&&root.isConnected)refreshVoices()};window.addEventListener('ld-voice-settings',settingsChange);cleanup=()=>{synth?.removeEventListener('voiceschanged',voiceChange);window.removeEventListener('ld-voice-settings',settingsChange)};root.append(panel);show();refreshVoices();
}

