// Managed wallpaper updates contain only verified, local native image bytes.
// The web edition never loads this Android-only module.
import {nativeRpc} from './native-bridge.mjs';
const themes=new Set(['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple']);
export function wallpaperKey(root){
 const {theme,mode}=root.dataset;
 return themes.has(theme)&&['light','dark'].includes(mode)?theme+'/'+mode:null;
}
export function makeWallpaperController({root,rpc,loadImage,origin}){
 let current=null,generation=0,applied=null,active=null;
 function clear(){
  root.style.removeProperty('--ld-wall-image');root.style.removeProperty('--ld-wall-position');
  delete root.dataset.managedWallpaper;applied=null;
 }
 async function apply(info,key,token){
  const hash=info?.sha256;
  if(token!==generation||wallpaperKey(root)!==key||typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash)||applied===hash)return;
  const url=origin+'/wallpapers/'+key+'/'+hash+'.webp';
  try{await loadImage(url)}catch{return}
  if(token!==generation||wallpaperKey(root)!==key)return;
  root.style.setProperty('--ld-wall-image','url("'+url+'")');
  root.style.setProperty('--ld-wall-position','center');root.dataset.managedWallpaper=key;applied=hash;
 }
 function refresh(){
  const key=wallpaperKey(root);
  if(key!==current){current=key;generation++;active=null;clear()}
  if(!key||active)return active||Promise.resolve();
  const token=generation;
  active=(async()=>{
   try{await apply(await rpc('wallpaperCached',{key}),key,token)}catch{}
   if(token!==generation||wallpaperKey(root)!==key||globalThis.navigator?.onLine===false)return;
   try{await apply(await rpc('wallpaperRefresh',{key}),key,token)}catch{}
  })().finally(()=>{if(token===generation)active=null});
  return active;
 }
 return {refresh};
}
if(typeof document!=='undefined'){
 const root=document.documentElement;
 const loadImage=url=>new Promise((resolve,reject)=>{const img=new Image();img.onload=resolve;img.onerror=reject;img.src=url});
 const controller=makeWallpaperController({root,rpc:nativeRpc,loadImage,origin:location.origin});
 const refresh=()=>{if(!document.hidden)void controller.refresh()};
 window.LinguaWallpaper={refresh};
 new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['data-theme','data-mode']});
 document.addEventListener('visibilitychange',refresh);window.addEventListener('online',refresh);
 setInterval(refresh,300000);
 refresh();
}
