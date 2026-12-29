import {createEspeak} from './vendor/spellophone/dist/browser.js';

const voices={ro:{label:'罗语',rate:146},de:{label:'德语',rate:140},en:{label:'英语',rate:150}};
let engine,queue=Promise.resolve();
async function speak({id,text,voice,rate}){
  const config=Object.hasOwn(voices,voice)?voices[voice]:null;
  if(!config||typeof text!=='string'||!text.trim()||text.length>4000){
    self.postMessage({id,error:'这段文字无法朗读。'}); return;
  }
  try {
    const base=new URL('./vendor/spellophone/',import.meta.url);
    if(!engine)engine=createEspeak({
      dataUrl:new URL('espeak-ng-data/',base).href,
      wasmUrl:new URL('wasm/espeak-ng.wasm',base).href
    }).catch(error=>{engine=null;throw error;});
    const tts=await engine;
    if(!tts.loadedLanguages().includes(voice))await tts.loadLanguages([voice]);
    const {samples,sampleRate}=tts.synthesize(text.normalize('NFC'),{voice,rate:Math.round(config.rate*(Number.isFinite(rate)?Math.max(.5,Math.min(1.25,rate)):1)),volume:90,endPause:true});
    if(!samples.length)throw new Error('Empty audio');
    self.postMessage({id,samples,sampleRate},[samples.buffer]);
  } catch {
    self.postMessage({id,error:`这次没能载入${config.label}音色。请联网后再点一次。`});
  }
}
self.onmessage=({data})=>{queue=queue.then(()=>speak(data||{}));};
