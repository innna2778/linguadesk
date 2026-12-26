"""Offline Chromium component tests. Run from repository root with Python Playwright."""
import shutil,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from android.tools.prepare_web import prepare_app,prepare_data
web=root/'android/web'
js=root/'release-166/js'
with tempfile.TemporaryDirectory() as d:
    app=Path(d)/'app-release234.js'
    shutil.copyfile(js/app.name,app)
    prepare_app(root,app.parent)
    bundle=app.read_text()
    for f in ['publication-pub4.js','ai-publication-239.js','chem-publication-235.js','math-module-publication-240.js','storage-v2.js']:
        shutil.copyfile(js/f,app.parent/f)
    prepare_data(app.parent)
    storage=(app.parent/'storage-v2.js').read_text()
assert 'lookup.mount(content,page,activeLesson)' in bundle and 'lookup.back()' in bundle
assert 'atlas.mount(content,page,activeLesson)' in bundle
atlas=bundle[bundle.index('import {createAtlas}'):bundle.index('function createBackNavigation(')]
adapter=bundle[bundle.index('import {createLookup}'):bundle.index('function navigate(where)')]
html="""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<link rel=stylesheet href="/app.css"><link rel=stylesheet href="/themes.css"><link rel=stylesheet href="/reader.css"><link rel=stylesheet href="/lookup.css"><link rel=stylesheet href="/atlas.css">
<style>body{margin:12px;font:16px/1.55 sans-serif}p{margin:20px 0}article{padding:12px}pre{white-space:pre-wrap}</style>
<main id=content></main><script type=module src="/test.js"></script>"""
script="""
import {mountReader,disposeReader} from './reader.js';
import {openLocalStore,visibleCatalog} from './storage-v2.js';
const data=(lang,title,sourceContent,vocab=[])=>({id:lang,lang,title,sourceContent,vocab,number:1,kind:'chat-original',sourceChatId:'fixture'});
const a=data('ai','Transformer 注意力机制','Ana este aici.\\nzahăr',[{term:'este',meaning:'是'},{term:'zahăr',meaning:'糖'}]);
a.dialogue=[{text:'Ana este aici.',translation:'安娜在这里。'}];
const b=data('math','代数','矩阵乘法与向量');
const c=data('fr','法语','este',[]);
a.vocab=['向量','注意力','点积','权重','归一化'].map(term=>({term}));
const more=[2,3,4].map(number=>({...a,id:'a'+number,number,title:'第 '+number+' 课'}));
c.vocab=[{term:'este',meaning:'同形词测试'}];
const store=await openLocalStore({name:'fixture',emptyState:{customLessons:[a,b,c,...more,{...a,id:'hidden',number:7,kind:'test',sourceContent:'excluded'}],completed:{a2:Date.now()},answers:{},flashcards:[{id:'ai:向量',lastReviewed:Date.now(),fsrs6:{events:[{id:'e',at:Date.now()}],stability:2}}],settings:{}}});
let catalogRows=await store.summaries(),state=await store.progress(),activeLesson=null,lessonId=null;
const lessons=()=>visibleCatalog(catalogRows),langName=l=>l,toast=console.warn,speech=(s,l)=>window.spoken=[s,l],
 syncBusy=false,answerSaving=false,importing=false,save=()=>store.saveProgress(state);
window.records=()=>store.progress();
window.revise=async()=>{const next=await store.fullState();next.customLessons.find(l=>l.id==='math').sourceContent='点积规则';await store.replaceState(next);catalogRows=await store.summaries()};
"""+next(s for s in bundle.splitlines() if s.startswith('function isSaved('))+'\n'+next(s for s in (js/'engine.js').read_text().splitlines() if s.startswith('export function makeCard('))+'\n'+adapter+"""
const extraActionBusy=false;
"""+atlas+"""
const content=document.querySelector('main');
async function openLesson(id){
 disposeReader();lessonId=id;activeLesson=await store.getCourse(id);
 const pre=Array.from({length:18},(_,i)=>'<p>第 '+i+' 段，阅读与练习。</p>').join('');
 content.innerHTML='<article class="lessonview"><h1>'+activeLesson.title+'</h1><h2 class="chapter">第一章</h2>'+pre+
 '<h2 class="chapter">第二章</h2><p class="word">'+(id==='ro'?'este':'概念')+'</p><p>Ana este aici.</p>'+
 '<details><summary>原文</summary><pre>'+activeLesson.sourceContent+'</pre></details>'+pre+'</article>';
 mountReader(content.firstChild,id);lookup.mount(content,'lesson',activeLesson);atlas.mount(content,'lesson',activeLesson);
}
window.back=lookup.back;
lookup.mount(content,'home',null);atlas.mount(content,'home',null);window.start=openLesson;
"""
files={'/atlas.css':(web/'atlas-l5.css').read_text(),
 **{'/'+n+'.js':(web/(n+'.mjs')).read_text().replace('.mjs','.js') for n in ['atlas-l5','study-l5','review-l3']},**{'/'+n:(root/'release-166/css'/n).read_text() for n in ['app.css','themes.css']},'/':html,'/test.js':script,'/reader.js':(web/'dual-reader-234.js').read_text(),
 '/reader.css':(root/'release-166/css/dual-reader-234.css').read_text(),
 '/lookup.css':(web/'lookup-l2.css').read_text(),'/lookup-l2.js':(web/'lookup-l2.mjs').read_text(),
 **{'/'+name:(js/name).read_text() for name in ['storage-v2.js','approved-source.js']}}
