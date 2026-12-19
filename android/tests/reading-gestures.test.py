#!/usr/bin/env python3
"""Run real CSS/DOM regression in headless Chrome, without a real account.
Synthetic PointerEvents exercise the actual production handlers; animation
frames are advanced deterministically and actual layout is measured."""
from pathlib import Path
import sys, shutil, subprocess, re, tempfile
web=Path(sys.argv[1]).resolve()/"www"
source=(web/"index.html").read_text()
links=re.findall(r'<link[^>]+rel="stylesheet"[^>]*>',source)
links=[re.sub(r'href="([^"]+)"',lambda m:'href="'+(web/m[1].split("?")[0]).as_uri()+'"',x) for x in links]
chrome=next((shutil.which(x) for x in ("google-chrome","google-chrome-stable","chromium","chromium-browser") if shutil.which(x)),None)
if not chrome:
 print("SKIP browser gestures: browser unavailable");sys.exit(0)
nav=(web/"release-166/js/nav-rail.js").read_text()
reader=(web/"release-166/js/dual-reader-234.js").read_text().replace("export function ","function ")
setup=r"""
let frames=new Map(),sequence=0,clock=performance.now();
window.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence};
window.cancelAnimationFrame=id=>frames.delete(id);
function step(){clock+=17;const callbacks=[...frames.values()];frames.clear();for(const f of callbacks)f(clock)}
function flush(){for(let i=0;i<40&&frames.size;i++)step()}
try{localStorage.setItem('linguadesk_sidebar_compact_v1','1');localStorage.setItem('ld-reader-mode-v1','"paged"');localStorage.removeItem('ld-reader-position-v1')}catch{}
"""
tests=r"""
const shell=document.querySelector('.shell'),side=document.querySelector('.sidebar'),navBtn=document.querySelector('#nav button');
const toggle=document.querySelector('#sidebar-toggle'),scrim=document.querySelector('#sidebar-scrim'),main=document.querySelector('main');
const result=document.querySelector('#result');
let checks=0,counter=0,stamp=0;
function ok(v,desc){if(!v)throw Error(desc);checks++}
function width(el){
 const w=el.getBoundingClientRect().width;
 if(el!==side)return w;
 const clip=getComputedStyle(el).clipPath;
 if(clip.startsWith('inset(')){const offset=clip.match(/-?[\d.]+px/g);if(offset?.length===2)return w-parseFloat(offset[1]);if(offset?.length===4)return w-parseFloat(offset[1])-parseFloat(offset[3]);}
 return w;
}
function event(node,type,x,y,ptr=++counter,ms=250){
 stamp+=ms;const e=new PointerEvent(type,{pointerId:ptr,pointerType:'touch',isPrimary:true,button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true});
 Object.defineProperty(e,'timeStamp',{value:stamp});node.dispatchEvent(e);return e;
}
function swipe(node,dx,dy=0,stop='pointerup'){
 const id=++counter;event(node,'pointerdown',35,180,id);event(node,'pointermove',35+dx,180+dy,id);event(node,stop,35+dx,180+dy,id);flush();
}
function near(x,y){return Math.abs(x-y)<2.1}
try{
 const small=matchMedia('(max-width:700px)').matches;
 const start=width(side),contentWidth=width(main);
 ok(shell.dataset.rail==='compact','initial compact');
 let id=++counter;event(navBtn,'pointerdown',35,180,id);event(navBtn,'pointermove',75,180,id);
 ok(near(width(side),start+40),'drawer follows 40px drag');ok(near(width(main),contentWidth),'main width stays fixed during drag');
 event(navBtn,'pointermove',145,180,id);ok(near(width(side),start+110),'drawer follows second move');
 let clicks=0;navBtn.addEventListener('click',()=>clicks++);
 event(navBtn,'pointerup',165,180,id);navBtn.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));flush();
 ok(clicks===0,'drag does not click navigation');
 ok(shell.dataset.rail==='expanded','drawer opens on release');
 const opened=width(side);ok(opened>start+100,'expanded width');
 ok(small?near(width(main),contentWidth):width(main)<contentWidth-100,'phone overlay/wide push');
 ok(small?!scrim.hidden:scrim.hidden,'scrim only on phone');
 swipe(side,-25);ok(near(width(side),opened),'short swipe springs back');
 swipe(side,-120,0,'pointercancel');ok(near(width(side),opened),'cancel returns to original drawer');
 swipe(side,-145);ok(near(width(side),start)&&shell.dataset.rail==='compact','left closes');
 swipe(side,8,120);ok(near(width(side),start),'vertical scroll not captured');
 const veil=document.getElementById('ld-layout-veil');
 ok(!!veil&&veil.hidden&&getComputedStyle(veil).pointerEvents==='none','veil initially hidden and never intercepts input');
 toggle.click();
 let changed=0,previous=shell.dataset.rail,covered=false,visible=false;
 for(let i=0;i<40&&frames.size;i++){
   step();
   if(!veil.hidden)visible=true;
   if(previous!==shell.dataset.rail){changed++;previous=shell.dataset.rail;covered=!veil.hidden&&Number(veil.style.opacity)>=.9;}
   if(shell.dataset.rail==='compact')ok(near(width(main),contentWidth),'content width held until commit');
 }
 ok(shell.dataset.rail==='expanded','manual toggle works');
 ok(changed===1,'one layout commit only');
 ok(small?!visible:covered,'wide commit covered, narrow no veil');
 ok(veil.hidden&&!shell.hasAttribute('data-layout-veil'),'veil cleans up after reveal');
 if(small){scrim.click();flush()}else{toggle.click();flush()}
 ok(shell.dataset.rail==='compact'&&scrim.hidden,'manual close works');
 // Interrupt the settling animation and the reveal; final layout must match the
 // last requested state, with no persistent overlay or invisible click shield.
 toggle.click();for(let i=0;i<12;i++)step();toggle.click();flush();
 ok(shell.dataset.rail==='compact'&&veil.hidden,'rapid reversal settles without stale veil');
 toggle.click();for(let i=0;i<40&&shell.dataset.rail==='compact';i++)step();
 toggle.click();flush();ok(shell.dataset.rail==='compact'&&veil.hidden,'reveal interruption safe');
 document.documentElement.dataset.ldPerfTransition='off';toggle.click();
 visible=false;for(let i=0;i<40&&frames.size;i++){step();if(!veil.hidden)visible=true}
 ok(!visible&&shell.dataset.rail==='expanded','diagnostic off bypasses veil');
 toggle.click();flush();delete document.documentElement.dataset.ldPerfTransition;
 if(!small){
   const themes=['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe'];
   const palette=new Set();for(const theme of themes){document.documentElement.dataset.theme=theme;palette.add(getComputedStyle(veil).getPropertyValue('--ld-veil-accent').trim())}
   ok(palette.size===9,'nine theme-specific veil palette values');
   document.documentElement.dataset.theme='aero';
 }

 mountReader(document.querySelector('#lesson'),'gesture-fixture');flush();
 const host=document.querySelector('.ldr-pages'),deck=host.querySelector('.ldr-deck'),pages=[...deck.querySelectorAll('.ldr-page')];
 const current=()=>pages.findIndex(p=>p.dataset.readerPage==='current'&&!p.hidden);
 const w=width(deck);
 ok(pages.length===3&&current()===0,'three pages, initial first');
 ok(!pages[1].hidden&&pages[1].inert&&pages[1].getAttribute('aria-hidden')==='true'&&pages[2].hidden,'preload next, only neighbor');
 ok(near(width(pages[1]),width(pages[0])),'preloaded same width');
 const startX=pages[0].getBoundingClientRect().left;
 ok(near(pages[1].getBoundingClientRect().left-startX,w),'next offscreen');
 id=++counter;event(pages[0],'pointerdown',200,240,id);event(pages[0],'pointermove',200-w*.21,240,id);
 ok(near(pages[0].getBoundingClientRect().left,startX-w*.21),'page follows finger');
 ok(near(pages[1].getBoundingClientRect().left,startX+w*.79),'next page entering');
 ok(current()===0,'progress not committed while dragging');
 event(pages[0],'pointerup',200-w*.21,240,id);flush();
 ok(current()===0&&near(pages[0].getBoundingClientRect().left,startX),'short drag returns');
 id=++counter;event(pages[0],'pointerdown',220,240,id);event(pages[0],'pointermove',220-w*.58,240,id);event(pages[0],'pointerup',220-w*.58,240,id);flush();
 ok(current()===1&&!pages[0].hidden&&!pages[2].hidden&&pages[2].inert,'commit next, both neighbors ready');
 ok(JSON.parse(localStorage.getItem('ld-reader-position-v1'))['gesture-fixture'].index===1,'persist only committed page');
 id=++counter;event(pages[1],'pointerdown',180,240,id);event(pages[1],'pointermove',180+w*.48,240,id);event(pages[1],'pointercancel',180+w*.48,240,id);flush();
 ok(current()===1,'cancel keeps current page');
 id=++counter;event(pages[1],'pointerdown',180,240,id);event(pages[1],'pointermove',180+w*.55,240,id);event(pages[1],'pointerup',180+w*.55,240,id);flush();
 ok(current()===0,'right swipe previous');
 swipe(pages[0],w*.65);ok(current()===0,'boundary resistance no invalid page');
 swipe(pages[0],5,130);ok(current()===0,'vertical gesture unchanged');
 const input=pages[0].querySelector('input');ok(!!input,'original input retained');swipe(input,-w*.7);ok(current()===0,'interactive input not stolen');
 document.querySelectorAll('.ldr-turn')[1].click();flush();ok(current()===1,'next button animates');
 document.querySelectorAll('.ldr-tab')[2].click();flush();ok(current()===2,'page tab jump');
 document.querySelectorAll('.ldr-mode')[0].click();flush();
 ok(pages.every(p=>!p.hidden&&!p.inert)&&document.querySelector('.ldr-active').dataset.readerMode==='vertical','vertical mode unchanged');
 disposeReader();flush();
 result.textContent='PASS '+checks;
}catch(e){result.textContent='FAIL '+e.message+' after '+checks}
"""
fixture='''<!DOCTYPE html><html data-theme="aero" data-mode="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'''+''.join(links)+'''</head><body><div class="shell"><aside id="learning-sidebar" class="sidebar"><button id="sidebar-toggle">☰</button><div class="brand">LinguaDesk</div><nav id="nav"><button class="navitem" data-page="home"><span class="navicon">⌂</span><span class="nav-label">今日课程</span></button></nav><div class="asidefoot">本机</div></aside><div id="sidebar-scrim" class="sidebar-scrim" hidden></div><main><header class="topbar">设置</header><div class="content"><article id="lesson" class="lessonview"><h1>测试</h1><h2 class="chapter">01 · 第一页</h2><p>第一页示例文字</p><input aria-label="测试输入"><h2 class="chapter">02 · 第二页</h2><p>第二页示例文字</p><h2 class="chapter">03 · 第三页</h2><p>第三页示例文字</p></article></div></main></div><pre id="result">WAIT</pre><script>'''+setup+'\n'+nav+'\n'+reader+'\n'+tests+'</script></body></html>'
with tempfile.TemporaryDirectory() as tmp:
 p=Path(tmp)/'gestures.html';p.write_text(fixture)
 for dims in ("500,844","1100,760"):
  cmd=[chrome,"--headless","--no-sandbox","--disable-gpu","--no-first-run","--disable-background-networking","--allow-file-access-from-files","--window-size="+dims,"--user-data-dir="+tmp+"/profile","--dump-dom",p.as_uri()]
  proc=subprocess.run(cmd,capture_output=True,text=True,timeout=45)
  assert proc.returncode==0,proc.stderr[-1800:]
  match=re.search(r'<pre id="result">(.*?)</pre>',proc.stdout,re.S)
  assert match and match[1].startswith('PASS '),(dims,match[1] if match else proc.stdout[-500:])
  print("PASS:",dims,match[1],"drawer/reader gesture checks")
