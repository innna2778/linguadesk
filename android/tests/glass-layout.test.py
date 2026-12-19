#!/usr/bin/env python3
"""Browser regression for the exact generated Android CSS, if Chrome is installed.
All fixture content is synthetic; no app store, OAuth, or network is accessed."""
from pathlib import Path
import sys, shutil, subprocess, re, tempfile, json
web=Path(sys.argv[1]).resolve()/"www"
css=web/"release-166/css"
source=(web/"index.html").read_text()
links=re.findall(r'<link[^>]+rel="stylesheet"[^>]*>',source)
links=[re.sub(r'href="([^"]+)"',lambda m:'href="'+(web/m[1].split("?")[0]).as_uri()+'"',link) for link in links]
assert any("fixed-wallpaper-234.css" in l for l in links)
chrome=next((shutil.which(x) for x in ("google-chrome","google-chrome-stable","chromium","chromium-browser") if shutil.which(x)),None)
if not chrome:
    print("SKIP browser regression: no Chrome executable; static bundle and draw-engine tests still required")
    sys.exit(0)
script=r"""
const themes=['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe'];
const root=document.documentElement; const failures=[];let count=0;
for(const theme of themes)for(const mode of ['light','dark']){
 root.dataset.theme=theme;root.dataset.mode=mode;root.dataset.classicPhoto='ready';
 for(const managed of [false,true]){
  if(managed){root.dataset.managedWallpaper=theme+'/'+mode;root.style.setProperty('--ld-wall-image','url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1uoAAAAASUVORK5CYII=")')}
  else{delete root.dataset.managedWallpaper;root.style.removeProperty('--ld-wall-image')}
  const bg=getComputedStyle(document.body,'::before'),q=s=>getComputedStyle(document.querySelector(s)),conditions=[
    ['one full-viewport background',bg.backgroundImage.startsWith('url(')&&bg.backgroundSize==='cover'&&bg.position==='fixed'],
    ['no rail artwork',q('.sidebar').backgroundImage==='none'&&q('.sidebar').backdropFilter.includes('blur')],
    ['no hero artwork',q('.hero').backgroundImage==='none'&&q('.hero').backdropFilter.includes('blur')],
    ['lower pigment',q('.stat').getPropertyValue('--gr-panel').includes(mode==='light'?'65%':'68%')],
    ['frosted stat and topbar',q('.stat').backdropFilter.includes('blur')&&q('.topbar').backdropFilter.includes('blur')]
  ];
  for(const [name,ok] of conditions)if(!ok)failures.push(theme+'/'+mode+'/'+managed+': '+name);
  count++;
 }
}
document.getElementById('result').textContent=failures.length?'FAIL '+failures.join('; '):'PASS '+count;
"""
fixture='''<!doctype html><html data-theme="frutiger" data-mode="light"><head><meta charset="utf-8">'''+''.join(links)+'''</head><body><div class="shell" data-rail="expanded"><aside class="sidebar">LinguaDesk</aside><main><header class="topbar">设置</header><div class="content"><section class="hero">学习台</section><div class="stat">57</div><div class="lesson-card">课程</div></div></main></div><pre id="result">WAIT</pre><script>'''+script+'</script></body></html>'
with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp)/"visual-check.html";p.write_text(fixture)
    for dims in ("390,844","860,1000","1150,700"):
        cmd=[chrome,"--headless", "--no-sandbox","--disable-gpu","--no-first-run","--disable-background-networking","--allow-file-access-from-files","--window-size="+dims,"--user-data-dir="+tmp+"/profile","--dump-dom",p.as_uri()]
        proc=subprocess.run(cmd,capture_output=True,text=True,timeout=45)
        assert proc.returncode==0,proc.stderr[-1800:]
        match=re.search(r'<pre id="result">(.*?)</pre>',proc.stdout,re.S)
        assert match and match[1]=="PASS 36",(dims,match[1] if match else proc.stdout[-400:])
        print("PASS:",dims,match[1],"theme/mode/live-wallpaper checks")
