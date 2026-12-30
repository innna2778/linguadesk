"""Exercise the real generated reader on structural chemistry fragments."""
from pathlib import Path
import sys,shutil
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1])/'www'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':384,'height':824},reduced_motion='reduce')
    page.route("http://localhost/**",lambda route:route.fulfill(content_type='text/html',body="""<!doctype html><meta charset="utf-8"><article class="lessonview chemistry">
    <h2 class="chapter">键型</h2><section class="ld-grammar-card"><p>第一种</p><div class="ld-grammar-formula">A</div></section>
    <figure>配图</figure><h2 class="chapter">键型（续）</h2><section class="ld-grammar-card"><p>以及：</p><div class="ld-grammar-formula">B</div></section>
    <h2 class="chapter">键型（续）</h2><section class="ld-grammar-card"><p>解释</p></section>
    <h2 class="chapter">**结论**</h2><section class="ld-grammar-card"><p>小结</p></section>
    <h2 class="chapter">随堂测试</h2><div class="testcard"><button id="answer">作答</button></div>
    <h2 class="chapter">明日预告</h2><details>资料</details></article>"""))
    page.goto('http://localhost/')
    page.add_script_tag(content=(root/'release-166/js/dual-reader-234.js').read_text().replace('export function ','function '))
    page.evaluate("""()=>{
      localStorage.setItem('ld-reader-mode-v1','"paged"');
      localStorage.setItem('ld-reader-position-v1',JSON.stringify({'chem-chat-99':{key:'4:0',index:4}}));
      window.answer=document.querySelector('#answer');
      mountReader(document.querySelector('article'),'chem-chat-99');
    }""")
    page.wait_for_selector('.ldr-page[data-reader-page=current] #answer',state='attached')
    assert page.locator('.ldr-page').count()==3
    assert page.locator('.ldr-page').first.locator('section.ld-grammar-card').text_content()=='第一种A以及：B解释结论小结'
    assert page.locator('figure').count()==1 and page.locator('details').count()==1
    assert page.evaluate("document.getElementById('answer')===window.answer")
    browser.close()
print('PASS: continuation formulas and subheadings kept in order, quiz control and position retained')
