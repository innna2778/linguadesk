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
  let progress = 0, animation = 0, gesture = null, suppressClickUntil = 0, distance=0, committed=0;
  const main=shell.querySelector("main");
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
    const narrow=probe.getBoundingClientRect().width;
    probe.style.width='var(--rail-expanded-width)';
    return Math.max(1,probe.getBoundingClientRect().width-narrow);
  }
  function updateProgress(value) {
    progress=clamp(value);
    sidebar.style.setProperty('--ld-drawer-progress',String(progress));
    scrim.style.setProperty('--ld-drawer-progress',String(progress));
    main?.style.setProperty('--ld-main-shift',((progress-committed)*distance)+'px');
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
    animation=0;delete shell.dataset.railMoving;
  }
  function settle(open, instant=false) {
    stopAnimation();
    const target=open?1:0,start=progress,delta=target-start;distance=travel();
    if(instant||reduced.matches||Math.abs(delta)<.002){updateProgress(target);commit();return}
    shell.dataset.railMoving='true';
    const duration=150+Math.abs(delta)*125;
    let started=null;
    const tick=now=>{
      if(started===null)started=now;
      const t=clamp((now-started)/duration);
      updateProgress(start+delta*(1-Math.pow(1-t,3)));
      if(t<1)animation=requestAnimationFrame(tick);
      else {animation=0;delete shell.dataset.railMoving;updateProgress(target);commit()}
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
  renderState();updateProgress(expanded()?1:0);commit();toggle.hidden=false;
})();
