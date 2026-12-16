/* LinguaDesk v1.4 appearance settings: separate from course state and Google Drive. */
(function(){
  'use strict';
  const KEY='linguadesk-appearance-v1';
  const worlds=[["ancient-forest","远古森林","苔藓古树 · 月光萤火","#326127","#071e21"],["volcanic-lava","火山熔岩","火山灰 · 黑曜石与岩浆","#a93716","#1a1218"],["golden-autumn","金色秋天","金色枫叶 · 温暖提灯","#915018","#241822"],["lunar-surface","月球表面","银白月尘 · 静谧月面基地","#285c90","#0c1321"],["christmas-eve","圣诞平安夜","松枝白雪 · 圣诞树暖灯","#176441","#071c2e"],["starry-universe","繁星宇宙","星云星环 · 深空银河","#4346a8","#090e2b"]];
  const styles=['frutiger','fluent','aero',...worlds.map(w=>w[0])];
  const modes=['light','dark','system'];
  const media=window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function load(){
    try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');return{style:styles.includes(o.style)?o.style:'frutiger',mode:modes.includes(o.mode)?o.mode:'light',clickSound:o.clickSound===true};}
    catch{return{style:'frutiger',mode:'light',clickSound:false}}
  }
  let selected=load();
  function resolvedMode(){return selected.mode==='system'?(media?.matches?'dark':'light'):selected.mode;}
  function apply(){
    const root=document.documentElement;
    root.dataset.theme=selected.style;root.dataset.mode=resolvedMode();
    const meta=document.querySelector('meta[name="theme-color"]');
    const world=worlds.find(w=>w[0]===selected.style);
    if(meta)meta.setAttribute('content',world?world[resolvedMode()==='dark'?4:3]:resolvedMode()==='dark'?'#0c1d29':selected.style==='fluent'?'#3d3974':'#156193');
    document.querySelectorAll('[data-theme-choice]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.themeChoice===selected.style)));
    document.querySelectorAll('input[name="theme-mode"]').forEach(r=>r.checked=(r.value===selected.mode));
    const names={frutiger:'Frutiger Oasis',fluent:'Fluent Aurora',aero:'Aero Coast',...Object.fromEntries(worlds.map(w=>[w[0],w[1]]))};
    const sound=document.getElementById('theme-click-sound');
    if(sound)sound.checked=selected.clickSound;
    const text=document.getElementById('theme-current-label');
    if(text)text.textContent=names[selected.style]+' · '+(selected.mode==='system'?'跟随系统':selected.mode==='dark'?'夜间':'日间');
  }
  const chimes={
 frutiger:[[960,.033,0,.19],[1440,.012,.014,.24],[2160,.005,.03,.16]],
 fluent:[[523,.027,0,.29],[785,.010,.025,.34],[1046,.005,.05,.36]],
 aero:[[740,.033,0,.22],[1110,.012,.018,.27],[1665,.005,.04,.29]],
 'ancient-forest':[[680,.036,0,.20],[1020,.015,.012,.24],[1560,.005,.025,.17]],
 'volcanic-lava':[[220,.035,0,.16],[440,.012,.01,.13],[660,.007,.023,.12]],
 'golden-autumn':[[523,.036,0,.20],[784,.013,.012,.27],[1046,.006,.024,.22]],
 'lunar-surface':[[360,.032,0,.20],[720,.010,.02,.31],[1080,.005,.045,.26]],
 'christmas-eve':[[1046,.035,0,.24],[1568,.013,.008,.32],[2093,.006,.020,.28]],
 'starry-universe':[[440,.030,0,.24],[659,.013,.03,.38],[1318,.006,.07,.42]]
 };
  let audio, lastChime=-Infinity;
  function playChime(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!selected.clickSound||!Audio||window.LinguaImmersion?.isSpeaking()||performance.now()-lastChime<95)return;
    lastChime=performance.now();
    try{
      if(!audio||audio.state==='closed')audio=new Audio();
      const ctx=audio;
      const play=()=>{
        if(!selected.clickSound||ctx.state!=='running'||window.LinguaImmersion?.isSpeaking())return;
        const t=ctx.currentTime+.004;
        // Three soft sine partials: a glass ping with a quiet airy tail.
        for(const [hz,level,delay,tail] of (chimes[selected.style]||[[842,.042,0,.17],[1263,.014,.008,.22],[1941,.006,.015,.13]])){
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
      if(!e.isTrusted||!button||button.disabled||(button.matches('[data-speak],[data-pronounce],[data-tts],[data-audio],#immersion-quick-audio')||button.closest('#ld-pronunciation-lab')))return;
      playChime();
    });
    open.addEventListener('click',()=>modal.showModal());
    document.getElementById('theme-close').addEventListener('click',()=>modal.close());
    document.getElementById('theme-done').addEventListener('click',()=>modal.close());
    modal.addEventListener('click',e=>{const button=e.target.closest('[data-theme-choice]');if(button&&styles.includes(button.dataset.themeChoice)){selected.style=button.dataset.themeChoice;save();}});
    modal.addEventListener('change',e=>{if(e.target.name==='theme-mode'&&modes.includes(e.target.value)){selected.mode=e.target.value;save();}});
    modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
    apply();
  }
  if(media){if(media.addEventListener)media.addEventListener('change',apply);else if(media.addListener)media.addListener(apply);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
  window.LinguaTheme={get:()=>({...selected}),set:(style,mode)=>{if(styles.includes(style))selected.style=style;if(modes.includes(mode))selected.mode=mode;save();}};
})();
