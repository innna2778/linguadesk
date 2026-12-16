import {playBundled,cancelBundled} from './ro-voice/player.js?v=ld21';
const locales={en:'en-GB',ja:'ja-JP',de:'de-DE',fr:'fr-FR',ro:'ro-RO',ko:'ko-KR',he:'he-IL'};
let generation=0,cleanup=null;
export function disposePronunciation(){cleanup?.();cleanup=null;}
export function stopInteractiveAudio(){generation++;window.LinguaImmersion?.endSpeech();globalThis.speechSynthesis?.cancel();cancelBundled()}
const langBase=x=>String(x||'').toLowerCase().split(/[-_]/)[0].replace(/^iw$/,'he');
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
 const synth=globalThis.speechSynthesis,base=lesson.lang,locale=locales[base],bundled=['ro','de'].includes(base);
 const panel=element('section','panel ld-lab');panel.append(element('h2','chapter','发音训练 · 互动朗读'));if(base==='ja')panel.append(element('p','small muted','N1+ 按需朗读，不增加基础发音任务。'));
 const selection=element('select','');selection.setAttribute('aria-label','选择朗读内容');items.forEach((x,i)=>option(selection,String(i),x.text));panel.append(selection);
 const title=element('h3',''),ipa=element('p','muted'),meaning=element('p','');panel.append(title,ipa,meaning);
 const voices=element('select','');voices.setAttribute('aria-label','选择语音');const speed=element('select','');speed.setAttribute('aria-label','语速');for(const r of [.5,.75,1,1.25])option(speed,String(r),r+'×');speed.value='1';
 const controls=element('div','ld-lab-audio-controls');const voiceLabel=element('label','','音色');voiceLabel.append(voices);const speedLabel=element('label','','语速');speedLabel.append(speed);controls.append(voiceLabel,speedLabel);panel.append(controls);
 const repeat=element('input');repeat.type='checkbox';const repeatLabel=element('label','','循环跟读 ');repeatLabel.prepend(repeat);panel.append(repeatLabel);
 const actions=element('div','ld-lab-audio-controls'),play=element('button','btn','▶ 播放'),stop=element('button','btn secondary','■ 停止'),dialog=element('button','btn secondary','连续播放对话');for(const b of [play,stop,dialog])b.type='button';actions.append(play,stop,dialog);panel.append(actions);
 const status=element('p','muted','');status.setAttribute('role','status');panel.append(status);
 let available=[],lastVoice='';
 function refreshVoices(){
  const previous=voices.value||lastVoice;available=(synth?.getVoices()||[]).filter(v=>langBase(v.lang)===base);voices.replaceChildren();
  if(bundled)option(voices,'bundled','内置 '+(base==='ro'?'罗马尼亚语':'德语'));
  available.forEach((v,i)=>option(voices,'v'+i,v.name+' · '+v.lang));
  if([...voices.options].some(o=>o.value===previous))voices.value=previous;else if(base!=='ro'&&available.length)voices.value='v0';
  if(!voices.options.length){option(voices,'','设备无对应语言语音');status.textContent='请安装对应语言的系统语音包，不会用其他语言代读。'}
  play.disabled=!voices.value;dialog.disabled=!voices.value||!dialogue.length;
 }
 const dialogue=(Array.isArray(lesson.dialogue)?lesson.dialogue:[]).map(d=>safeText(d?.text)).filter(Boolean);
 function show(){const item=items[Number(selection.value)]||items[0];title.textContent=item.text;title.lang=locale;ipa.textContent=item.ipa;meaning.textContent=item.meaning}
 function stopNow(){stopInteractiveAudio();status.textContent='已停止'}
 function start(list,loop){
  stopInteractiveAudio();const run=generation,choice=voices.value,rate=Number(speed.value),selectedVoice=available[Number(choice.slice(1))];lastVoice=choice;
  if(!choice||!list.length)return;
  const release=window.LinguaImmersion?.beginSpeech()||(()=>{});
  let index=0;
  function next(){
   if(run!==generation||!root.isConnected){release();return;}
   if(index>=list.length){if(!loop){release();status.textContent='播放完成';return}index=0}
   const text=list[index++];status.textContent='正在朗读：'+text;
   const complete=()=>{if(run===generation)setTimeout(next,loop?350:120)};
   const fail=message=>{if(run===generation){stopInteractiveAudio();status.textContent=String(message||'播放失败')}};
   if(choice==='bundled'){playBundled(text,base,{rate,onEnd:complete,onError:fail,onLoading:m=>{if(run===generation)status.textContent=m}});return}
   const voice=selectedVoice;if(!voice||!synth||typeof SpeechSynthesisUtterance==='undefined'){fail('设备语音不可用');return}
   const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang=voice.lang;u.rate=rate;u.onend=complete;u.onerror=e=>fail('朗读失败：'+e.error);try{synth.speak(u)}catch{fail('设备语音不可用')}
  }
  next()
 }
 selection.addEventListener('change',()=>{stopNow();show()});voices.addEventListener('change',stopNow);speed.addEventListener('change',stopNow);
 play.addEventListener('click',()=>start([items[Number(selection.value)].text],repeat.checked));
 stop.addEventListener('click',stopNow);dialog.addEventListener('click',()=>start(dialogue,repeat.checked));
 const voiceChange=()=>{if(root.isConnected)refreshVoices();else synth?.removeEventListener('voiceschanged',voiceChange)};
 synth?.addEventListener('voiceschanged',voiceChange);cleanup=()=>synth?.removeEventListener('voiceschanged',voiceChange);root.append(panel);show();refreshVoices();
}
