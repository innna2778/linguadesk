"""Real Chromium contract for the lookup dialog, voice dialog and review controls."""
from pathlib import Path
import re, shutil, sys
from playwright.sync_api import sync_playwright

root=Path(sys.argv[1])/'www'
links='\n'.join(re.findall(r'<link[^>]+\.css[^>]*>',(root/'index.html').read_text()))
fixture=root/'theme-glass-rc34.html'
fixture.write_text('<!doctype html><html><head><meta charset="utf-8">'+links+'</head><body><div class="panel">课程</div><button class="btn">参考按钮</button><dialog id="ld-lookup"><input value="搜索"><select><option>课程</option></select><article>正文 <mark>搜索</mark><button class="lk-primary">定位原文</button></article></dialog><dialog id="voice-dialog">语音设置<select><option>语音</option></select></dialog><div class="ld3"><div class="ld3-grades"><button>复习</button></div></div><dialog id="ld-atlas"><section class="s5-pan">星图</section></dialog></body></html>',encoding='utf-8')
themes=['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple']
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox','--allow-file-access-from-files'])
        page=browser.new_page(viewport={'width':420,'height':900})
        page.goto(fixture.as_uri())
        page.evaluate("document.querySelector('#ld-lookup').showModal()")
        colors={}
        for theme in themes:
            for mode in ['light','dark']:
                state=page.evaluate("""([t,m])=>{
                    const root=document.documentElement;root.dataset.theme=t;root.dataset.mode=m;
                    const cs=s=>getComputedStyle(document.querySelector(s));
                    const color=s=>cs(s).color;
                    const bg=s=>cs(s).backgroundColor;
                    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
                    const rgba=s=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=s;ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data)};
                    return {dialog:rgba(bg('#ld-lookup')),text:color('#ld-lookup'),panel:color('.panel'),primary:rgba(bg('#ld-lookup .lk-primary')),reference:rgba(bg('.btn')),blur:cs('#ld-lookup').backdropFilter,voice:color('#voice-dialog'),review:color('.ld3-grades button'),sky:cs('.s5-pan').getPropertyValue('--sky').trim()};
                }""",[theme,mode])
                assert 100<state['dialog'][3]<245,(theme,mode,state)
                assert state['text']==state['panel']==state['voice']==state['review'],(theme,mode,state)
                assert state['primary']==state['reference'],(theme,mode,state)
                assert state['blur']!='none',(theme,mode,state)
                colors[theme,mode]=state['dialog']
                if theme=='holy-light-temple': assert state['sky']==('#233954' if mode=='light' else '#101a36'),state
        assert len({tuple(v) for v in colors.values()})>=16,colors
        page.evaluate("""()=>{const r=document.documentElement;r.dataset.ldGlass='custom';r.style.setProperty('--ld-user-rgb','68 136 204');r.style.setProperty('--ld-user-alpha','.58');r.style.setProperty('--ld-user-blur','8px');r.style.setProperty('--ld-user-ink','#ffffff')}""")
        custom=page.locator('#ld-lookup').evaluate("(e)=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).backdropFilter,getComputedStyle(e).color]")
        assert custom==['rgba(68, 136, 204, 0.58)','blur(8px)','rgb(255, 255, 255)'],custom
        page.evaluate("document.documentElement.dataset.ldPerfBlur='off'")
        assert page.locator('#ld-lookup').evaluate("(e)=>getComputedStyle(e).backdropFilter")=='none'
        page.evaluate("delete document.documentElement.dataset.ldPerfBlur")
        page.context.new_cdp_session(page).send('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-reduced-transparency','value':'reduce'}]})
        assert page.locator('#ld-lookup').evaluate("(e)=>getComputedStyle(e).backdropFilter")=='none'
        browser.close()
    print('PASS RC34: 20 theme/mode lookup glass, voice and review routes; custom tint, frost and accessibility controls')
finally:
    fixture.unlink(missing_ok=True)
