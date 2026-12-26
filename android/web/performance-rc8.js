(()=>{'use strict';
 const root=document.documentElement;
 function setup(){
  const hud=document.createElement('output');hud.id='ld-perf-hud';hud.hidden=true;hud.setAttribute('aria-hidden','true');document.body.append(hud);
  let raf=0,prev=0,started=0,samples=[],hardware='—';
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;prev=started=0;samples=[];hud.hidden=true}
  function step(now){
   if(prev){samples.push(now-prev)}
   prev=now;if(!started)started=now;
   if(now-started>=1000&&samples.length){
    const sorted=[...samples].sort((a,b)=>a-b),mean=samples.reduce((a,b)=>a+b,0)/samples.length;
    hud.textContent=(1000/mean).toFixed(1)+' FPS (rAF)\nP95 '+sorted[Math.ceil(sorted.length*.95)-1].toFixed(1)+' ms · '+samples.filter(x=>x>25).length+' >25ms\n硬件加速 '+hardware+' · JS 堆 '+(performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576)+' MiB':'不可用')+'\nDOM '+document.getElementsByTagName('*').length+' · 像素比 '+devicePixelRatio;
    samples=[];started=now;
   }
   raf=requestAnimationFrame(step)
  }
  const on=document.getElementById('ld-perf-on');
  function update(){stop();if(on?.checked&&!document.hidden){hud.hidden=false;hud.textContent='测量中…';raf=requestAnimationFrame(step);import('./native-bridge.js').then(m=>m.nativeRpc('hardwareStatus')).then(v=>hardware=v.accelerated?'是':'否').catch(()=>hardware='未知')}}
  on?.addEventListener('change',update);document.addEventListener('visibilitychange',update);
  for(const [id,key] of [['ld-perf-blur','ldPerfBlur'],['ld-perf-particles','ldPerfParticles'],['ld-perf-wallpaper','ldPerfWallpaper'],['ld-perf-transition','ldPerfTransition']]){
   const el=document.getElementById(id);el?.addEventListener('change',()=>{if(el.checked)root.dataset[key]='off';else delete root.dataset[key];if(key==='ldPerfParticles')document.dispatchEvent(new Event('ld-perf-effects'));if(key==='ldPerfTransition')document.dispatchEvent(new Event('ld-perf-layout-transition'))})
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup()
})();
