"""Real Chromium integration test with isolated synthetic course/answer data."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import json,os,sys,threading,shutil
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial

root=Path(sys.argv[1] if len(sys.argv)>1 else '.').resolve()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
http=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=http.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{http.server_port}/'
def lesson(number,title,quiz,extra=None):
    return {'id':f'ro-chat-{number:02d}','lang':'ro','number':number,'kind':'chat-original','title':title,'subtitle':'仅测试课程','minutes':5,'sourceChatId':'test-fixture','sourceContent':'Fixture for UI regression only','vocab':[{'term':'este','meaning':'是'}],'grammar':'你可以用 este 表示“是”。','dialogue':[],'pronounce':[],'quiz':quiz,'extraExercises':extra or []}
def q(prompt,answer):
    return {'prompt':prompt,'answer':answer,'explanation':'测试解析'}
one=lesson(1,'测试已完成课',q('补全：Băutura aceasta __ fără zahăr.','este'))
two=lesson(2,'测试跨次测验',q('第一题','unu'),[q('第二题','doi'),q('第三题','trei')])
seed={'schemaVersion':1,'updatedAt':0,'completed':{},'answers':{one['id']:{'answer':'este','correct':True,'updatedAt':100},two['id']+'::0':{'answer':'unu','correct':True,'updatedAt':101}},'flashcards':[],'customLessons':[one,two],'settings':{}}
with sync_playwright() as p:
    candidate=next((shutil.which(x) for x in ['google-chrome','google-chrome-stable','chromium','chromium-browser'] if shutil.which(x)),None)
    browser=p.chromium.launch(headless=True,executable_path=candidate,args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':412,'height':915},locale='zh-CN')
    context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
    context.add_init_script('if(!localStorage.getItem("linguadesk_state_v1"))localStorage.setItem("linguadesk_state_v1",'+json.dumps(json.dumps(seed,ensure_ascii=False))+');')
    page=context.new_page()
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    expect(page.locator('.ld-daily-inspiration')).to_be_visible(timeout=20000)
    expect(page.locator('.stat').nth(1)).to_contain_text('1/2')
    page.locator('[data-dismiss-inspiration]').click()
    expect(page.locator('.ld-daily-inspiration')).to_have_count(0)
    page.reload()
    expect(page.locator('.stat').nth(1)).to_contain_text('1/2',timeout=20000)
    expect(page.locator('.ld-daily-inspiration')).to_have_count(0)
    # Restore the banner only in the synthetic test environment.
    page.evaluate('localStorage.removeItem("ld_daily_inspiration_dismissed_date")')
    page.reload()
    expect(page.locator('.ld-daily-inspiration')).to_be_visible(timeout=20000)
    assert page.locator('.ld-daily-inspiration').bounding_box()['height']<180
    page.locator('#nav [data-page="library"]').click()
    page.locator('[data-filter="ro"]').click()
    expect(page.locator('.ld-subject-progress')).to_contain_text('1/2')
    expect(page.locator('#library-list [data-open="ro-chat-01"]')).to_contain_text('已完成')
    page.locator('#library-list [data-open="ro-chat-01"]').click()
    expect(page.locator('.ld-course-completion')).to_contain_text('100%',timeout=20000)
    expect(page.locator('.ld-complete-card')).to_contain_text('本课已完成')
    expect(page.locator('#free-answer')).to_have_count(0)
    page.locator('[data-quiz-retake]').click()
    expect(page.locator('#free-answer')).to_be_visible()
    page.locator('#free-answer').fill('bad')
    page.locator('[data-grade]').click()
    expect(page.locator('.feedback')).to_contain_text('还需巩固')
    expect(page.locator('.ld-course-completion')).to_contain_text('100%')
    page.locator('[data-quiz-exit]').click()
    expect(page.locator('.ld-complete-card')).to_contain_text('本课已完成')
    page.locator('#nav [data-page="library"]').click()
    page.locator('#library-list [data-open="ro-chat-02"]').click()
    expect(page.locator('.testcard')).to_contain_text('第 2/3 题',timeout=20000)
    expect(page.locator('.ld-course-completion')).to_contain_text('1/3')
    page.locator('#free-answer').fill('doi')
    page.locator('[data-grade]').click()
    expect(page.locator('.ld-course-completion')).to_contain_text('2/3')
    page.reload()
    expect(page.locator('.stat').nth(1)).to_contain_text('1/2',timeout=20000)
    page.locator('#nav [data-page="library"]').click()
    page.locator('#library-list [data-open="ro-chat-02"]').click()
    expect(page.locator('.testcard')).to_contain_text('第 3/3 题',timeout=20000)
    page.locator('#free-answer').fill('trei')
    page.locator('[data-grade]').click()
    expect(page.locator('.ld-complete-card')).to_contain_text('本课已完成')
    expect(page.locator('.ld-course-completion')).to_contain_text('100%')
    page.reload()
    expect(page.locator('.stat').nth(1)).to_contain_text('2/2',timeout=20000)
    page.locator('#nav [data-page="library"]').click()
    page.locator('[data-filter="ro"]').click()
    expect(page.locator('.ld-subject-progress')).to_contain_text('2/2')
    page.locator('#library-list [data-open="ro-chat-02"]').click()
    expect(page.locator('.ld-complete-card')).to_contain_text('本课已完成',timeout=20000)
    # Horizontal and vertical reader should both retain the completion header.
    paged=page.get_by_role('button',name='横向翻页',exact=False)
    if paged.count():
        paged.click()
        expect(page.locator('.ld-course-completion')).to_contain_text('100%')
    print('PASS: real Chromium mobile viewport: banner dismiss/reload; legacy recovery; subject progress; wrong retake preserves mastery; persisted partial resume; completion on last correct answer; re-open and reader layout')
    if errors:print('Browser page errors:',errors)
    browser.close()
http.shutdown()
