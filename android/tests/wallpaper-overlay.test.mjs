import assert from 'node:assert/strict';
import {makeWallpaperController,wallpaperKey} from '../web/wallpaper-overlay.mjs';
const styles=new Map();
const root={dataset:{theme:'aero',mode:'light'},style:{setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)}};
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
let finish,first=true,offline=false;
const rpc=async(method,{key})=>{
 if(key==='aero/light'){
  if(method==='wallpaperCached')return {sha256:a};
  if(first){first=false;return new Promise(r=>{finish=r})}
  return {sha256:'");invalid'};
 }
 if(key==='aero/dark'){
  if(method==='wallpaperCached')return {sha256:b};
  if(offline)throw Error('offline');
  return null;
 }
 return null;
};
const loadImage=async url=>{assert(url.startsWith('https://appassets.androidplatform.net/wallpapers/'))};
const controller=makeWallpaperController({root,rpc,loadImage,origin:'https://appassets.androidplatform.net'});
assert.equal(wallpaperKey(root),'aero/light');
let slow=controller.refresh();await new Promise(r=>setTimeout(r,0));
assert.equal(root.dataset.managedWallpaper,'aero/light');assert(styles.get('--ld-wall-image').includes(a));
root.dataset.mode='dark';offline=true;await controller.refresh();
assert.equal(root.dataset.managedWallpaper,'aero/dark');assert(styles.get('--ld-wall-image').includes(b));
finish({sha256:c});await slow;
assert(styles.get('--ld-wall-image').includes(b));assert(!styles.get('--ld-wall-image').includes(c));
root.dataset.mode='light';await controller.refresh();
assert(styles.get('--ld-wall-image').includes(a));
root.dataset.theme='starry-universe';await controller.refresh();
assert.equal(root.dataset.managedWallpaper,undefined);assert(!styles.has('--ld-wall-image'));
root.dataset.theme='../../';assert.equal(wallpaperKey(root),null);
console.log('PASS: cached wallpaper, offline preservation, stale theme race, strict hash, bundled fallback');
