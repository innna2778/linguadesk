/* Load only the active scene. Existing external reference images remain external;
   the original Frutiger night artwork is bundled and available offline. */
(function(){
'use strict';
const refs={"frutiger/light":{"url":"https://cdn.sweezy-wallpapers.com/wallpapers/b0de2144-2988-4775-94c4-9e08f76444aa/frutiger-aero-aesthetic-eco-futurism-desktop-wallpaper-preview_image.webp","source":"https://sweezy-wallpapers.com/wallpapers/frutiger-aero-aesthetic-eco-futurism-desktop-wallpaper","title":"Sweezy Wallpapers — Eco Futurism","position":"50% 70%"},"frutiger/dark":{"url":"release-166/assets/wallpapers/frutiger-midnight-city.webp","source":"release-166/assets/wallpapers/frutiger-midnight-city.webp","title":"LinguaDesk 原创 · 千禧水岸夜城","position":"50% 50%"},"fluent/light":{"url":"release-166/assets/wallpapers/fluent-aurora-day.webp","source":"release-166/assets/wallpapers/fluent-aurora-day.webp","title":"用户提供 · Gemini 极光薄雾日景","position":"50% 50%"},"fluent/dark":{"url":"https://cdn.prod.website-files.com/65ef5c4f473efa11472b9027/689d1878c27436d95f16d8c9_ChatGPT%20prompts%20%2810%29.jpg","source":"https://www.strataigize.com/blog/chatgpt-prompts-for-stunning-visuals","title":"Strataigize — Neon Aurora","position":"57% 62%"},"aero/light":{"url":"https://image.cdn2.seaart.me/2023-09-06/16445463166193669/31497808311d3ccd10a7cc92a2b7ed0db7dab758_high.webp","source":"https://www.seaart.ai/explore/detail/cjseg394msb9oegvecvg","title":"SeaArt — Tropical Island Paradise","position":"36% 75%"},"aero/dark":{"url":"https://www.thewavesociety.com/cdn/shop/files/explre.png?v=1746461573","source":"https://www.thewavesociety.com/products/explore","title":"The Wave Society — Explore","position":"31% 72%"}};
const root=document.documentElement,loaded=new Set();let generation=0,current='',pending=null;
function show(spec,message){
 const el=document.getElementById('classic-photo-status');if(!el)return;
 el.replaceChildren();el.hidden=!spec;if(!spec)return;
 el.append(document.createTextNode(message+' · 图片来源：'));
 const a=document.createElement('a');a.href=spec.source;a.target='_blank';a.rel='noopener noreferrer';a.textContent=spec.title;el.append(a);
}
function refresh(){
 const key=root.dataset.theme+'/'+root.dataset.mode,spec=refs[key];
 if(key===current){if(spec)show(spec,root.dataset.classicPhoto==='ready'?'场景图片已加载':root.dataset.classicPhoto==='fallback'?'原图不可用，当前使用本地背景':'正在加载场景图片');return}
 current=key;const token=++generation;pending=null;
 root.dataset.classicPhoto='fallback';root.style.removeProperty('--classic-photo');root.style.removeProperty('--classic-position');root.style.removeProperty('--classic-sidebar-x');
 if(!spec){show(null,'');return}
 const apply=()=>{if(token!==generation)return;root.style.setProperty('--classic-photo','url("'+new URL(spec.url,document.baseURI).href+'")');root.style.setProperty('--classic-position',spec.position);root.style.setProperty('--classic-sidebar-x',spec.position.split(' ')[0]);root.dataset.classicPhoto='ready';show(spec,'场景图片已加载')};
 if(loaded.has(key)){apply();return}
 root.dataset.classicPhoto='loading';show(spec,'正在加载场景图片');
 const image=new Image();pending=image;
 image.onload=()=>{loaded.add(key);if(token===generation){pending=null;apply()}};
 image.onerror=()=>{if(token===generation){pending=null;root.dataset.classicPhoto='fallback';show(spec,'原图不可用，当前使用本地背景')}};
 image.src=spec.url;
}
function retry(){if(root.dataset.classicPhoto==='fallback'&&refs[current]){current='';refresh()}}
function bind(){
 document.addEventListener('pointerdown',()=>{root.dataset.ldInput='pointer'},{capture:true,passive:true});
 document.addEventListener('keydown',e=>{if(!['Shift','Control','Alt','Meta'].includes(e.key))root.dataset.ldInput='keyboard'},{capture:true});
 refresh();new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['data-theme','data-mode']});window.addEventListener('online',retry)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();
