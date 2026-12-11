/* LinguaDesk v1.4 appearance settings: separate from course state and Google Drive. */
(function(){
  'use strict';
  const KEY='linguadesk-appearance-v1';
  const styles=['classic','frutiger','fluent','aero'];
  const modes=['light','dark','system'];
  const media=window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function load(){
    try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');return{style:styles.includes(o.style)?o.style:'classic',mode:modes.includes(o.mode)?o.mode:'light',clickSound:o.clickSound===true};}
    catch{return{style:'classic',mode:'light',clickSound:false}}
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
    const sound=document.getElementById('theme-click-sound');
    if(sound)sound.checked=selected.clickSound;
    const text=document.getElementById('theme-current-label');
    if(text)text.textContent=names[selected.style]+' · '+(selected.mode==='system'?'跟随系统':selected.mode==='dark'?'夜间':'日间');
  }
  let audio, lastChime=-Infinity;
  function playChime(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!selected.clickSound||!Audio||performance.now()-lastChime<95)return;
    lastChime=performance.now();
    try{
      if(!audio||audio.state==='closed')audio=new Audio();
      const ctx=audio;
      const play=()=>{
        if(!selected.clickSound||ctx.state!=='running')return;
        const t=ctx.currentTime+.004;
        // Three soft sine partials: a glass ping with a quiet airy tail.
        for(const [hz,level,delay,tail] of [[842,.042,0,.17],[1263,.014,.008,.22],[1941,.006,.015,.13]]){
          const osc=ctx.createOscillator(), gain=ctx.createGain(), start=t+delay;
          osc.type='sine';osc.frequency.value=hz;
          gain.gain.setValueAtTime(.0001,start);
          gain.gain.exponentialRampToValueAtTime(level,start+.009);
          gain.gain.exponentialRampToValueAtTime(.0001,start+tail);
          osc.connect(gain);gain.connect(ctx.destination);
          osc.onended=()=>{osc.disconnect();gain.disconnect()};
          osc.start(start);osc.stop(start+tail+.008);
        }
      };
      if(ctx.state==='running')play();else ctx.resume().then(play).catch(()=>{});
    }catch{/* Missing or blocked audio never prevents a click. */}
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(selected));}catch(e){/* browsing privacy mode */}apply();}
  apply();
  function bind(){
    const modal=document.getElementById('theme-dialog'),open=document.getElementById('theme-launcher');
    if(!modal||!open)return;
    const sound=document.getElementById('theme-click-sound');
    sound?.addEventListener('change',()=>{selected.clickSound=sound.checked;save();if(sound.checked)playChime();});
    document.addEventListener('click',e=>{
      const button=e.target.closest?.('button');
      if(!e.isTrusted||!button||button.disabled||button.matches('[data-speak],[data-pronounce],[data-tts],[data-audio]'))return;
      playChime();
    });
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
