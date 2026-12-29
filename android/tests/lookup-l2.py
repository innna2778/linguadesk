"""Offline Chromium component tests. Run from repository root with Python Playwright."""
import shutil,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from android.tools.prepare_web import prepare_app
web=root/'android/web'
js=root/'release-166/js'
with tempfile.TemporaryDirectory() as d:
    app=Path(d)/'app-release234.js'
    shutil.copyfile(js/app.name,app)
    prepare_app(root,app.parent)
    bundle=app.read_text()
assert 'lookup.mount(content,page,activeLesson)' in bundle and 'lookup.back()' in bundle
adapter=bundle[bundle.index('import {createLookup}'):bundle.index('function navigate(where)')]
html="""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<link rel=stylesheet href="/app.css"><link rel=stylesheet href="/themes.css"><link rel=stylesheet href="/reader.css"><link rel=stylesheet href="/lookup.css">
<style>body{margin:12px;font:16px/1.55 sans-serif}p{margin:20px 0}article{padding:12px}pre{white-space:pre-wrap}</style>
<main id=content></main><script type=module src="/test.js"></script>"""
script="""
import {mountReader,disposeReader} from './reader.js';
import {termSpeech} from './term-speech-243.js';
import {openLocalStore,visibleCatalog} from './storage-v2.js';
const data=(lang,title,sourceContent,vocab=[])=>({id:lang,lang,title,sourceContent,vocab,number:1,kind:'chat-original',sourceChatId:'fixture'});
const a=data('ro','Salut','Ana este aici.\\nzahăr',[{term:'este',meaning:'是'},{term:'zahăr',meaning:'糖'}]);
a.dialogue=[{text:'Ana este aici.',translation:'安娜在这里。'}];
const b=data('math','代数','矩阵乘法与向量',[{term:'eigenvalue',meaning:'特征值'}]);
const c=data('fr','法语','este',{});
c.vocab=[{term:'este',meaning:'同形词测试'}];
const store=await openLocalStore({name:'fixture',emptyState:{customLessons:[a,b,c,{...a,id:'hidden',number:7,kind:'test',sourceContent:'excluded'}],completed:{ro:7},answers:{},flashcards:[],settings:{}}});
let catalogRows=await store.summaries(),state=await store.progress(),activeLesson=null,lessonId=null;
const lessons=()=>visibleCatalog(catalogRows),langName=l=>l,toast=console.warn,speech=(s,l)=>window.spoken=[s,l],
 syncBusy=false,answerSaving=false,importing=false,save=()=>store.saveProgress(state);
window.records=()=>store.progress();
window.revise=async()=>{const next=await store.fullState();next.customLessons.find(l=>l.id==='math').sourceContent='点积规则';await store.replaceState(next);catalogRows=await store.summaries()};
"""+next(s for s in bundle.splitlines() if s.startswith('function isSaved('))+'\n'+next(s for s in (js/'engine.js').read_text().splitlines() if s.startswith('export function makeCard('))+'\n'+adapter+"""
const content=document.querySelector('main');
async function openLesson(id){
 disposeReader();lessonId=id;activeLesson=await store.getCourse(id);
 const pre=Array.from({length:18},(_,i)=>'<p>第 '+i+' 段，阅读与练习。</p>').join('');
 content.innerHTML='<article class="lessonview"><h1>'+activeLesson.title+'</h1><h2 class="chapter">第一章</h2>'+pre+
 '<h2 class="chapter">第二章</h2><p class="word">'+(id==='ro'?'este':'概念')+'</p><p>Ana este aici.</p>'+
 '<details><summary>原文</summary><pre>'+activeLesson.sourceContent+'</pre></details>'+pre+'</article>';
 mountReader(content.firstChild,id);lookup.mount(content,'lesson',activeLesson);
}
window.back=lookup.back;
lookup.mount(content,'home',null);window.start=openLesson;
"""
files={**{'/'+n:(root/'release-166/css'/n).read_text() for n in ['app.css','themes.css']},'/':html,'/test.js':script,'/reader.js':(web/'dual-reader-234.js').read_text(),
 '/reader.css':(root/'release-166/css/dual-reader-234.css').read_text(),
 '/lookup.css':(web/'lookup-l2.css').read_text(),'/lookup-l2.js':(web/'lookup-l2.mjs').read_text(),
 **{'/'+name:(js/name).read_text() for name in ['storage-v2.js','approved-source.js','term-speech-243.js','engine.js','lessons.js','ro-voice/player.js']},
 '/voice-settings-233.js':(web/'voice-settings-android.mjs').read_text(),'/native-bridge.mjs':(web/'native-bridge.mjs').read_text()}
