#!/usr/bin/env python3
"""Real Chromium regression for RC19 glass settings, generated web assets only."""
import functools
import http.server
from pathlib import Path
import re
import shutil
import sys
import tempfile
import threading
from playwright.sync_api import sync_playwright

web=Path(sys.argv[1]).resolve()/"www"
html=(web/"index.html").read_text()
assert html.count('id="ld-glass-settings"')==1
assert html.count('glass-custom-rc19.js')==1
assert html.count('glass-custom-rc19.css')==1
glass=re.search(r'<fieldset id="ld-glass-settings".*?</fieldset>',html,re.S).group()
links=re.findall(r'<link[^>]+rel="stylesheet"[^>]*>',html)
chrome=next((shutil.which(x) for x in ('google-chrome','google-chrome-stable','chromium','chromium-browser') if shutil.which(x)),None)
if not chrome:
    raise RuntimeError("Chrome required for glass customization regression")
fixture='''<!doctype html><html data-theme="frutiger" data-mode="light"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">'''+''.join(links)+'''
<script type="module" src="release-166/js/glass-custom-rc19.js"></script></head><body>
<div class="shell" data-rail="expanded"><aside class="sidebar"><button class="navitem">Home</button></aside><main>
<header class="topbar">Settings</header><div class="content"><section class="hero">Home</section><div class="stat">57</div>
<div class="lessonview ldr-active" data-reader-mode="paged"><div class="ldr-toolbar">Toolbar</div><div class="ldr-pages">
<div class="ldr-deck"><section class="ldr-page"><h2 class="chapter">今日表达</h2><div class="panel"><div class="vocab">日本語</div></div></section></div></div><footer class="ldr-footer">Footer</footer></div></div></main></div>'''+glass+'''</body></html>'''
class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=='/test-glass':
            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(fixture.encode());return
        super().do_GET()
    def log_message(self,*args):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(web))) as server:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=chrome,args=['--no-sandbox','--disable-background-networking'])
        page=browser.new_page(viewport={'width':860,'height':1000})
        page.goto(f'http://127.0.0.1:{server.server_port}/test-glass',wait_until='domcontentloaded')
        assert '日间' in page.locator('#ld-glass-scope').inner_text()
        assert page.locator('html').get_attribute('data-ld-glass') is None
        base=page.locator('.stat').evaluate('(e)=>getComputedStyle(e).background')
        def edit(id,value):
            page.locator('#'+id).evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))}',value)
        edit('ld-glass-color','#4488cc');edit('ld-glass-transparency','42');edit('ld-glass-blur','8')
        page.wait_for_function("document.documentElement.dataset.ldGlass==='custom'")
        page.wait_for_function("document.querySelector('#ld-glass-blur-value').textContent==='8 px'")
        for selector in ('.sidebar','.hero','.topbar','.stat','.vocab','.panel','.ldr-toolbar','.ldr-pages','.ldr-footer','.ld-glass-sample'):
            result=page.locator(selector).evaluate('(e)=>{const s=getComputedStyle(e);return [s.backgroundColor,s.backdropFilter]}')
            assert result==['rgba(68, 136, 204, 0.58)','blur(8px)'],(selector,result)
        assert page.locator('#ld-glass-transparency-value').inner_text()=='42%'
        # RC20 regression: an ordinary vertical layout must never become a
        # square glass sheet, even with a custom fill/frost or accessibility setting.
        def reader_mode(mode):
            page.locator('.ldr-active').evaluate("(e,mode)=>e.dataset.readerMode=mode",mode)
        def surface(selector):
            return page.locator(selector).evaluate('(e)=>{const s=getComputedStyle(e);return [s.backgroundColor,s.backgroundImage,s.backdropFilter]}')
        def assert_clear_vertical():
            reader_mode('vertical')
            for selector in ('.ldr-pages','.ldr-deck','.ldr-page'):
                assert surface(selector)==['rgba(0, 0, 0, 0)','none','none'],(selector,surface(selector))
        assert_clear_vertical()
        for selector in ('.vocab','.panel','.ldr-toolbar'):
            bg,_,blur=surface(selector)
            assert (bg,blur)==('rgba(68, 136, 204, 0.58)','blur(8px)'),(selector,bg,blur)
        reader_mode('paged')
        assert surface('.ldr-pages')[0]=='rgba(68, 136, 204, 0.58)'
        assert surface('.ldr-pages')[2]=='blur(8px)'
        for width in (390,860,1300):
            page.set_viewport_size({'width':width,'height':900})
            assert_clear_vertical()
        # Accessibility CSS is a separate !important cascade and must also
        # exclude the transparent layout host.
        cdp=page.context.new_cdp_session(page)
        cdp.send('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-reduced-transparency','value':'reduce'}]})
        assert page.evaluate("matchMedia('(prefers-reduced-transparency: reduce)').matches")
        assert_clear_vertical()
        assert surface('.vocab')[0]=='rgb(68, 136, 204)'
        assert surface('.vocab')[2]=='none'
        reader_mode('paged')
        assert surface('.ldr-pages')[0]=='rgb(68, 136, 204)'
        cdp.send('Emulation.setEmulatedMedia',{'features':[]})
        page.set_viewport_size({'width':860,'height':1000})
        reader_mode('paged')
        print('PASS RC20: vertical host/deck/page clear, custom cards retained, paged restored, mobile/tablet/wide and reduced transparency')
        # All custom settings survive reload, and the light and dark modes are independent.
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function("document.documentElement.dataset.ldGlass==='custom'")
        assert page.locator('#ld-glass-color').input_value()=='#4488cc'
        page.evaluate("document.documentElement.dataset.mode='dark'")
        page.wait_for_function("document.documentElement.dataset.ldGlass===undefined")
        assert page.locator('#ld-glass-transparency').input_value()=='32'
        edit('ld-glass-color','#101010');edit('ld-glass-transparency','100');edit('ld-glass-blur','0')
        page.wait_for_function("getComputedStyle(document.querySelector('.stat')).backdropFilter==='blur(0px)'")
        assert page.locator('.stat').evaluate('(e)=>getComputedStyle(e).backgroundColor') in ('rgba(0, 0, 0, 0)','rgba(16, 16, 16, 0)')
        page.evaluate("document.documentElement.dataset.mode='light'")
        page.wait_for_function("document.querySelector('#ld-glass-color').value==='#4488cc'")
        page.evaluate("document.documentElement.dataset.ldPerfBlur='off'")
        assert page.locator('.sidebar').evaluate('(e)=>getComputedStyle(e).backdropFilter')=='none'
        assert page.locator('.panel').evaluate('(e)=>getComputedStyle(e).backdropFilter')=='none'
        page.evaluate("delete document.documentElement.dataset.ldPerfBlur")
        page.locator('#ld-glass-enable').uncheck()
        page.wait_for_function("document.documentElement.dataset.ldGlass===undefined")
        assert page.locator('.stat').evaluate('(e)=>getComputedStyle(e).background')==base
        page.locator('#ld-glass-enable').check()
        page.wait_for_function("document.documentElement.dataset.ldGlass==='custom'")
        page.locator('#ld-glass-reset').click()
        page.wait_for_function("document.documentElement.dataset.ldGlass===undefined")
        assert page.locator('.stat').evaluate('(e)=>getComputedStyle(e).background')==base
        # Visit all 20 mode/theme combinations; absent profiles must be untouched.
        for theme in ['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple']:
            for mode in ['light','dark']:
                page.evaluate("([theme,mode])=>{document.documentElement.dataset.theme=theme;document.documentElement.dataset.mode=mode}",[theme,mode])
                page.wait_for_function("document.querySelector('#ld-glass-scope').textContent.endsWith(document.documentElement.dataset.mode==='dark'?'夜间（独立保存）':'日间（独立保存）')")
                if theme=='frutiger' and mode=='dark':assert page.locator('#ld-glass-color').input_value()=='#101010'
                else:assert page.locator('html').get_attribute('data-ld-glass') is None,(theme,mode)
                assert_clear_vertical()
                reader_mode('paged')
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_function("document.querySelector('#ld-glass-blur').value==='10'")
        # Persisted values are clamped and arbitrary strings cannot enter CSS.
        page.evaluate("localStorage.setItem('linguadesk-android-glass-v1',JSON.stringify({'frutiger/light':{enabled:true,color:'#112233',transparency:-200,blur:999},'aero/light':{enabled:true,color:'bad'}}))")
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function("document.documentElement.dataset.ldGlass==='custom'")
        assert page.locator('#ld-glass-transparency').input_value()=='0'
        assert page.locator('#ld-glass-blur').input_value()=='30'
        print("PASS RC19: ten real rendered surfaces, all 20 profiles, persistence/reset, limits, mobile, diagnostic override")
        browser.close()
    server.shutdown()
