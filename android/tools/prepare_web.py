#!/usr/bin/env python3
"""Generate the isolated Android web bundle from the checked-out production engine.
Fail closed if an upstream source anchor changes; never write into the root site."""
from pathlib import Path
import argparse, shutil, re, json

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError("Android overlay requires review: anchor count %s for %s" % (text.count(old),old[:130]))
    return text.replace(old,new,1)

def region(text, start, end, new):
    if text.count(start)!=1: raise RuntimeError("Android overlay anchor: "+start)
    i=text.index(start); j=text.index(end,i)
    return text[:i]+new+text[j:]

def prepare_data(js):
    # Only Android-generated copies. Validators still run for cached bytes.
    for name in ('publication-pub4.js','math-module-publication-240.js','chem-publication-235.js','ai-publication-239.js'):
        path=js/name
        source=replace_once(path.read_text(encoding='utf-8'),'await drive.readData(f.id)','await readShard(drive,f,digest,hash)')
        if name=='publication-pub4.js':
            source=replace_once(source,'const verifiedFiles=new Map();','')
            source=region(source,'const revision=f.modifiedTime','if(payload?.type', 'const payload=await readShard(drive,f,digest,hash);\n ')
            source=replace_once(source,'if(revision)verifiedFiles.set(f.id,{revision,name:f.name,payload});','')
        path.write_text("import {readShard} from './delta31.js';\n"+source,encoding='utf-8')
    path=js/'storage-v2.js'
    s=path.read_text(encoding='utf-8')
    s=replace_once(s,'const store={','''// Version the derived catalogue independently. Only touch the index and schema marker.
 const markerKey='android-catalog-schema';
 const schema=(await read('meta',markerKey))?.value||0;
 if(schema<2){
  const rows=await read('courses');
  await write(['index'],tx=>{
   const idx=tx.objectStore('index');idx.clear();
   for(const r of rows)idx.put(summary(r.lesson,r.position));
   tx.objectStore('meta').put({key:markerKey,value:2});
  });
 }
 let summaryCache=null;
 const store={''')
    s=replace_once(s,"return (await read('index')).sort((a,b)=>a.position-b.position)", '''if(!summaryCache||summaryCache.rev!==revision){
    const rev=revision,rows=(await read('index')).sort((a,b)=>a.position-b.position);
    summaryCache={rev,rows};
   }
   return summaryCache.rows.slice()''')
    path.write_text(s,encoding='utf-8')