def route(r):
    path=r.request.url.removeprefix('https://offline.test').split('?',1)[0]
    if path not in files:return r.abort()
    r.fulfill(body=files[path],content_type=('text/html' if path=='/' else 'text/css' if path.endswith('css') else 'text/javascript')+';charset=utf-8')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
    for mode,width in [('vertical',360),('paged',720)]:
        page=browser.new_page(viewport={'width':width,'height':780},has_touch=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',route)
        page.set_default_timeout(3500)
        page.goto('https://offline.test/')
        page.wait_for_selector('.lk-entry')
        page.context.set_offline(True)
        if mode=='paged':page.evaluate("document.documentElement.dataset.mode='dark'")
        loc=page.locator
        click=lambda s:page.get_by_role('button',name=s,exact=True).first.click()
        def query(s):
            loc('#ld-lookup input').fill(s)
            page.wait_for_function("!document.querySelector('#ld-lookup [role=status]').textContent.includes('正在索引')")
        loc('.lk-entry').click()
        query('excluded')
        assert not loc('#ld-lookup article').count()
        query('zaha\u0306r')
        assert loc('#ld-lookup article strong').first.inner_text()=='zahăr'
        query('ZAHAR')
        assert not loc('#ld-lookup article').count()
        query('este')
        assert loc('#ld-lookup article strong').count()==2
        loc('#ld-lookup select').select_option('ro')
        assert loc('#ld-lookup article strong').count()==1
        assert 'a fi' in loc('#ld-lookup').inner_text()
        query('ești')
        assert loc('#ld-lookup article strong').first.inner_text()=='ești'
        assert '第二人称单数' in loc('#ld-lookup').inner_text()
        query('este')
        click('朗读')
        assert page.evaluate('spoken')==['este','ro']
        loc('#ld-lookup select').select_option('math')
        query('eigenvalue');click('朗读')
        assert page.evaluate('spoken')==['eigenvalue','en']
        loc('#ld-lookup select').select_option('ro')
        query('este')
        click('收藏');click('加入复习')
        page.wait_for_selector('#ld-lookup button:disabled')
        click('关闭')
        page.evaluate("mode=>localStorage.setItem('ld-reader-mode-v1',JSON.stringify(mode))",mode)
        page.evaluate("start('ro')")
        page.wait_for_timeout(120)
        loc('.lk-tools button').first.click()
        query('este');click('定位原文')
        page.wait_for_timeout(150)
        pos=loc('.word').bounding_box()
        assert 0<pos['y']<770,pos
        cdp=page.context.new_cdp_session(page)
        def touch(event,x=10):
            points=[] if event=='touchEnd' else [{'x':pos['x']+x,'y':pos['y']+10}]
            cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':points})
        touch('touchStart');touch('touchMove',28);page.wait_for_timeout(480);touch('touchEnd')
        assert not loc('#ld-lookup[open]').count()
        page.wait_for_timeout(400)
        touch('touchStart');page.wait_for_timeout(540);touch('touchEnd')
        page.wait_for_selector('#ld-lookup[open]')
        assert loc('#ld-lookup input').input_value()=='este'
        assert loc('#ld-lookup select').input_value()=='ro'
        click('我的收藏')
        assert '取消收藏' in loc('#ld-lookup').inner_text()
        click('我的收藏')
        loc('#ld-lookup select').select_option('')
        query('矩阵乘法');click('定位原文')
        page.wait_for_selector('details[open] pre')
        assert loc('h1').inner_text()=='代数'
        if mode=='vertical':click('返回原段')
        else:assert page.evaluate('back()')
        page.wait_for_function("document.querySelector('h1').textContent==='Salut'")
        page.wait_for_timeout(180)
        after=loc('.word').bounding_box()
        assert abs(after['y']-pos['y'])<6,(pos,after)
        page.evaluate('revise()')
        click('查词');query('点积规则')
        page.wait_for_selector('#ld-lookup article')
        query('矩阵乘法')
        assert not loc('#ld-lookup article').count()
        records=page.evaluate('records()')
        assert records['completed']=={'ro':7} and len(records['flashcards'])==1
        assert not errors,errors
        print('PASS',mode,width,pos['y'],after['y'])
        page.close()
    browser.close()
