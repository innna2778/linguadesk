from playwright.sync_api import sync_playwright
from pathlib import Path
import re, sys, shutil
p=Path(sys.argv[1])/'www'
index=(p/'index.html').read_text()
css='\n'.join(re.findall(r'<link[^>]+\.css[^>]*>',index))
fixture=p/'fixture.html'
fixture.write_text('<!doctype html><html><head>'+css+'</head><body><canvas id="immersion-canvas" width="420" height="900"></canvas><script src="release-166/js/theme-motion-rc12.js"></script><script src="release-166/js/oasis-night-rc11.js"></script><script src="release-166/js/night-effects-rc3.js"></script></body></html>')
themes=['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox','--allow-file-access-from-files'])
 page=b.new_page(viewport={'width':420,'height':900})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(fixture.as_uri())
 for theme in themes:
  for mode in ('light','dark'):
   r=page.evaluate('''async ([theme,mode])=>{const root=document.documentElement;root.dataset.theme=theme;root.dataset.mode=mode;const bg=getComputedStyle(document.body,'::before').backgroundImage;const img=new Image();img.src=bg.slice(5,-2);await img.decode();const c=document.querySelector('canvas'),p=c.getContext('2d');p.clearRect(0,0,c.width,c.height);if(theme==='aero')LinguaCoastEffects.draw(p,1100,420,900,mode==='dark');else if(theme==='frutiger'&&mode==='dark')LinguaOasisNightEffects.draw(p,1100,420,900);else LinguaThemeMotionRC12.draw(p,theme,1100,420,900,mode==='dark');const a=p.getImageData(0,0,420,900).data;let pixels=0;for(let i=3;i<a.length;i+=4)if(a[i]>0)pixels++;return {bg:img.src,w:img.naturalWidth,h:img.naturalHeight,pixels}}''',[theme,mode])
   assert r['bg'].startswith('file:') and min(r['w'],r['h'])>=720 and r['pixels']>0,(theme,mode,r)
   print(theme,mode,r['w'],r['h'],r['pixels'],flush=True)
 assert not errors,errors
 b.close()
print('PASS: 20/20 real Chromium wallpaper and effect render routes')
