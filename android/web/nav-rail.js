(() => {
  const shell = document.querySelector('.shell');
  const toggle = document.getElementById('sidebar-toggle');
  const sidebar = document.getElementById('learning-sidebar');
  const nav = document.getElementById('nav');
  const scrim = document.getElementById('sidebar-scrim');
  if (!shell || !toggle || !sidebar || !nav || !scrim) return;

  const small = matchMedia('(max-width: 700px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'linguadesk_sidebar_compact_v1';
  let compact = false, openedOnSmall = false;
  let progress = 0, animation = 0, gesture = null, suppressClickUntil = 0, distance=0, committed=0, railNarrow=62;
  const main=shell.querySelector("main");
  // A fixed, non-interactive sheet outside the moving/reflowing grid. Only its
  // opacity and translate3d are animated. No DOM snapshots or animated filters.
  const veil=document.createElement('div');
  veil.id='ld-layout-veil';veil.hidden=true;veil.setAttribute('aria-hidden','true');
  veil.setAttribute('inert',''); document.body.append(veil);
  const canVeil=()=>!!main&&!small.matches&&!reduced.matches&&!document.hidden&&
    document.documentElement.dataset.ldPerfTransition!=='off'&&!blocked();
  let veilMotion=null;
  function stopVeilMotion(){
    if(veilMotion){try{veilMotion.cancel()}catch{}veilMotion=null}
  }
  function hideVeil(){
    stopVeilMotion();veil.hidden=true;veil.style.opacity='0';veil.style.transform='translate3d(0,0,0)';
    delete veil.dataset.phase;delete shell.dataset.layoutVeil;
  }
  function coverVeil(amount,remaining,target){
    if(veil.hidden){
      veil.hidden=false;veil.style.left=(railNarrow+target*distance)+'px';
      veil.dataset.phase='cover';shell.dataset.layoutVeil='true';
      // Start one compositor animation, rather than changing the veil's
      // opacity every drawer frame. The main animation still decides commit.
      if(veil.animate&&remaining>0){
        veilMotion=veil.animate([{opacity:.95*clamp(amount)},{opacity:.95}],
          {duration:remaining,easing:'ease-out',fill:'both'});
      }
    }
    if(!veilMotion)veil.style.opacity=String(.95*clamp(amount));
  }
  function revealVeil(){
    // Force the sheet to its covered endpoint atomically with the grid commit.
    stopVeilMotion();veil.style.opacity='.95';veil.style.transform='translate3d(0,0,0)';
    veil.dataset.phase='reveal';
    if(veil.animate){
      veilMotion=veil.animate([{transform:'translate3d(0,0,0)',opacity:.95},
        {transform:'translate3d(0,105%,0)',opacity:.4}],
        {duration:180,easing:'cubic-bezier(.22,.61,.36,1)',fill:'both'});
    }
    let begin=null;
    const frame=now=>{
      if(begin===null)begin=now;
      if(!canVeil()){animation=0;hideVeil();return}
      const t=clamp((now-begin)/180);
      // Only older engines fall back to per-frame style writes. Modern
      // Android WebView uses the compositor and performs cleanup only here.
      if(!veilMotion){
        veil.style.transform='translate3d(0,'+(105*(1-Math.pow(1-t,2.2)))+'%,0)';
        veil.style.opacity=String(.95*(1-t*.55));
      }
      if(t<1)animation=requestAnimationFrame(frame);
      else{animation=0;hideVeil()}
    };
    animation=requestAnimationFrame(frame);
  }
  try { compact = localStorage.getItem(key) === '1'; } catch { /* optional local preference */ }
  const clamp = v => Math.max(0, Math.min(1, v));
  const expanded = () => small.matches ? openedOnSmall : !compact;
  const blocked = () => document.documentElement.dataset.immersionFocus === 'on' || !!document.querySelector('dialog[open]');

  // Resolve CSS lengths, including safe-area and responsive widths, without
  // changing the real panel or causing a one-frame jump at gesture start.
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText='position:absolute;height:0;visibility:hidden;pointer-events:none;box-sizing:border-box';
  shell.append(probe);
  function travel() {
    probe.style.width='var(--rail-width)';
    const narrow=railNarrow=probe.getBoundingClientRect().width;
    probe.style.width='var(--rail-expanded-width)';
    return Math.max(1,probe.getBoundingClientRect().width-narrow);
  }
  function updateProgress(value) {
    progress=clamp(value);
    sidebar.style.setProperty('--ld-drawer-progress',String(progress));
    scrim.style.setProperty('--ld-drawer-progress',String(progress));
    if(!small.matches)main?.style.setProperty('--ld-main-shift',((progress-committed)*distance)+'px');
    scrim.hidden=!(small.matches && progress>0.001);
  }
  function renderState() {
    const open=expanded();
    
    toggle.setAttribute('aria-expanded',String(open));
    const label=open?'收起导航栏':'展开导航栏';
    toggle.setAttribute('aria-label',label);toggle.title=label;
  }
  function commit(){committed=progress; shell.dataset.rail=committed>=.5?"expanded":"compact";main?.style.removeProperty("--ld-main-shift");}
  function stopAnimation() {
    if(animation)cancelAnimationFrame(animation);
    animation=0;delete shell.dataset.railMoving;hideVeil();
  }
  function settle(open, instant=false) {
    stopAnimation();
    const target=open?1:0,start=progress,delta=target-start;distance=travel();
    // Only conceal a genuine desktop layout commit; canceled drags, compact
    // phone overlays and system reduced-motion changes never flash a sheet.
    const transition=!instant&&target!==committed&&canVeil();
    if(instant||reduced.matches||(!transition&&Math.abs(delta)<.002)){updateProgress(target);commit();return}
    shell.dataset.railMoving='true';
    const duration=Math.abs(delta)<.002?90:150+Math.abs(delta)*125;
    let started=null;
    const tick=now=>{
      if(started===null)started=now;
      const elapsed=now-started,t=clamp(elapsed/duration);
      updateProgress(start+delta*(1-Math.pow(1-t,3)));
      // Fade the tinted sheet into the final 90 ms of the existing motion,
      // so there is no additional wait before the single layout commit.
      if(transition&&canVeil()&&elapsed>=duration-90){
        const phase=clamp((elapsed-duration+90)/90);
        coverVeil(phase*phase*(3-2*phase),Math.max(0,duration-elapsed),target);
      }else if(!veil.hidden)hideVeil();
      if(t<1)animation=requestAnimationFrame(tick);
      else {
        animation=0;
        updateProgress(target);
        if(!veil.hidden){stopVeilMotion();veil.style.opacity=".95"}
        commit();delete shell.dataset.railMoving;
        if(!veil.hidden&&canVeil())revealVeil();else hideVeil();
      }
    };
    animation=requestAnimationFrame(tick);
  }
  function setOpen(open,instant=false) {
    if(small.matches)openedOnSmall=open;
    else {compact=!open;try{localStorage.setItem(key,compact?'1':'0')}catch{}}
    renderState();settle(open,instant);
  }
  function closeSmall(restoreFocus=false) {
    if(!small.matches||!openedOnSmall)return;
    cancelGesture(false);setOpen(false);
    if(restoreFocus)toggle.focus({preventScroll:true});
  }
  function releaseCapture(g) {
    try { if(g?.owner.hasPointerCapture(g.id))g.owner.releasePointerCapture(g.id) } catch {}
  }
  function cancelGesture(restore=true) {
    const g=gesture;gesture=null;
    if(!g)return;
    delete shell.dataset.railDragging;
    releaseCapture(g);
    if(g.active){suppressClickUntil=performance.now()+450;if(restore)settle(expanded())}
  }
  function pointerDown(e) {
    if(gesture){if(gesture.id!==e.pointerId)cancelGesture();return}
    if(blocked()||!e.isPrimary||e.button!==0||!['touch','pen'].includes(e.pointerType))return;
    if(e.target.closest?.('input,textarea,select,a,[contenteditable]'))return;
    gesture={id:e.pointerId,owner:e.currentTarget,x:e.clientX,y:e.clientY,active:false,samples:[{x:e.clientX,t:e.timeStamp}]};
  }
  function pointerMove(e) {
    const g=gesture;if(!g||e.pointerId!==g.id)return;
    if(blocked()){cancelGesture();return}
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.active){
      if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)*1.25){cancelGesture(false);return}
      if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.4)return;
      if((progress<=.001&&dx<0)||(progress>=.999&&dx>0)){cancelGesture(false);return}
      stopAnimation();g.active=true;g.start=progress;g.travel=distance=travel();
      shell.dataset.railDragging='true';
      try{g.owner.setPointerCapture(e.pointerId)}catch{}
    }
    if(e.cancelable)e.preventDefault();
    updateProgress(g.start+dx/g.travel);
    g.samples.push({x:e.clientX,t:e.timeStamp});
    g.samples=g.samples.filter(s=>e.timeStamp-s.t<=130).slice(-8);
  }
  function pointerUp(e) {
    const g=gesture;if(!g||e.pointerId!==g.id)return;
    gesture=null;delete shell.dataset.railDragging;releaseCapture(g);
    if(!g.active)return;
    if(e.cancelable)e.preventDefault();
    suppressClickUntil=performance.now()+450;
    const dx=e.clientX-g.x;
    updateProgress(g.start+dx/g.travel);
    const s=g.samples[0],dt=e.timeStamp-(s?.t??e.timeStamp);
    const speed=dt>0&&dt<=160?(e.clientX-s.x)/dt:0;
    const open=Math.abs(dx)>=20&&Math.abs(speed)>.48?speed>0:progress>=.5;
    setOpen(open);
  }
  function pointerCancel(e){if(e.type==='lostpointercapture'&&e.target!==gesture?.owner)return;if(gesture?.id===e.pointerId)cancelGesture()}
  for(const owner of [sidebar,scrim]){
    owner.addEventListener('pointerdown',pointerDown);
    owner.addEventListener('lostpointercapture',pointerCancel);
  }
  window.addEventListener('pointermove',pointerMove,{passive:false});
  window.addEventListener('pointerup',pointerUp,{passive:false});
  window.addEventListener('pointercancel',pointerCancel);
  // Do not turn a horizontal drag starting on a nav button into navigation.
  document.addEventListener('pointerdown',e=>{suppressClickUntil=0;if(gesture&&gesture.id!==e.pointerId)cancelGesture()},true);
  document.addEventListener('click',e=>{
    if(e.detail!==0&&performance.now()<suppressClickUntil){
      e.preventDefault();e.stopImmediatePropagation();suppressClickUntil=0;
    }
  },true);
  toggle.addEventListener('click',()=>{cancelGesture(false);setOpen(!expanded())});
  nav.addEventListener('click',e=>{if(e.target.closest('button[data-page]'))closeSmall()});
  scrim.addEventListener('click',()=>closeSmall(true));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){cancelGesture();closeSmall(!document.querySelector('dialog[open]'))}});
  sidebar.addEventListener('focusout',e=>{if(!gesture?.active&&e.relatedTarget&&!sidebar.contains(e.relatedTarget))closeSmall()});
  small.addEventListener('change',()=>{cancelGesture(false);openedOnSmall=false;renderState();settle(expanded(),true)});
  let viewportWidth=innerWidth;
  window.addEventListener('resize',()=>{if(viewportWidth!==innerWidth){viewportWidth=innerWidth;cancelGesture(false);settle(expanded(),true)}},{passive:true});
  new MutationObserver(()=>{if(blocked()){cancelGesture(false);settle(expanded(),true)}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-immersion-focus']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelGesture(false);settle(expanded(),true)}});
  reduced.addEventListener('change',()=>{if(reduced.matches){cancelGesture(false);settle(expanded(),true)}});
  document.addEventListener('ld-perf-layout-transition',()=>{if(!canVeil())hideVeil()});
  renderState();updateProgress(expanded()?1:0);commit();toggle.hidden=false;
})();