def prepare(repo, output):
    root=Path(repo).resolve(); out=Path(output).resolve()/"www"
    if out==root or root in out.parents and out.parts[:len(root.parts)+1]!=(*root.parts,"android"):
        raise RuntimeError("Output must be outside the source tree or in android/")
    if out.exists(): shutil.rmtree(out)
    out.mkdir(parents=True)
    shutil.copytree(root/"release-166",out/"release-166")
    shutil.copytree(root/"icons",out/"icons")
    shutil.copyfile(root/"android/app/src/main/res/mipmap-xxxhdpi/ic_linguadesk.png",out/"icons/linguadesk-native-brand.png")
    js=out/"release-166/js"
    for p in (root/"android/web").glob("*.mjs"): (js/(p.stem+".js")).write_text(p.read_text(encoding="utf-8").replace(".mjs", ".js"),encoding="utf-8")
    shutil.copyfile(js/"voice-settings-android.js",js/"voice-settings-233.js")
    shutil.copyfile(js/"pronunciation-android.js",js/"pronunciation-233.js")
    shutil.copytree(root/"android/third-party",out/"third-party")
    # Android system mode is a native configuration value, not WebView's
    # prefers-color-scheme (which follows the fixed light Activity theme).
    theme_file=js/"themes-231.js"
    theme=theme_file.read_text(encoding="utf-8")
    theme=replace_once(theme,"  let selected=load();","  let selected=load();\n  let nativeSystemMode=['light','dark'].includes(window.__ldNativeSystemMode)?window.__ldNativeSystemMode:null;")
    theme=replace_once(theme,"function resolvedMode(){return selected.mode==='system'?(media?.matches?'dark':'light'):selected.mode;}","function resolvedMode(){return selected.mode==='system'?(nativeSystemMode||(media?.matches?'dark':'light')):selected.mode;}")
    theme=replace_once(theme,"root.dataset.theme=selected.style;root.dataset.mode=resolvedMode();","if(root.dataset.theme!==selected.style)root.dataset.theme=selected.style;const mode=resolvedMode();if(root.dataset.mode!==mode)root.dataset.mode=mode;")
    theme=replace_once(theme,"  if(media){if(media.addEventListener)media.addEventListener('change',apply);else if(media.addListener)media.addListener(apply);}","  const onMediaChange=()=>{if(!nativeSystemMode&&selected.mode==='system')apply()};\n  if(media){if(media.addEventListener)media.addEventListener('change',onMediaChange);else if(media.addListener)media.addListener(onMediaChange);}")
    theme=replace_once(theme,"  window.LinguaTheme={get:()=>({...selected}),set:","  window.LinguaTheme={get:()=>({...selected}),setSystemMode:(mode)=>{if(!['light','dark'].includes(mode)||nativeSystemMode===mode)return;nativeSystemMode=mode;if(selected.mode==='system')apply();},set:")
    theme=replace_once(theme,'["starry-universe","星海巡游","星云星环 · 深空银河","#4346a8","#090e2b"]','["starry-universe","星海巡游","星云星环 · 深空银河","#4346a8","#090e2b"],["holy-light-temple","圣光神殿","白金列柱 · 月下圣光","#806126","#182746"]')
    # Use the existing quiet piano interaction sound; no new audio assets.
    theme=replace_once(theme,"const chimes={","const chimes={\n 'holy-light-temple':[[523,.036,0,.20],[784,.013,.012,.27],[1046,.006,.024,.22]],")
    theme_file.write_text(theme,encoding="utf-8")
    # RC12: every theme/mode has a local full-resolution fallback.
    shutil.copytree(root/"android/wallpapers-rc12",out/"release-166/assets/wallpapers/rc12")
    shutil.copyfile(root/"android/web/wallpaper-rc12.css",out/"release-166/css/wallpaper-rc12.css")
    classic=js/"classic-scenes-232.js"
    classic_text=classic.read_text(encoding="utf-8")
    match=re.search(r"const refs=(\{.*\});",classic_text)
    if not match: raise RuntimeError("Classic scene manifest changed")
    scenes=json.loads(match.group(1))
    for key,title in (("frutiger/light","绿洲晨露 · 日间"),("fluent/dark","极光浮梦 · 夜间")):
        if not scenes[key]["url"].startswith("https://"): raise RuntimeError("Classic ref changed: "+key)
        url="release-166/assets/wallpapers/rc12/"+key.replace("/","-")+".webp"
        scenes[key]={"url":url,"source":url,"title":"LinguaDesk 原创 · "+title,"position":"50% 50%"}
    classic.write_text(classic_text[:match.start(1)]+json.dumps(scenes,ensure_ascii=False,separators=(",",":"))+classic_text[match.end(1):],encoding="utf-8")
    # Deliberately no web service worker or remote scripts; app update replaces APK assets.
    index=(root/"index.html").read_text(encoding="utf-8")
    index=replace_once(index,'<link rel="icon" href="icons/icon.svg?v=aero8" type="image/svg+xml">','<link rel="icon" href="icons/linguadesk-native-brand.png" type="image/png">')
    if index.count('src="icons/icon.svg?v=aero8"')!=2: raise RuntimeError("Android brand anchors changed")
    index=index.replace('src="icons/icon.svg?v=aero8"','src="icons/linguadesk-native-brand.png"')
    index=replace_once(index,'<script defer src="release-166/js/immersion-global-fullscreen-238.js"></script>','<script defer src="release-166/js/night-effects-rc3.js"></script>\n  <script defer src="release-166/js/oasis-night-rc11.js"></script>\n  <script defer src="release-166/js/theme-motion-rc12.js"></script>\n  <script defer src="release-166/js/immersion-global-fullscreen-238.js"></script>')

    csp="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; media-src 'self' data: blob: https:; worker-src 'self' blob:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'"
    index=replace_once(index,'<meta charset="utf-8">','<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="'+csp+'">')
    index=re.sub(r'<link rel="manifest"[^>]*>','',index)
    index=index.replace('LinguaDesk · v2.4.1','LinguaDesk Android · 1.0.0 RC40')
    index=replace_once(index,'<button type="button" class="theme-option" data-theme-choice="starry-universe" aria-pressed="false"><span class="theme-swatch starry-universe-swatch" aria-hidden="true"></span><strong>星海巡游</strong><small>星云星环 · 深空银河</small></button>','<button type="button" class="theme-option" data-theme-choice="starry-universe" aria-pressed="false"><span class="theme-swatch starry-universe-swatch" aria-hidden="true"></span><strong>星海巡游</strong><small>星云星环 · 深空银河</small></button><button type="button" class="theme-option" data-theme-choice="holy-light-temple" aria-pressed="false"><span class="theme-swatch holy-light-temple-swatch" aria-hidden="true"></span><strong>圣光神殿</strong><small>白金列柱 · 月下圣光</small></button>')
    index=replace_once(index,'<button class="btn secondary" id="voice-reset" type="button">恢复默认</button>','<button class="btn secondary" id="voice-reset" type="button">恢复默认</button><button class="btn secondary" id="voice-native-settings" type="button">系统语音包设置</button>')
    index=replace_once(index,'<p id="voice-status"','<fieldset id="voice-model-panel" hidden><legend id="voice-model-title">离线神经语音</legend><p id="voice-model-status" class="small muted" role="status">正在检查模型…</p><div class="row wrap"><button class="btn secondary" id="voice-model-install" type="button">安装原生模型</button><button class="btn secondary" id="voice-model-remove" type="button" hidden>删除模型</button></div><p class="small muted">下载后实时离线合成；不保存朗读音频。</p><p id="voicevox-credit" class="small muted" hidden>VOICEVOX:青山龍星 / VOICEVOX:麒ヶ島宗麟 · 个人使用；遵守各角色利用规约。<a href="https://github.com/VOICEVOX/voicevox_vvm/blob/0.16.4/README.md">完整使用条款</a></p></fieldset><p id="voice-status"')
    index=index.replace('>进入系统全屏</button>',' disabled>Android 原生全屏</button>')
    index=replace_once(index,'<script type="module" src="release-166/js/app-release234.js"></script>', '<script type="module" src="release-166/js/app-release234.js"></script>\n  <script type="module" src="release-166/js/wallpaper-overlay.js"></script>')
    index=replace_once(index,'</head>','<link rel="stylesheet" href="release-166/css/performance-rc8.css">\n<link rel="stylesheet" href="release-166/css/wallpaper-rc12.css">\n<script defer src="release-166/js/performance-rc8.js"></script>\n</head>')
    index=replace_once(index,'<label for="immersion-volume">','<label><input type="checkbox" id="immersion-background" checked> 后台继续播放主题音乐</label><label for="immersion-edition">音乐版本 <select id="immersion-edition"><option value="extended">完整版 · 主题原声</option><option value="classic">经典短循环</option></select></label><label for="immersion-volume">')
    index=replace_once(index,'主题音乐（主动开启，不自动播放）','主题音乐')
    index=replace_once(index,'<p id="immersion-status"','<fieldset><legend>渲染诊断（仅本机）</legend><label><input type="checkbox" id="ld-perf-on"> FPS 与帧耗时</label><label><input type="checkbox" id="ld-perf-blur"> 暂停磨砂滤镜</label><label><input type="checkbox" id="ld-perf-particles"> 暂停动态粒子</label><label><input type="checkbox" id="ld-perf-wallpaper"> 暂时隐藏壁纸</label><label><input type="checkbox" id="ld-perf-transition"> 暂停布局流光过渡</label></fieldset><p id="immersion-status"')
    shutil.copyfile(root/"android/web/performance-rc8.css",out/"release-166/css/performance-rc8.css")
    shutil.copyfile(root/"android/web/performance-rc8.js",js/"performance-rc8.js")
    index=replace_once(index,'      </nav>','''        <button type="button" id="clock-nav" class="navitem" aria-label="语言时钟" title="语言时钟"><span class="navicon" aria-hidden="true">◷</span><span class="nav-label">语言时钟</span></button>
      </nav>''')
    index=replace_once(index,'<fieldset class="theme-mode-select">','''<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:10px 0">
      <button type="button" id="clock-launcher" class="btn secondary">◷ 语言时钟</button>
      <span class="theme-help" style="flex:1;min-width:12em">进度、课程清单和语言时钟共用这里的主题与日夜模式。</span>
    </div><fieldset class="theme-mode-select">''')
    # RC19: separate local-only glass controls. Loaded after the existing palette.
    glass_dir=root/"android/web"
    index=replace_once(index,'<label class="theme-click-sound">',(glass_dir/"glass-custom-rc19.html").read_text(encoding="utf-8")+'<label class="theme-click-sound">')
    index=replace_once(index,'</head>','<link rel="stylesheet" href="release-166/css/glass-custom-rc19.css">\n<script type="module" src="release-166/js/glass-custom-rc19.js"></script>\n</head>')
    shutil.copyfile(glass_dir/"glass-custom-rc19.css",out/"release-166/css/glass-custom-rc19.css")
    shutil.copyfile(root/"android/web/atlas-l5.css",out/"release-166/css/atlas-l5.css")
    index=replace_once(index,'</head>','<link rel="stylesheet" href="release-166/css/atlas-l5.css"></head>')
    shutil.copyfile(root/"android/web/review-l3.css",out/"release-166/css/review-l3.css")
    index=replace_once(index,'</head>','<link rel="stylesheet" href="release-166/css/review-l3.css"></head>')
    shutil.copyfile(root/"android/web/lookup-l2.css",out/"release-166/css/lookup-l2.css")
    index=replace_once(index,'</head>','<link rel="stylesheet" href="release-166/css/lookup-l2.css"></head>')
    (out/"index.html").write_text(index,encoding="utf-8")
    # Keep latest ambience and focus features, hand native full screen to Activity.
    file=js/"immersion-global-fullscreen-238.js"
    t=file.read_text(encoding="utf-8")
    t=replace_once(t,"九套主题均支持环境动效与独立主题音乐。","十套主题均支持环境动效与独立主题音乐。")
    t=replace_once(t,"const themes={","const themes={\n 'holy-light-temple':{name:'圣光神殿 · 原声竖琴版',motion:'缓缓浮升的圣光微尘',hues:['#fff0bc','#f5d28a','#b8d9ff'],filter:1050,tone:0},")
    t=region(t,"function fullscreenAvailable(){","function fullscreenFailed(){","function fullscreenAvailable(){return false;}\nfunction updateFullscreenControl(){const b=$('system-fullscreen');if(b){b.disabled=true;b.textContent='Android 原生全屏';}}\n")
    # Android-only: default-on music with persisted user choice. Do not change the web edition.
    t=replace_once(t,"return {motion:o?.motion!==false,volume:","return {audio:o?.audio!==false,motion:o?.motion!==false,volume:")
    t=replace_once(t,"const gen=++audioGen;","settings.audio=!!want;save();const gen=++audioGen;")
    t=replace_once(t,"setFocus(false);updateControls();updateFullscreenControl();motionUpdate();","setFocus(false);updateControls();updateFullscreenControl();motionUpdate();if(settings.audio&&!document.hidden)void toggleAudio(true);")
    t=replace_once(t,"else if(activeAudio&&ctx){ctx.resume()","else if(settings.audio&&!activeAudio){void toggleAudio(true)}else if(activeAudio&&ctx){ctx.resume()")
    t=replace_once(t,"return {audio:o?.audio!==false,motion:","return {edition:o?.edition==='classic'?'classic':'extended',background:o?.background!==false,audio:o?.audio!==false,motion:")
    t=region(t,"function level(){","function beginSpeech()", """let musicSequence=0;
let lastMusicConfig='';
async function musicRpc(method,args){const {nativeRpc}=await import('./native-bridge.js');return nativeRpc(method,args)}
function musicConfig(wanted,force=false){return {theme:theme(),edition:settings.edition,volume:settings.volume,wanted,background:settings.background,speaking,force}}
function gainUpdate(){if(!activeAudio)return;const args=musicConfig(true);const next=JSON.stringify(args);if(next===lastMusicConfig)return;lastMusicConfig=next;void musicRpc('musicSet',args).catch(()=>{})}
""")
    t=region(t,"async function toggleAudio(want){","function status(t)", """async function toggleAudio(want){
 const gen=++musicSequence;settings.audio=!!want;save();lastMusicConfig='';
 try{await musicRpc('musicSet',musicConfig(!!want,true));if(gen!==musicSequence)return;activeAudio=!!want;audioTheme=theme();updateControls();status(want?'主题音乐已开启 · 支持后台播放':'主题音乐已关闭')}
 catch{if(gen!==musicSequence)return;activeAudio=false;updateControls();status('主题音乐无法启动，请返回学习台重试')}
}
async function refreshNativeMusic(){
 try{const info=await musicRpc('musicStatus');if(info.running||info.wanted===false){activeAudio=!!info.wanted;settings.audio=activeAudio;save();updateControls()}}
 catch{}
}
""")
    t=replace_once(t,"if(activeAudio){if(themes[theme()]){if(audioTheme!==theme())startBed()}else {audioGen++;activeAudio=false;gainUpdate();stopBed()}}","if(activeAudio&&audioTheme!==theme()){audioTheme=theme();gainUpdate()}")
    t=replace_once(t," $('immersion-volume')?.addEventListener", " const bg=$('immersion-background');if(bg){bg.checked=settings.background;bg.addEventListener('change',()=>{settings.background=bg.checked;save();gainUpdate()})} const edition=$('immersion-edition');if(edition){edition.value=settings.edition;edition.addEventListener('change',()=>{settings.edition=edition.value==='classic'?'classic':'extended';save();gainUpdate();status(settings.edition==='classic'?'已选择经典短循环':'已选择完整版 · 主题原声')})}\n $('immersion-volume')?.addEventListener")
    t=region(t," document.addEventListener('visibilitychange',()=>{motionUpdate();"," window.addEventListener('pagehide'", """ document.addEventListener('visibilitychange',()=>{motionUpdate();if(!document.hidden)void refreshNativeMusic()});
 document.addEventListener('ld-perf-effects',motionUpdate);
"""+t[t.index(" document.addEventListener('visibilitychange',()=>{motionUpdate();"):t.index(" window.addEventListener('pagehide'")].split("\n",1)[-1])
    t=replace_once(t,"isSpeaking:()=>speaking,get:","isSpeaking:()=>speaking,refreshMusic:refreshNativeMusic,get:")
    # pagehide must not stop the native service; Android task/service owns playback.
    t=region(t," window.addEventListener('pagehide'"," window.addEventListener('pageshow'", " window.addEventListener('pagehide',()=>{if(frame)cancelAnimationFrame(frame);frame=0});\n")
    t=replace_once(t,"if(!paint||!spec||!settings.motion||reduce.matches||document.hidden)return;","if(!paint||!spec||!settings.motion||reduce.matches||document.hidden||root.dataset.ldPerfParticles==='off')return;")
    t=replace_once(t,"settings.motion&&!reduce.matches&&!document.hidden;if(canvas)","settings.motion&&!reduce.matches&&!document.hidden&&root.dataset.ldPerfParticles!=='off';if(canvas)")
    # Coalesce resize events; preserve DPR and original particles.
    t=replace_once(t,"window.addEventListener('resize',resize,{passive:true});","let resizeFrame=0;window.addEventListener('resize',()=>{if(resizeFrame)return;resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize()})},{passive:true});")
    t=replace_once(t,"// Aero has a dedicated day/night filled-particle layer; no legacy line or ring.","// Android-only Oasis night sprite layer. Aero and Oasis day unchanged.\n if(id==='frutiger'&&dark&&globalThis.LinguaOasisNightEffects?.draw(paint,now,w,h)){frame=requestAnimationFrame(draw);return;}\n // Aero has a dedicated day/night filled-particle layer; no legacy line or ring.")
    # Remove legacy simple particle renderer from the Android bundle.
    t=region(t,"function draw(now){","function motionUpdate(){","""function draw(now){
 frame=0;const id=theme(),spec=themes[id];if(!paint||!spec||!settings.motion||reduce.matches||document.hidden||root.dataset.ldPerfParticles==='off')return;
 if(last&&now-last<31){frame=requestAnimationFrame(draw);return;}
 last=now;paint.clearRect(0,0,w,h);const dark=root.dataset.mode==='dark';
 if(id==='frutiger'&&dark&&globalThis.LinguaOasisNightEffects?.draw(paint,now,w,h)){frame=requestAnimationFrame(draw);return;}
 if(id==='aero'){globalThis.LinguaCoastEffects?.draw(paint,now,w,h,dark);frame=requestAnimationFrame(draw);return;}
 globalThis.LinguaThemeMotionRC12?.draw(paint,id,now,w,h,dark);
 frame=requestAnimationFrame(draw);
}
""")
    for old,new in (("上浮气泡与水面波纹","晶透折射气泡"),("流动极光与微光薄雾","层叠极光与晶芒"),("静谧月尘","月面局部反光"),("旋转落叶","有叶脉的枫叶"),("缓缓飘雪","六角雪晶与暖光")):
        t=replace_once(t,old,new)
    file.write_text(t,encoding="utf-8")
    # Android-only performance overlays; keep all root web sources unchanged.
    for name in ("nav-rail.js","dual-reader-234.js"):
        shutil.copyfile(root/"android/web"/name,js/name)
    prepare_data(js)
    # Retain existing Drive public APIs/IDs but issue only native GET requests.
    file=js/"drive-v2-204.js"
    t=file.read_text(encoding="utf-8")
    t="import {nativeRpc} from './native-bridge.js';\n"+t
    t="import {retryRead} from './delta31.js';\n"+t
    t=replace_once(t,'incompleteSearch,files(id,name,mimeType,parents)&pageSize=100','incompleteSearch,files(id,name,mimeType,parents,modifiedTime,md5Checksum,size)&pageSize=100')
    t=region(t,"export function prepareAuthorization(){","function escapeQuery",'''export function prepareAuthorization(){return Promise.resolve();}
export async function authorize(clientId,{publicationRead=false}={}){
 if(!publicationRead)throw Error('预览版只支持 Google Drive 只读授权');
 await nativeRpc('authorize');session={key:'android-native',read:true,expiresAt:Date.now()+15*60*1000};
}
export function isAuthorized(){return !!session&&Date.now()+2000<session.expiresAt;}
export function disconnect(){session=null;void nativeRpc('disconnect').catch(()=>{});}
async function api(path,options={}){
 if((options.method||'GET').toUpperCase()!=='GET'||path.startsWith('http'))throw Error('Android 预览版不允许写入云端');
 if(!isAuthorized())throw Error('Google 授权已过期，请点手动同步续连');
 const owner=session;try{return await retryRead(()=>{if(owner!==session||!isAuthorized())throw Error('读取会话已变更');return nativeRpc('driveGet',{path})});}catch(err){if(String(err.message).includes('授权'))session=null;throw err;}
}
''')
    file.write_text(t,encoding="utf-8")
    prepare_app(root,js)
    print("Generated Android assets:",out)