files['/storage-v2.js']=storage
def route(r):
    path=r.request.url.removeprefix('https://offline.test')
    if path not in files:print(path,flush=True);return r.abort()
    r.fulfill(body=files[path],content_type=('text/html' if path=='/' else 'text/css' if path.endswith('css') else 'text/javascript')+';charset=utf-8')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
    for mode,width in [('vertical',360),('paged',720)]:
        page=browser.new_page(viewport={'width':width,'height':780},has_touch=True)
        errors=[]
        page.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
        page.on('console',lambda msg: print(msg.text,flush=True) if msg.type=='error' else None)
        page.route('**/*',route)
        page.set_default_timeout(3500)
        page.goto('https://offline.test/')
        page.wait_for_selector('.lk-entry')
        page.context.set_offline(True)
        if mode=='paged':page.evaluate("document.documentElement.dataset.mode='dark'")
        loc=page.locator
        click=lambda s:page.get_by_role('button',name=s,exact=True).first.click()

        click('知识星图')
        page.wait_for_selector('.s5-node')
        def glass():
            return loc('#ld-atlas').evaluate("""a=>{
                const frost=getComputedStyle(a,'::after'), style=getComputedStyle(a);
                return [frost.backdropFilter,style.borderRadius,style.getPropertyValue('--tone')];
            }""")
        skin=glass()
        assert 'blur(' in skin[0] and skin[1]!='0px'
        assert loc('.s5-node i').count()==8
        assert loc('.s5-space polyline').count()==7
        skies=page.evaluate("""()=>{
          const root=document.documentElement, sky=document.querySelector('.s5-space');
          const saved=[root.dataset.theme,root.dataset.mode], skies=new Set();
          for(const theme of ['frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe']){
            for(const mode of ['light','dark']){
              Object.assign(root.dataset,{theme,mode});
              skies.add(getComputedStyle(sky).backgroundImage);
            }
          }
          for(const [i,key] of ['theme','mode'].entries()){
            if(saved[i])root.dataset[key]=saved[i];else delete root.dataset[key];
          }
          return skies.size;
        }""")
        assert skies==18,skies
        click('隐藏文字')
        assert not loc('.s5-active b').is_visible()
        assert loc('.s5-active').is_visible()
        click('显示文字')
        assert loc('.s5-active b').is_visible()
        click('放大')
        page.wait_for_selector('.s5-space[style*="125"]')
        click('下一组')
        page.wait_for_selector('[data-i="4"][data-l5="term"]')
        click('课程列表')
        page.wait_for_selector('[data-l5=focus]')
        assert loc('#ld-atlas [data-l5=course]').count()==4
        click('关闭')
        page.evaluate("mode=>localStorage.setItem('ld-reader-mode-v1',JSON.stringify(mode))",mode)
        page.evaluate("start('ai')")
        page.wait_for_timeout(120)
        if mode=='paged':loc('.ldr-tab').nth(1).click()
        else:page.evaluate('scrollTo(0,480)')
        page.wait_for_timeout(550)
        before=page.evaluate('[scrollY,document.querySelector("[data-reader-page=current]")?.dataset.key]')
        click('星图')
        page.wait_for_selector('[data-l5=prereq]')
        assert page.evaluate('document.querySelector(".s5-body").scrollWidth<=document.querySelector(".s5-body").clientWidth')
        click('矩阵乘法 ↗')
        page.wait_for_selector('details[open] pre')
        assert loc('h1').inner_text()=='代数'
        click('返回原段')
        page.wait_for_function("document.querySelector('h1').textContent.includes('Transformer')")
        page.wait_for_timeout(200)
        after=page.evaluate('[scrollY,document.querySelector("[data-reader-page=current]")?.dataset.key]')
        assert abs(before[0]-after[0])<8 and before[1]==after[1],(before,after)
        page.evaluate('revise()')
        click('星图')
        page.wait_for_selector('#ld-atlas aside')
        assert not loc('[data-l5=prereq]').count()
        click('学习统计')
        page.wait_for_selector('.s5-heat')
        assert glass()==skin
        assert loc('.s5-heat button').count()==28
        assert loc('.s5-kpi strong').nth(2).inner_text()=='1 次'
        assert loc('.s5-kpi strong').first.inner_text()!='0 秒'
        assert loc('#ld-atlas svg').count()==3
        assert loc('.s31-hour').count()==24 and loc('.s31-sub progress').count()>=10
        assert loc('.s31-month button').count() in (365,366)
        click('上一年')
        page.wait_for_selector('[data-l5=later]:enabled')
        click('下一年')
        page.wait_for_selector('[data-l5=later]:disabled')
        assert page.evaluate('document.querySelector(".s5-body").scrollWidth<=document.querySelector(".s5-body").clientWidth')
        loc('#s5-day').select_option('7')
        assert page.evaluate("localStorage.getItem('ld.dayStart')")=='7'
        loc('.s5-heat button').first.click()
        page.wait_for_function("document.querySelector('.s5-heat button').getAttribute('aria-pressed')==='true'")
        assert loc('.s5-kpi strong').first.inner_text()=='0 秒'
        assert not errors,errors
        print('PASS',mode,width,before,after)
        page.close()
    browser.close()
