import {nativeRpc} from './native-bridge.mjs';
import {makeWidgetSnapshot} from './widget-plan.mjs';
const KEY='ld_android_widget_plan_v1';let last='';
export function publishWidget({date,rows,completed,rotation,theme,mode,languageName}){
 try{
  let existing;try{existing=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}
  const {plan,snapshot}=makeWidgetSnapshot({date,rows,completed,rotation,existing,theme,mode,languageName});
  localStorage.setItem(KEY,JSON.stringify(plan));
  snapshot.followSystem=globalThis.LinguaTheme?.get?.().mode==="system";
  const json=JSON.stringify(snapshot);if(json===last)return;
  last=json;nativeRpc('widget',{snapshot:json}).catch(()=>{if(last===json)last=''});
 }catch(err){console.warn('Widget snapshot unavailable')}
}