def prepare_app(root,js):
    file=js/"app-release234.js"
    t=file.read_text(encoding="utf-8")
    t=replace_once(t,"import {speakVoice,bindVoiceSettings} from './voice-settings-233.js';","import {speakVoice,bindVoiceSettings,prewarmPiper} from './voice-settings-233.js';")
    t=replace_once(t,"activeLesson=l;render();if(!l)toast","activeLesson=l;render();if(l)prewarmPiper(l.lang);if(!l)toast")
    t=replace_once(t,"罗马尼亚语可试用 Piper Mihai，eSpeak 为应急音色。Piper 首次需联网","日语支持 Supertonic 3，罗马尼亚语支持 Piper Mihai。模型安装后离线实时合成；日语使用易错读音校正")
    t="import {nativeRpc} from './native-bridge.js';\nimport {publishWidget} from './widget-bridge.js';\nlet nativeWidgetReady=false;\n"+t
    t=replace_once(t,"let authConfig=JSON.parse(localStorage.getItem(DRIVE_CONFIG_KEY)||'{}');","let authConfig={clientId:'android-native',publicationRead:true};")
    t=replace_once(t,"function updateBadge(){","function updateBadge(){if(nativeWidgetReady){publishNativeWidget();void offerSandboxProgress().catch(()=>{});}")
    t=replace_once(t,"function badge(lang,other=''){",'''function publishNativeWidget(){publishWidget({date:dateLocal(),rows:lessons(),completed:state.completed,rotation:rotationLanguage(state.settings),theme:document.documentElement.dataset.theme,mode:document.documentElement.dataset.mode,languageName:langName});}
function badge(lang,other=''){''')
    t=region(t,"<div class=\"notice small\">只有在你部署到 HTTPS 网页","<hr class=\"divide\"><div class=\"controlrow\"",'''<div class="notice small">Android 默认只读拉取课程与主档；如需上传领先的学习进度，可在下方单独授权进度合并。课程正文不参与写入。</div>''')
    t=t.replace("默认使用 drive.file 最小文件权限；跨应用新课读取可选择额外只读权限。多设备冲突时先选择保留哪一版，不会静默覆盖。","生产主档只读；冲突时停止合并，不会覆盖云端。")
    t=region(t,"function currentSettings(){","function canAutoSync","function currentSettings(){return {clientId:'android-native',publicationRead:true};}\n")
    t=replace_once(t,"foreground.markSynced();showSyncResult(","foreground.markSynced();syncTone(true);showSyncResult(")
    t=replace_once(t,"showSyncResult(err.message);toast(err.message);","syncTone(false);showSyncResult(syncError(err));toast(syncError(err));")
    t=replace_once(t,"async function replaceLocal(next){await store.replaceState(next);await reloadLocal();}", """async function replaceLocal(next,prior){
 if(prior&&prior.customLessons.length===next.customLessons.length&&prior.customLessons.every((l,i)=>l===next.customLessons[i]||equal(l,next.customLessons[i])))await store.saveProgress(next);
 else await store.replaceState(next);
 await reloadLocal();
}""")
    t=region(t,"async function performSync(){","function mergeStates",'''async function performSync(){
 for(let attempt=0;attempt<2;attempt++){
  try{return await syncSnapshot()}
  catch(err){if(attempt||err.message!=='主档读取期间发生变化')throw err}
 }
}
async function syncSnapshot(){
 if(!connected)throw Error('请先授权');
 const remote=await drive.findData(),baseline=remote,raw=await drive.readData(remote.id),stamp=await drive.getMetadata(remote.id);
 if(baseline.modifiedTime!==stamp.modifiedTime||baseline.size!==stamp.size||baseline.md5Checksum!==stamp.md5Checksum)throw Error('主档读取期间发生变化');
 if(raw?.app!=='LinguaDesk'||!Array.isArray(raw.state?.customLessons)||!Array.isArray(raw.lessonArchive))throw Error('旧档案变动或结构异常，本次未合并');
 const local=await store.fullState(),cloud=normalizeState(raw.state);for(const l of cloud.customLessons)checkConflict(local.customLessons,l);
 let merged=mergeStates(local,cloud);if((local.updatedAt||0)<=(cloud.updatedAt||0))merged.settings=cloud.settings;
 merged.updatedAt=Math.max(local.updatedAt||0,cloud.updatedAt||0);
 // Only separately authorized, validated progress can upload to the fixed archive.
 if(!await nativeRpc('progressWriteStatus'))productionProgressStatus='not-authorized';
 else if(matchesSnapshot(raw,merged,stamp))productionProgressStatus='already';
 else{
  const result=await submitProgress({includeState:true,progress:JSON.stringify(sandboxPayload(merged))});
  productionProgressStatus=result.uploaded?'synced':'already';
  const verified=result.verifiedState;
  if(!Array.isArray(verified?.customLessons))throw Error('进度上传后主档读取异常；保留本机');
  for(const l of verified.customLessons)checkConflict(merged.customLessons,l);
  merged=mergeStates(merged,normalizeState(verified));
 }
 if(local.customLessons.length===merged.customLessons.length)await replaceLocal(merged,local);else await replaceLocal(merged);
 const added=await pullPublished();if(!recentRows(recentBatch,lessons()).length)await initRecent();
 syncMeta={id:remote.id,lastSync:Date.now(),lastLocalStamp:state.updatedAt,lastRemoteStamp:raw.state.updatedAt||0};localStorage.setItem(SYNC_KEY,JSON.stringify(syncMeta));return added;
}
''')
    t=replace_once(t,"if(pendingCount())await retryPending();return performSync();","return performSync();")
    t=replace_once(t,"!syncBusy&&!importing&&!pendingCount()&&page","!syncBusy&&!importing&&page")
    t=region(t,"async function retryPending(){","async function handleAnswerSubmit","async function retryPending(){throw Error('Android 预览版只读；待上传课程保存在本机，请导出 JSON。');}\n")
    t=t.replace("学习进度已同步。","云端进度已读取；\' + (productionProgressStatus===\'synced\'?\'领先进度已合并上传。\':productionProgressStatus===\'already\'?\'云端已包含此设备进度。\':\'本机修改未上传，请点击「授权并上传领先进度」。\') + \'")
    t=t.replace('data-v2-migrate="1" ${connected&&!syncBusy?\'\':\'disabled\'}>构建并验证云端分科快照','data-v2-migrate="1" disabled>云端快照构建（预览版禁用）')
    t=t.replace('data-queue-retry="1" ${connected&&pendingCount()?\'\':\'disabled\'}>↻ 重试待同步课程','data-queue-retry="1" disabled>云端上传（预览版禁用）')
    t=t.replace("单课 JSON 优先保存在本机同步队列，自动尝试写入对应科目的独立增量分片。失败保留、可重试，成功必须经过云端回读验证。","单课 JSON 保存在本机，预览版不会上传云端。")
    t=t.replace("手动同步会优先重试待处理课；队列独立保存，不会因云端学习记录刷新而被删除。","待提交课程可导出 JSON；预览版不上传，队列独立保存。")
    t=region(t,"function saveLocalFile(text,name,type='application/json'){","async function importLessons","function saveLocalFile(text,name,type='application/json'){void nativeRpc('export',{text,name}).then(()=>toast('JSON 备份已保存')).catch(err=>toast(err.message));}\n")
    t=replace_once(t,"生产主档只读；冲突时停止合并，不会覆盖云端。</div></section>","课程正文只读，进度须经单独授权方可合并上传；先备份并回读验证。</div></section>${androidExtrasHtml()}")
    t=replace_once(t,"function bind(){document.addEventListener('click',async event=>{const t=event.target.closest('button,[data-flip]');if(!t)return;","function bind(){document.addEventListener('click',async event=>{const t=event.target.closest('button,[data-flip]');if(!t)return;if(t.dataset.androidAction){await androidAction(t);return;}")
    t=replace_once(t,"if('serviceWorker' in navigator&&location.protocol==='https:')","if(false&&'serviceWorker' in navigator&&location.protocol==='https:')")
    t=replace_once(t,"bind();render();foreground.start();","bind();nativeWidgetReady=true;render();foreground.start();installAndroidBridge();")
    t=replace_once(t,'updateBadge();}catch(err){console.error(\'LinguaDesk page render failed:\',err);','updateBadge();try{lookup.mount(content,page,activeLesson)}catch(error){console.warn("Lookup unavailable",error)}}catch(err){console.error(\'LinguaDesk page render failed:\',err);')
    t=replace_once(t,'function navigate(where){', '''import {createLookup} from './lookup-l2.js';
let lookupSaving=false;
const lookup=createLookup({
 catalog:()=>({version:catalogRows,visible:lessons()}),
 current:()=>({id:lessonId,view:document.querySelector('#content .lessonview'),lesson:activeLesson}),
 load:id=>store.getCourse(id),navigate:openLesson,name:langName,notify:toast,say:(text,lang)=>{const target=termSpeech(lang,text);if(target)speech(target.text,target.lang)},canSay:(text,lang)=>!!termSpeech(lang,text),has:isSaved,
 busy:()=>syncBusy||importing||answerSaving||lookupSaving,
 async add(lang,term,meaning,detail){
  if(syncBusy||importing||answerSaving||lookupSaving)throw Error('busy');
  if(isSaved(lang,term))return;
  lookupSaving=true;
  try{state.flashcards.push(makeCard(lang,term,meaning,detail));await save()}
  finally{lookupSaving=false}
 }
});
function navigate(where){''')
    # Replace the two-button legacy scheduler in the Android copy only.
    t=region(t,'function cards(){','const DATA_TABS=',(root/'android/web/review-ui-l3.js').read_text(encoding='utf-8')+'\n')
    t=replace_once(t,'${latestCourses()}','${reviewHome()}${latestCourses()}')
    t=replace_once(t,'待复习单词卡','到期复习卡')
    t=replace_once(t,'if(t.dataset.androidAction){','if(t.dataset.ld3){await reviewAction(t);return;}if(t.dataset.androidAction){')
    t=region(t,'if(t.dataset.review){','if(t.dataset.export){','\n')
    t=replace_once(t,"if(t.id==='foreground-sync'){","if(t.id==='ld3-budget'){try{review.setMinutes(Number(t.value));render()}catch{toast('新卡预算未保存')}return}if(t.id==='foreground-sync'){")
    t=replace_once(t,'activeLesson=l;render();if(l)prewarmPiper','activeLesson=l;const retry=prepareRetry(l);render();if(retry)requestAnimationFrame(focusRetry);if(l)prewarmPiper')
    t=replace_once(t,"if(l)prewarmPiper(l.lang);if(!l)toast","if(l)setTimeout(()=>{if(activeLesson===l&&!document.hidden)prewarmPiper(l.lang)},350);if(!l)toast")
    t=replace_once(t,'if(retakeQuiz){quizResults[activeQuizIndex]=r.correct;render();return;}', '''review.recordError(state,l,activeQuizIndex,q,quizInput,r.correct);
 if(retakeQuiz){
  answerSaving=true;
  try{await save();quizResults[activeQuizIndex]=r.correct;render();requestAnimationFrame(focusRetry)}
  finally{answerSaving=false}
  return;
 }''')
    t=replace_once(t,'${passed[i]&&count<items.length?', '''${result&&!result.correct?'<div class="controlrow"><button class="btn secondary" data-ld3="errors">已记入错题本 · 查看</button></div>':''}${passed[i]&&count<items.length?''')
    t=replace_once(t,'if(completed)toast(', 'if(!completed)requestAnimationFrame(focusRetry);if(completed)toast(')
    t=replace_once(t,'catalogRows=await store.summaries();\n // Recover', r'''catalogRows=await store.summaries();
 state.flashcards=state.flashcards.map(c=>review.replay(c));
 // Recover unresolved wrong answers from legacy versions, including single-question aliases.
 let recoveredError=false;
 const known=new Set(catalogRows.map(l=>l.id));
 for(const [key,a] of Object.entries(state.answers)){
  if(a?.correct!==false)continue;
  const match=/^(.*)::(\d+)$/.exec(key),id=match?match[1]:key,i=match?Number(match[2]):0;
  if(!known.has(id)||state.reviewErrors?.[id+'::'+i]||(!match&&state.answers[id+'::0']))continue;
  const lesson=await store.getCourse(id),question=lesson&&quizItems(lesson)[i];
  if(question){review.recordError(state,lesson,i,question,a.answer,false,a.updatedAt||0);recoveredError=true}
 }
 // Recover''')
    t=replace_once(t,'let recovered=false;for(const row of catalogRows)','let recovered=recoveredError;for(const row of catalogRows)')
    t=replace_once(t,'if(!prev||(card.lastReviewed||0)>=(prev.lastReviewed||0))cards.set(card.id,card)', '''const winner=!prev||(card.lastReviewed||0)>=(prev.lastReviewed||0)?card:prev;cards.set(card.id,card.fsrs6||prev?.fsrs6?review.mergeReview(prev,card,winner):winner)''')
    t=replace_once(t,'merged.flashcards=Array.from(cards.values());','merged.flashcards=Array.from(cards.values());if(local.reviewErrors)merged.reviewErrors=local.reviewErrors;else delete merged.reviewErrors;')
    t=replace_once(t,'function createBackNavigation(','''import {createAtlas} from './atlas-l5.js';
const atlas=createAtlas({
 rows:lessons,state:()=>state,load:id=>store.getCourse(id),
 busy:()=>syncBusy||importing||answerSaving||lookupSaving||extraActionBusy,
 jump:target=>lookup.go(target),toast
});
function createBackNavigation(''')
    t=replace_once(t,'lookup.mount(content,page,activeLesson)','lookup.mount(content,page,activeLesson);atlas.mount(content,page,activeLesson)')
    t=(root/"android/web/extras-inline.js").read_text(encoding="utf-8")+"\n"+t
    t+="""
function installAndroidBridge(){
 let openingClock=false;
 async function openClock(){
   if(openingClock)return;
   openingClock=true;
   try{
     publishNativeWidget();
     await nativeRpc('openClock');
     document.getElementById('theme-dialog')?.close();
   }catch(e){toast(e.message||'无法打开语言时钟')}
   finally{openingClock=false}
 }
 for(const id of ['clock-nav','clock-launcher'])document.getElementById(id)?.addEventListener('click',openClock);
 document.getElementById('theme-dialog')?.addEventListener('change',e=>{
   if(e.target.name==='theme-mode')queueMicrotask(publishNativeWidget);
 });
 publishNativeWidget();
 window.LinguaAndroidOpen=id=>{if(!id){navigate('home');return}if(lessons().some(l=>l.id===id))openLesson(id);else{navigate('library');toast('课程尚未同步，请先同步或导入。')}};
 window.LinguaAndroidBack=()=>{const dialogs=document.querySelectorAll('dialog[open]');if(dialogs.length){dialogs[dialogs.length-1].close();return true}if(page==='lesson'&&lookup.back())return true;if(window.LinguaImmersion?.get().focus){window.LinguaImmersion.setFocus(false);return true}if(page==='lesson'){navigate('library');return true}if(page!=='home'){navigate('home');return true}return false};
 new MutationObserver(()=>publishNativeWidget()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-mode']});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')publishNativeWidget()});
 setInterval(publishNativeWidget,60000);
 void nativeRpc('ready').then(()=>refreshAndroidExtras()).catch(()=>{});
 setInterval(refreshAndroidExtras,60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshAndroidExtras()});
}
"""
    file.write_text(t,encoding="utf-8")

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--repo",required=True);p.add_argument("--output",required=True)
    a=p.parse_args();prepare(a.repo,a.output)



