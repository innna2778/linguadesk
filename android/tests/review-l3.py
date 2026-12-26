"""Exercise generated Android entry sections offline against real IndexedDB."""
import shutil,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from android.tools.prepare_web import prepare_app
web=root/'android/web'
js=root/'release-166/js'
with tempfile.TemporaryDirectory() as d:
    src=Path(d)/'app-release234.js'
    shutil.copyfile(js/src.name,src)
    prepare_app(root,src.parent)
    app=src.read_text()
def part(text,a,b):
    return text[text.index(a):text.index(b,text.index(a))]
engine=(js/'engine.js').read_text()
learning=(js/'learning-progress-241.js').read_text()
script="""
import {openLocalStore,visibleCatalog} from './storage-v2.js';
const fixture={id:'ro',lang:'ro',title:'罗语',number:1,kind:'chat-original',sourceChatId:'fixture',sourceContent:'test',
 quiz:{prompt:'题一',answer:'a'},extraExercises:[{prompt:'题二',answer:'b',explanation:'正确答案为 b'}]};
const store=await openLocalStore({name:'ld3',emptyState:{customLessons:[fixture],settings:{},completed:{ro:99},flashcards:[],
 answers:{'ro::0':{answer:'a',correct:true,updatedAt:5},'ro::1':{answer:'b',correct:true,updatedAt:6}}}});
let state,catalogRows,page='lesson',lessonId='ro',activeLesson,activeQuizIndex,quizInput,questionResult,quizResults,retakeQuiz,cardRevealed=false,answerSaving=false;
const syncBusy=false,importing=false,extraActionBusy=false,lookupSaving=false;
const independentMath=()=>false,langName=x=>x,renderReading=htmlSafe,e=htmlSafe;
const lessons=()=>visibleCatalog(catalogRows),getLesson=()=>activeLesson,save=()=>store.saveProgress(state),toast=console.warn;
const navigate=where=>{page=where;render()};
async function openLesson(id){page='lesson';activeLesson=await store.getCourse(id);resetQuiz(activeLesson);const focus=prepareRetry(activeLesson);render();if(focus)requestAnimationFrame(focusRetry)}
function render(){document.querySelector('main').innerHTML=page==='lesson'?renderQuizzes(activeLesson):cards()}
window.progress=()=>store.progress();
window.go=()=>navigate('cards');
window.checkMerge=async()=>{
 const local=await store.fullState();
 const cloud=structuredClone(local);
 cloud.completed.other=8;
 cloud.reviewErrors={remoteOnly:{}};
 cloud.flashcards[0]=review.rate(cloud.flashcards[0],4,Date.now()+1,'right');
 local.flashcards[0]=review.rate(local.flashcards[0],2,Date.now()+2,'left');
 const both=mergeStates(local,cloud),again=mergeStates(both,cloud);
 if(again.flashcards[0].fsrs6.events.length!==3||again.flashcards[0].dueAt!==both.flashcards[0].dueAt)throw Error('merge failed');
 if(again.completed.other!==8||again.completed.ro!==99||again.reviewErrors.remoteOnly||!again.reviewErrors['ro::1'])throw Error('lost progress');
 const legacy=structuredClone(local);
 delete legacy.reviewErrors;legacy.answers={'ro::1':{answer:'old',correct:false,updatedAt:2}};
 legacy.flashcards=[{id:'ro:old',level:2,dueAt:123,lastReviewed:1}];
 await store.replaceState(legacy);await reloadLocal();
 const restored=await store.fullState();
 if(restored.reviewErrors['ro::1'].input!=='old'||restored.flashcards[0].dueAt!==123||restored.completed.ro!==99)throw Error('legacy recovery failed');
};

"""+engine[engine.index("export const APP_SCHEMA"):]+part(learning,'export const quizItems','export function lessonStatus')+part(app,'async function reloadLocal()', 'async function replaceLocal(')+part(app,'function mergeStates','function canAutoSync')+part(app,'function quizReviewHtml','const DATA_TABS=')+part(app,'async function handleAnswerSubmit','async function appendCard')+part(app,"function bind(){","if(false&&'serviceWorker'")+"""
await reloadLocal();bind();render();
"""
files={'/':"""<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel=stylesheet href="/app.css"><link rel=stylesheet href="/review.css"><main></main><script type=module src="/fixture.js"></script>""",
 '/fixture.js':script,'/review-l3.js':(web/'review-l3.mjs').read_text(),'/review.css':(web/'review-l3.css').read_text(),
 '/app.css':(root/'release-166/css/app.css').read_text(),**{'/'+n:(js/n).read_text() for n in ['storage-v2.js','approved-source.js']}}
def route(r):
    path=r.request.url.removeprefix('https://offline.test')
    if path not in files:return r.abort()
    r.fulfill(body=files[path],content_type=('text/html' if path=='/' else 'text/css' if path.endswith('.css') else 'text/javascript')+';charset=utf-8')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':360,'height':760})
    page.set_default_timeout(3000)
    errors=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print(e)))
    page.route('**/*',route)
    page.goto('https://offline.test/')
    loc=page.locator
    def click(s):loc(s).first.click()
    def submit(value):
        loc('#free-answer').fill(value)
        click('[data-grade]')
    click('[data-quiz-retake]')
    page.context.set_offline(True)
    submit('a');click('[data-nextquiz]');submit('bad')
    page.wait_for_selector('.feedback.bad')
    click('[data-ld3=errors]')
    assert '题二' in loc('main').inner_text()
    assert not page.evaluate('progress()')['flashcards']
    click('[data-ld3=make]')
    page.wait_for_selector('[data-ld3=make]:disabled')
    click('[data-ld3=retry]')
    page.wait_for_selector('#free-answer')
    assert '题二' in loc('h3').inner_text()
    submit('b')
    page.wait_for_selector('.feedback.good')
    page.evaluate('go()')
    click('[data-ld3=fixed]')
    assert '题二' in loc('main').inner_text()
    click('[data-ld3=due]')
    loc('#ld3-budget').select_option('5')
    click('button[data-flip]')
    assert loc('[data-ld3=grade]').count()==4
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.evaluate("()=>{let b=document.querySelector('[data-score=\"1\"]');b.click();b.click()}")
    page.wait_for_selector('.empty')
    result=page.evaluate('progress()')
    assert result['completed']=={'ro':99} and result['answers']['ro::1']['correct']
    assert result['reviewErrors']['ro::1']['resolved']
    card=result['flashcards'][0]
    assert card['dueAt']-card['lastReviewed']==600000 and len(card['fsrs6']['events'])==1
    page.reload()
    page.wait_for_selector('[data-quiz-retake]')
    page.evaluate('go()')
    assert loc('#ld3-budget').input_value()=='5'
    assert page.evaluate('progress()')==result
    page.evaluate('checkMerge()')
    assert not errors,errors
    print('PASS offline wrong retake, source link, resolution, saved card, duplicate click, restart')
    browser.close()
