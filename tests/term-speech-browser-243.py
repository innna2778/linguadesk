"""Isolated full-app mobile test: real eSpeak worker/WASM/audio, then system voice routing."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
import json, sys, threading, shutil
root=Path(sys.argv[1] if len(sys.argv)>1 else '.').resolve()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
http=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=http.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{http.server_port}/'
q={'prompt':'测试','choices':['甲','乙'],'answer':'甲','type':'single','correctChoices':['甲'],'optionFeedback':{'甲':'正确','乙':'错误'},'hint':'提示','explanation':'测试'}
def fixture(id,lang,number,term,series=None):
    l={'id':id,'lang':lang,'number':number,'title':id,'subtitle':'Synthetic UI fixture','minutes':5,'kind':'chat-original','sourceChatId':'fixture','sourceContent':'Test only','vocab':[{'term':term,'meaning':'示例概念'}],'dialogue':[],'pronounce':[],'quiz':q,'grammar':'测试'}
    if series:
        l.update(series=series,seriesLesson=1,grammarBlocks=[{'section':'concept','title':'概念','paragraphs':['概念说明']}])
    return l
lessons=[fixture('chem-chat-01','chem',1,'Hemiacetal','ch01'),fixture('math-chat-01','math',1,'Euclidean norm'),fixture('math-atg-01','math',1001,'Eigenvalue','atg'),fixture('ai-chat-01','ai',1,'Multi-head attention','ai01'),fixture('fr-chat-01','fr',1,'bonjour')]
old={'id':'chem:Hemiacetal','lang':'chem','front':'Hemiacetal','back':'半缩醛','hint':'旧复习卡','level':2,'dueAt':1,'lastReviewed':123}
seed={'schemaVersion':1,'updatedAt':0,'completed':{},'answers':{},'flashcards':[old],'customLessons':lessons,'settings':{}}
with sync_playwright() as p:
    exe=next((shutil.which(x) for x in ['chromium','google-chrome','chromium-browser'] if shutil.which(x)),None)
    browser=p.chromium.launch(headless=True,executable_path=exe,args=['--no-sandbox'])
    ctx=browser.new_context(viewport={'width':390,'height':844},locale='zh-CN')
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    ctx.add_init_script('if(!localStorage.getItem("linguadesk_state_v1"))localStorage.setItem("linguadesk_state_v1",'+json.dumps(json.dumps(seed,ensure_ascii=False))+');')
    ctx.add_init_script("""window.audioStarts=[];window.voiceCalls=[];window.testVoices=[];const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){const a=this.buffer?.getChannelData(0);if(a)window.audioStarts.push({samples:a.length,peak:a.reduce((p,x)=>Math.max(p,Math.abs(x)),0)});return start.apply(this,args)};
    speechSynthesis.getVoices=()=>window.testVoices;
    speechSynthesis.speak=u=>{window.voiceCalls.push({text:u.text,lang:u.lang,rate:u.rate});setTimeout(()=>u.onend?.(),10)};
    """)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url);expect(page.locator('#nav [data-page="library"]')).to_be_visible()
    def open_lesson(id):
        page.locator('#nav [data-page="library"]').click()
        page.locator('[data-filter="all"]').click()
        page.locator('#library-list [data-open="'+id+'"]').click()
        expect(page.locator('.vocabgrid .vocab').first).to_be_visible(timeout=20000)
    open_lesson('chem-chat-01')
    b=page.locator('.vocabgrid [data-speak]').first
    expect(b).to_have_attribute('data-lang','en')
    expect(page.locator('.vocabgrid [data-addcard]').first).to_have_text('✓')
    b.click()
    page.wait_for_function('audioStarts.some(a=>a.samples>1000&&a.peak>.01)',timeout=20000)
    print('Actual eSpeak PCM:',page.evaluate('audioStarts'))
    assert page.evaluate('voiceCalls.length')==0
    page.evaluate("""()=>{testVoices=[{lang:'en-GB',name:'English test',voiceURI:'en-test',default:true},{lang:'fr-FR',name:'French test',voiceURI:'fr-test'}];
    // A native utterance may refuse a mock voice object; test adapter keeps real language routing.
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};}""")
    for id,term,lang in [('math-chat-01','Euclidean norm','en-GB'),('math-atg-01','Eigenvalue','en-GB'),('ai-chat-01','Multi-head attention','en-GB'),('fr-chat-01','bonjour','fr-FR')]:
        open_lesson(id);page.locator('.vocabgrid [data-speak]').first.click()
        page.wait_for_function('([term,lang])=>voiceCalls.some(x=>x.text===term&&x.lang===lang)',arg=[term,lang])
    page.locator('#nav [data-page="cards"]').click()
    expect(page.locator('[data-speak]')).to_have_attribute('data-lang','en')
    page.locator('[data-speak]').click()
    expect(page.locator('.cardface')).to_contain_text('Hemiacetal')
    page.locator('.cardface').click()
    expect(page.locator('.cardface')).to_contain_text('半缩醛')
    expect(page.locator('[data-speak]')).to_have_attribute('data-lang','en')
    # Read actual local progress after playback; neither speech nor flip may mutate it.
    after=page.evaluate("""async()=>{const {openLocalStore}=await import('/release-166/js/storage-v2.js');const s=await openLocalStore();return await s.progress()}""")
    assert after['flashcards']==[old],after['flashcards']
    assert after['completed']=={} and after['answers']=={}
    assert not errors,errors
    print('PASS full app 390px: actual bundled English synthesis/playback, old and new math/AI and French voice routing, saved-card front/back, unchanged progress, zero page errors')
    browser.close()
http.shutdown()
