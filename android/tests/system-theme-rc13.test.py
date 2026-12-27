"""Browser contract for the actual assembled theme script, real controls and CSS.
Native Configuration delivery is separately tested by Android unit tests.
This fixture never modifies course data or the real app entry."""
from pathlib import Path
import re, shutil, sys
from playwright.sync_api import sync_playwright

root=Path(sys.argv[1])/'www'
index=(root/'index.html').read_text(encoding='utf-8')
styles='\n'.join(re.findall(r'<link[^>]+\.css[^>]*>',index))
dialog=re.search(r'<dialog id="theme-dialog".*?</dialog>',index,re.S).group(0)
fixture=root/'system-theme-rc13-fixture.html'
fixture.write_text('<!doctype html><html><head><meta charset="utf-8"><meta name="theme-color" content=""><title>Theme contract</title>'+styles+'<script src="release-166/js/themes-231.js"></script></head><body><button id="theme-launcher">Theme</button><div id="reading-session">Preserve reading</div>'+dialog+'</body></html>',encoding='utf-8')

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox','--allow-file-access-from-files'])
        page=browser.new_page(viewport={'width':500,'height':900},color_scheme='light')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script("""window.__ldNativeSystemMode='dark';if(!localStorage.getItem('linguadesk-appearance-v1'))localStorage.setItem('linguadesk-appearance-v1',JSON.stringify({style:'lunar-surface',mode:'system',clickSound:false}))""")
        page.goto(fixture.as_uri())
        state=lambda: page.evaluate("""()=>({visible:document.documentElement.dataset.mode,style:document.documentElement.dataset.theme,preference:LinguaTheme.get().mode,saved:JSON.parse(localStorage.getItem('linguadesk-appearance-v1')).mode,wall:getComputedStyle(document.body,'::before').backgroundImage})""")
        def assert_mode(visible,preference):
            s=state()
            assert s['visible']==visible and s['preference']==preference and s['saved']==preference,s
        assert_mode('dark','system')
        assert 'lunar-surface-dark.webp' in state()['wall']
        page.locator('#theme-launcher').click()
        page.locator('input[name="theme-mode"][value="light"]').check()
        assert_mode('light','light')
        page.evaluate("LinguaTheme.setSystemMode('dark')")
        assert_mode('light','light')
        page.locator('input[name="theme-mode"][value="system"]').check()
        assert_mode('dark','system')
        assert page.locator('input[name="theme-mode"][value="system"]').is_checked()
        page.evaluate("""()=>{window.readingSentinel={value:7};window.modeChanges=0;new MutationObserver(m=>window.modeChanges+=m.length).observe(document.documentElement,{attributes:true,attributeFilter:['data-mode']})}""")
        page.evaluate("LinguaTheme.setSystemMode('light')")
        assert_mode('light','system')
        assert 'lunar-surface-light.webp' in state()['wall']
        page.evaluate("LinguaTheme.setSystemMode('light');LinguaTheme.setSystemMode('invalid')")
        assert page.evaluate('window.modeChanges')==1
        assert page.evaluate('window.readingSentinel.value')==7
        page.emulate_media(color_scheme='dark')
        page.wait_for_timeout(150)
        assert_mode('light','system') # native wins; WebView media is untrusted
        page.locator('input[name="theme-mode"][value="dark"]').check()
        assert_mode('dark','dark')
        page.evaluate("LinguaTheme.setSystemMode('light')")
        assert_mode('dark','dark')
        page.locator('input[name="theme-mode"][value="system"]').check()
        assert_mode('light','system')
        for choice in ['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple']:
            page.locator('[data-theme-choice="'+choice+'"]').click()
            assert state()['style']==choice
            page.evaluate("LinguaTheme.setSystemMode('dark')")
            assert_mode('dark','system')
            dark=state()['wall']
            page.evaluate("LinguaTheme.setSystemMode('light')")
            assert_mode('light','system')
            light=state()['wall']
            assert dark!=light and 'wallpapers/' in dark and 'wallpapers/' in light,(choice,dark,light)
        page.reload()
        assert_mode('dark','system') # newly injected OS value + persisted preference
        assert state()['style']=='holy-light-temple'
        assert not errors,errors
        # On a WebView without the document-start facility the media query
        # remains a fallback until native page-finished/ready delivers mode.
        fallback=browser.new_page(color_scheme='light')
        fallback.goto(fixture.as_uri())
        fallback.evaluate("LinguaTheme.set('aero','system')")
        assert fallback.evaluate('document.documentElement.dataset.mode')=='light'
        fallback.emulate_media(color_scheme='dark')
        fallback.wait_for_function("document.documentElement.dataset.mode==='dark'")
        fallback.evaluate("LinguaTheme.setSystemMode('light')")
        assert fallback.evaluate('document.documentElement.dataset.mode')=='light'
        browser.close()
    print('PASS: cold start native mode, system radio, ten themes and both wallpapers, manual override, duplicate suppression, media fallback, reload and intact document')
finally:
    fixture.unlink(missing_ok=True)
