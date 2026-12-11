import {createEspeak} from './vendor/spellophone/dist/browser.js';

let engine;
self.onmessage=async ({data})=>{
  const {id,text}=data||{};
  if(typeof text!=='string'||!text.trim()||text.length>4000){
    self.postMessage({id,error:'这段文字无法朗读。'}); return;
  }
  try {
    const base=new URL('./vendor/spellophone/',import.meta.url);
    if(!engine)engine=createEspeak({
      languages:['ro'],
      dataUrl:new URL('espeak-ng-data/',base).href,
      wasmUrl:new URL('wasm/espeak-ng.wasm',base).href
    }).catch(error=>{engine=null;throw error;});
    const tts=await engine;
    const {samples,sampleRate}=tts.synthesize(text.normalize('NFC'),{voice:'ro',rate:146,volume:90,endPause:true});
    if(!samples.length)throw new Error('Empty Romanian audio');
    self.postMessage({id,samples,sampleRate},[samples.buffer]);
  } catch {
    self.postMessage({id,error:'这次没能载入罗语音色。请联网后再点一次。'});
  }
};
