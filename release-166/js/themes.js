/* LinguaDesk v1.4 appearance settings: separate from course state and Google Drive. */
(function(){
  'use strict';
  const KEY='linguadesk-appearance-v1';
  const styles=['classic','frutiger','fluent','aero'];
  const modes=['light','dark','system'];
  const media=window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function load(){
    try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');return{style:styles.includes(o.style)?o.style:'classic',mode:modes.includes(o.mode)?o.mode:'light'};}
    catch{return{style:'classic',mode:'light'}}
  }
  let selected=load();
  function resolvedMode(){return selected.mode==='system'?(media?.matches?'dark':'light'):selected.mode;}
  function apply(){
    const root=document.documentElement;
    root.dataset.theme=selected.style;root.dataset.mode=resolvedMode();
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.setAttribute('content',resolvedMode()==='dark'?'#0c1d29':selected.style==='classic'?'#102d29':selected.style==='fluent'?'#3d3974':'#156193');
    document.querySelectorAll('[data-theme-choice]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.themeChoice===selected.style)));
    document.querySelectorAll('input[name="theme-mode"]').forEach(r=>r.checked=(r.value===selected.mode));
    const names={classic:'经典绿意',frutiger:'Frutiger Aero',fluent:'Fluent Design',aero:'Aero Glass'};
    const text=document.getElementById('theme-current-label');
    if(text)text.textContent=names[selected.style]+' · '+(selected.mode==='system'?'跟随系统':selected.mode==='dark'?'夜间':'日间');
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(selected));}catch(e){/* browsing privacy mode */}apply();}
  apply();
  function bind(){
    const modal=document.getElementById('theme-dialog'),open=document.getElementById('theme-launcher');
    if(!modal||!open)return;
    open.addEventListener('click',()=>modal.showModal());
    document.getElementById('theme-close').addEventListener('click',()=>modal.close());
    document.getElementById('theme-done').addEventListener('click',()=>modal.close());
    modal.addEventListener('click',e=>{const button=e.target.closest('[data-theme-choice]');if(button){selected.style=button.dataset.themeChoice;save();}});
    modal.addEventListener('change',e=>{if(e.target.name==='theme-mode'){selected.mode=e.target.value;save();}});
    modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
    apply();
  }
  if(media){if(media.addEventListener)media.addEventListener('change',apply);else if(media.addListener)media.addListener(apply);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
  window.LinguaTheme={get:()=>({...selected}),set:(style,mode)=>{if(styles.includes(style))selected.style=style;if(modes.includes(mode))selected.mode=mode;save();}};
})();
