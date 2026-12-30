package com.linguadesk.preview

import android.app.Activity
import android.Manifest
import android.os.Build
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.webkit.*
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import androidx.webkit.ScriptHandler
import androidx.webkit.JavaScriptReplyProxy
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.util.concurrent.Executors

class MainActivity : ComponentActivity() {
    companion object {
        private const val ORIGIN="https://appassets.androidplatform.net"
        private const val ENTRY="$ORIGIN/assets/www/index.html"
        private const val MAX_EXPORT=24*1024*1024
    }
    private lateinit var web: WebView
    private lateinit var nativeSpeech: NativeSpeech
    private lateinit var piperSpeech: PiperSpeech
    private lateinit var japaneseSpeech: PiperSpeech
    private lateinit var voicevoxSpeech: VoicevoxSpeech
    private fun neuralSpeech(id: String): PiperSpeech? = when(id) {
        "", PiperSpeech.MIHAI.id -> piperSpeech
        PiperSpeech.JAPANESE.id -> japaneseSpeech
        else -> null
    }
    private val io=Executors.newSingleThreadExecutor()
    private val wallpaperIo=Executors.newFixedThreadPool(2)
    private lateinit var wallpapers: WallpaperStore
    private val drive=NativeDrive()
    private var ready=false
    private var systemModeBootstrap: ScriptHandler?=null
    private var bootstrapMode: String?=null
    private var pendingLesson: String?=null
    private var pendingAuth: ((Boolean,String)->Unit)?=null
    private var sandboxAuth=false
    private var progressWriteAuth=false
    private var pendingReminder: Pair<String,(Boolean)->Unit>?=null
    private var fileCallback: ValueCallback<Array<Uri>>?=null
    private var pendingExport: Pair<String,(Boolean,String)->Unit>?=null
    private var destroyed=false

    private var clockAppearancePending=false
    private val clockLauncher=registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        if(it.resultCode==Activity.RESULT_OK) {
            clockAppearancePending=true
            deliverClockAppearance()
        }
    }
    private fun deliverClockAppearance() {
        if(!ready || !clockAppearancePending || destroyed)return
        clockAppearancePending=false
        web.evaluateJavascript("document.getElementById('theme-launcher')?.click()",null)
    }
    private val authResult=registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { result ->
        if(result.resultCode!=Activity.RESULT_OK) finishAuth(false,"Google 授权已取消")
        else try { finishAuthorization(Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(result.data)) }
        catch(_: Exception){ finishAuth(false,"Google 授权失败；请检查 Android OAuth 配置") }
    }
    private val notificationPermission=registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val job=pendingReminder;pendingReminder=null
        if(job!=null){
            if(granted)try{StudyReminder.configure(this,true,job.first);job.second(true)}catch(_:Exception){job.second(false)}
            else job.second(false)
        }
        hideBars()
    }
    private val chooseFile=registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        fileCallback?.onReceiveValue(uri?.let { arrayOf(it) });fileCallback=null; hideBars()
    }
    private val createFile=registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val job=pendingExport;pendingExport=null
        if(job!=null){
            if(uri==null)job.second(false,"已取消导出")
            else io.execute {
                try { contentResolver.openOutputStream(uri,"w")?.use { it.write(job.first.toByteArray(Charsets.UTF_8)) } ?: error("无法写入")
                    runOnUiThread{job.second(true,"备份已保存")} }
                catch(_: Exception){runOnUiThread{job.second(false,"备份保存失败")}}
            }
        };hideBars()
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window,false)
        wallpapers=WallpaperStore(this)
        piperSpeech=PiperSpeech(this)
        japaneseSpeech=PiperSpeech(this,PiperSpeech.JAPANESE)
        voicevoxSpeech=VoicevoxSpeech(this)
        nativeSpeech=NativeSpeech(this)
        nativeSpeech.warm()
        web=WebView(this)
        setContentView(web)
        hideBars()
        pendingLesson=lessonFrom(intent)
        val loader=WebViewAssetLoader.Builder().addPathHandler("/assets/",WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.settings.apply {
            javaScriptEnabled=true;domStorageEnabled=true
            allowFileAccess=false;allowContentAccess=true // SAF-selected URI only; content navigation is blocked
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs=false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs=false
            mixedContentMode=WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptCanOpenWindowsAutomatically=false;setSupportMultipleWindows(false)
            mediaPlaybackRequiresUserGesture=false // Only trusted bundled app; persistent user audio toggle.
        }
        // No unsafe addJavascriptInterface fallback. Only bundled main-frame origin can call native.
        if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
            WebViewCompat.addWebMessageListener(web,"LinguaNative",setOf(ORIGIN)) { _,message,origin,mainFrame,reply ->
                if(mainFrame && PreviewPolicy.isTrustedOrigin(origin.scheme,origin.host,origin.port) && web.url?.startsWith("$ORIGIN/assets/www/")==true)
                    receive(message.data ?: "",reply)
            }
        } else Toast.makeText(this,"请更新 Android System WebView；小组件与原生同步暂不可用",Toast.LENGTH_LONG).show()
        web.webViewClient=object: WebViewClientCompat(){
            override fun shouldInterceptRequest(view: WebView,request: WebResourceRequest): WebResourceResponse? {
                val uri=request.url
                val local=uri.scheme=="https" && uri.host=="appassets.androidplatform.net"
                if(!local)return null
                val path=uri.path.orEmpty()
                val resource=if(path.startsWith("/wallpapers/")) wallpapers.serve(path.removePrefix("/wallpapers/")) else loader.shouldInterceptRequest(uri)
                return resource ?: WebResourceResponse("text/plain","UTF-8",404,"Not Found",mapOf("Cache-Control" to "no-store"),ByteArrayInputStream(ByteArray(0)))
            }
            override fun shouldOverrideUrlLoading(view: WebView,request: WebResourceRequest): Boolean {
                val uri=request.url
                if(uri.scheme=="https" && uri.host=="appassets.androidplatform.net" && uri.path?.startsWith("/assets/www/")==true)return false
                if(request.isForMainFrame && request.hasGesture() && uri.scheme=="https"){
                    try{startActivity(Intent(Intent.ACTION_VIEW,uri))}catch(_:Exception){}
                }
                return true
            }
            override fun onPageStarted(view: WebView,url: String?,favicon: android.graphics.Bitmap?){ready=false;nativeSpeech.stop();piperSpeech.stop();japaneseSpeech.stop();voicevoxSpeech.stop();super.onPageStarted(view,url,favicon)}
            override fun onPageFinished(view: WebView,url: String?) {
                super.onPageFinished(view,url);publishSystemMode()
            }
            override fun onReceivedSslError(view: WebView,handler: SslErrorHandler,error: android.net.http.SslError){handler.cancel()}
        }
        web.webChromeClient=object: WebChromeClient(){
            override fun onShowFileChooser(view: WebView,callback: ValueCallback<Array<Uri>>,params: WebChromeClient.FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null);fileCallback=callback
                chooseFile.launch(arrayOf("application/json","text/plain","application/octet-stream"));return true
            }
            override fun onPermissionRequest(request: PermissionRequest){request.deny()}
        }
        onBackPressedDispatcher.addCallback(this,object: OnBackPressedCallback(true){
            override fun handleOnBackPressed(){
                if(!ready){moveTaskToBack(true);return}
                web.evaluateJavascript("window.LinguaAndroidBack ? window.LinguaAndroidBack() : false") { result ->
                    if(result!="true")moveTaskToBack(true)
                    hideBars()
                }
            }
        })
        publishSystemMode() // Seed document-start state before the first paint.
        web.loadUrl(ENTRY)
    }
    /** The WebView uses a fixed light native shell, so its media query is not
     * the Android system night mode. Send only the whitelisted resolved value.
     * Keep the WebView alive across uiMode changes; never reload a lesson. */
    private fun publishSystemMode(config: Configuration = resources.configuration) {
        if (!::web.isInitialized || destroyed) return
        val mode=SystemAppearance.resolve(config.uiMode) ?: return
        val quoted=JSONObject.quote(mode)
        if (bootstrapMode!=mode && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            systemModeBootstrap?.remove()
            systemModeBootstrap=WebViewCompat.addDocumentStartJavaScript(
                web,"if(window===window.top){window.__ldNativeSystemMode=$quoted;}",setOf(ORIGIN))
            bootstrapMode=mode
        }
        if (web.url?.startsWith("$ORIGIN/assets/www/")==true)
            web.evaluateJavascript("window.__ldNativeSystemMode=$quoted;window.LinguaTheme?.setSystemMode?.($quoted)",null)
    }
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        publishSystemMode(newConfig)
        hideBars()
    }
    private fun lessonFrom(intent:Intent?): String? = intent?.getStringExtra("widgetLesson")?.takeIf { it.isEmpty()||Regex("[A-Za-z0-9_-]{1,120}").matches(it) }
    override fun onNewIntent(intent:Intent){super.onNewIntent(intent);setIntent(intent);pendingLesson=lessonFrom(intent);deliverLesson();hideBars()}
    private fun deliverLesson(){
        val lesson=pendingLesson ?: return
        if(!ready)return
        pendingLesson=null
        web.evaluateJavascript("window.LinguaAndroidOpen && window.LinguaAndroidOpen("+JSONObject.quote(lesson)+")",null)
    }
    private fun hideBars(){
        if(!::web.isInitialized||isFinishing)return
        WindowCompat.getInsetsController(window,web).apply{
            systemBarsBehavior=WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsetsCompat.Type.systemBars())
        }
    }
    override fun onResume(){super.onResume();WidgetStore.refresh(this);ThemeMusicService.foregroundUi=true;if(::web.isInitialized){web.onResume();hideBars();publishSystemMode();web.evaluateJavascript("window.LinguaWallpaper && window.LinguaWallpaper.refresh(); window.dispatchEvent(new Event('ld-tts-resume')); window.dispatchEvent(new Event('ld-study-resume'))",null)}}
    override fun onPause(){ThemeMusicService.foregroundUi=false;if(::nativeSpeech.isInitialized)nativeSpeech.stop();if(::piperSpeech.isInitialized)piperSpeech.stop();if(::japaneseSpeech.isInitialized)japaneseSpeech.stop();if(::voicevoxSpeech.isInitialized)voicevoxSpeech.stop();if(::web.isInitialized){
            web.evaluateJavascript("window.dispatchEvent(new Event('ld-study-pause'))",null)
            web.onPause()
        }
        super.onPause()}
    override fun onWindowFocusChanged(hasFocus:Boolean){super.onWindowFocusChanged(hasFocus);if(hasFocus){hideBars();if(::web.isInitialized){publishSystemMode();web.evaluateJavascript("window.LinguaImmersion?.refreshMusic?.()",null)}}}
    private fun finishAuth(ok:Boolean,message:String){val callback=pendingAuth;pendingAuth=null;sandboxAuth=false;progressWriteAuth=false;callback?.invoke(ok,message);hideBars()}
    private fun finishAuthorization(result:AuthorizationResult){
        val token=result.accessToken
        if(progressWriteAuth){
            if(token.isNullOrBlank()||!result.grantedScopes.contains(NativeDrive.PROGRESS_WRITE_SCOPE)){
                finishAuth(false,"未授予进度写入权限；生产档案保持只读");return
            }
            // Identity verification calls Drive about.get for both tokens.
            // It must not block the Android main thread.
            io.execute {
                try {
                    drive.connectProgressWrite(token)
                    runOnUiThread { finishAuth(true,"已验证同一 Google 账号，可上传领先进度；课程正文仍受保护") }
                } catch(e:Exception) {
                    runOnUiThread { finishAuth(false,e.message ?: "Google Drive 账号验证失败，未上传") }
                }
            }
            return
        }
        if(sandboxAuth){
            @Suppress("DEPRECATION")
            val account=result.toGoogleSignInAccount()?.account?.name
            if(token.isNullOrBlank()||account.isNullOrBlank()||!result.grantedScopes.contains(SandboxSync.SCOPE)){
                finishAuth(false,"测试同步授权未完成");return
            }
            try{SandboxSync.enable(this,account);finishAuth(true,"已启用隔离测试同步")}
            catch(_:Exception){finishAuth(false,"测试同步未启用，请关闭后重试")}
            return
        }
        if(token.isNullOrBlank()||!result.grantedScopes.contains(NativeDrive.READ_SCOPE)){finishAuth(false,"未授予 Google Drive 只读权限");return}
        try { drive.connect(token) }
        catch(e:Exception){finishAuth(false,e.message ?: "无法确认 Google 账户");return}
        finishAuth(true,"已授权只读同步")
    }
    private fun authorize(sandbox:Boolean=false,progressWrite:Boolean=false,callback:(Boolean,String)->Unit){
        if(pendingAuth!=null){callback(false,"授权正在进行");return}
        pendingAuth=callback;sandboxAuth=sandbox;progressWriteAuth=progressWrite
        val scope=when { sandbox->SandboxSync.SCOPE; progressWrite->NativeDrive.PROGRESS_WRITE_SCOPE; else->NativeDrive.READ_SCOPE }
        val builder=AuthorizationRequest.builder().setRequestedScopes(listOf(Scope(scope)))
        if(sandbox)SandboxSync.account(this)?.let{builder.setAccount(android.accounts.Account(it,"com.google"))}
        val req=builder.build()
        Identity.getAuthorizationClient(this).authorize(req).addOnSuccessListener { result ->
            try{if(result.hasResolution()){
                val intent=result.pendingIntent ?: error("授权窗口不可用")
                authResult.launch(IntentSenderRequest.Builder(intent).build())
            } else finishAuthorization(result)}catch(_:Exception){finishAuth(false,"授权窗口无法打开")}
        }.addOnFailureListener{finishAuth(false,"Google 授权不可用，请确认同项目 Android OAuth 客户端和签名配置")}
    }
    private fun receive(raw:String,reply:JavaScriptReplyProxy){
        if(raw.length>MAX_EXPORT*2)return
        val req=try{JSONObject(raw)}catch(_:Exception){return}
        val id=req.optString("id").takeIf{it.length in 1..80}?:return
        val args=req.optJSONObject("args")?:JSONObject()
        fun respond(ok:Boolean,value:Any?=null,error:String?=null){
            if(destroyed)return
            try{reply.postMessage(JSONObject().put("id",id).put("ok",ok).put("value",value?:JSONObject.NULL).put("error",error?:JSONObject.NULL).toString())}catch(_:Exception){}
        }
        when(req.optString("method")){
            "syncTone" -> {
                val success=args.optBoolean("success")
                runCatching {
                    val tone=android.media.ToneGenerator(android.media.AudioManager.STREAM_MUSIC,55)
                    val handler=android.os.Handler(android.os.Looper.getMainLooper())
                    handler.postDelayed({ tone.release() },1000L)
                    tone.startTone(if(success) android.media.ToneGenerator.TONE_PROP_ACK else android.media.ToneGenerator.TONE_PROP_NACK, 650)
                }
                respond(true,true)
            }
            "musicSet" -> try{ThemeMusicService.configure(this,args);respond(true,true)}catch(_:Exception){respond(false,error="原生音乐暂不可用，请返回学习台后重试")}
            "musicStatus" -> respond(true,ThemeMusicService.state())
            "ttsVoices" -> nativeSpeech.info { respond(true,it) }
            "ttsSpeak" -> {piperSpeech.stop();japaneseSpeech.stop();voicevoxSpeech.stop();nativeSpeech.speak(args.optString("text"),args.optString("locale"),args.optString("voice"),
                args.optDouble("rate",1.0),args.optDouble("pitch",1.0)) { error ->
                if(error==null)respond(true,true)else respond(false,error=error)
            }}
            "ttsStop" -> {nativeSpeech.stop();piperSpeech.stop();japaneseSpeech.stop();voicevoxSpeech.stop();respond(true,true)}
            "piperStatus" -> neuralSpeech(args.optString("id"))?.let { respond(true,it.status()) } ?: respond(false,error="未知语音模型")
            "piperInstall" -> if(neuralSpeech(args.optString("id"))?.install(args.optString("id"))==true)respond(true,true)else respond(false,error="模型安装正在进行或请求无效")
            "piperRemove" -> if(neuralSpeech(args.optString("id"))?.remove(args.optString("id"))==true)respond(true,true)else respond(false,error="模型正在使用或请求无效")
            "piperWarm" -> {
                val engine=neuralSpeech(args.optString("id"))
                if(engine==null)respond(false,error="未知语音模型") else { engine.warm(args.optString("id"));respond(true,true) }
            }
            "piperSpeakSequence" -> {
                val arr=args.optJSONArray("lines")
                if(arr==null||arr.length() !in 1..20||args.optString("id")!=PiperSpeech.MIHAI.id) {
                    respond(false,error="无效的 Piper 对话请求");return
                }
                val lines=(0 until arr.length()).map { arr.opt(it) as? String ?: "" }
                nativeSpeech.stop();japaneseSpeech.stop();voicevoxSpeech.stop()
                piperSpeech.speakSequence(PiperSpeech.MIHAI.id,lines,args.optDouble("rate",1.0),{ line,state ->
                    if(!destroyed)try {
                        reply.postMessage(JSONObject().put("id",id).put("event","progress")
                            .put("value",JSONObject().put("line",line).put("stage",state)).toString())
                    } catch(_:Exception) {}
                }) { error -> if(error==null)respond(true,true)else respond(false,error=error) }
            }
            "piperSpeak" -> {
                val engine=neuralSpeech(args.optString("id"))
                if(engine==null){respond(false,error="未知语音模型");return}
                nativeSpeech.stop();voicevoxSpeech.stop()
                if(engine===piperSpeech)japaneseSpeech.stop() else piperSpeech.stop()
                engine.speak(args.optString("id"),args.optString("text"),args.optDouble("rate",1.0),args.optInt("sid",if(engine===japaneseSpeech)5 else 0)) { error ->
                    if(error==null)respond(true,true)else respond(false,error=error)
                }
            }
            "voicevoxStatus" -> respond(true,voicevoxSpeech.status())
            "voicevoxInstall" -> if(voicevoxSpeech.install(args.optBoolean("consent",false)))respond(true,true)else respond(false,error="VOICEVOX 安装正在进行或尚未确认使用条款")
            "voicevoxRemove" -> if(voicevoxSpeech.remove())respond(true,true)else respond(false,error="VOICEVOX 模型正在使用")
            "voicevoxWarm" -> {voicevoxSpeech.warm(args.optInt("sid",VoicevoxSpeech.DEFAULT_STYLE));respond(true,true)}
            "voicevoxSpeak" -> {
                nativeSpeech.stop();piperSpeech.stop();japaneseSpeech.stop()
                voicevoxSpeech.speak(args.optString("text"),args.optDouble("rate",1.0),args.optInt("sid",VoicevoxSpeech.DEFAULT_STYLE)){error->
                    if(error==null)respond(true,true)else respond(false,error=error)
                }
            }
            "ttsSettings" -> if(nativeSpeech.openSettings())respond(true,true)else respond(false,error="请在手机设置中搜索「文字转语音」或「文本转语音」")
            "hardwareStatus" -> respond(true,JSONObject().put("accelerated",web.isHardwareAccelerated))
            "ready" -> {ready=true;publishSystemMode();respond(true,true);web.post{deliverLesson();deliverClockAppearance()}}
            "openClock" -> try {
                clockLauncher.launch(Intent(this,com.linguadesk.preview.clock.LanguageClockActivity::class.java))
                respond(true,true)
            } catch(_:Exception) { respond(false,error="无法打开语言时钟") }
            "widget" -> try{WidgetStore.save(this,args.getString("snapshot"));respond(true,true)}catch(_:Exception){respond(false,error="小组件数据格式错误")}
            "authorize" -> authorize { ok,msg -> if(ok)respond(true,true)else respond(false,error=msg) }
            "disconnect" -> {drive.disconnect();respond(true,true)}
            "authorizeProgressWrite" -> authorize(progressWrite=true){ok,msg->if(ok)respond(true,true)else respond(false,error=msg)}
            "progressWriteStatus" -> respond(true,drive.canWriteProgress())
            "progressSyncWrite" -> {
                val raw=args.optString("progress")
                io.execute {
                    try { val result=drive.syncProgress(raw,args.optBoolean("includeState"));runOnUiThread{respond(true,result)} }
                    catch(e:Exception){runOnUiThread{respond(false,error=e.message?.take(180) ?: "进度上传失败，本机学习记录未修改")}}
                }
            }
            "sandboxStatus" -> respond(true,SandboxSync.status(this))
            "sandboxEnable" -> authorize(true){ok,msg->if(ok)respond(true,SandboxSync.status(this))else respond(false,error=msg)}
            "sandboxDisable" -> {SandboxSync.disable(this);respond(true,SandboxSync.status(this))}
            "sandboxRead" -> io.execute{
                try{val p=SandboxSync.progress(this);runOnUiThread{respond(true,p)}}catch(_:Exception){runOnUiThread{respond(false,error="测试进度读取失败，本机未更改")}}
            }
            "sandboxOffer" -> {
                val raw=args.optString("progress")
                io.execute{
                    try{
                        val before=SandboxProgress.stable(SandboxSync.progress(this))
                        val merged=SandboxSync.offer(this,raw)
                        val advanced=SandboxProgress.stable(merged)!=before
                        if(advanced)SandboxSync.now(this)
                        runOnUiThread{respond(true,JSONObject().put("saved",true).put("queued",advanced))}
                    }catch(_:Exception){runOnUiThread{respond(false,error="测试进度保存失败，本机未更改")}}
                }
            }
            "sandboxNow" -> {SandboxSync.now(this);respond(true,SandboxSync.status(this))}
            "reminderStatus" -> respond(true,StudyReminder.status(this))
            "reminderConfigure" -> {
                val enable=args.optBoolean("enabled");val time=args.optString("time","15:00")
                try{
                    require(time.matches(Regex("[0-9]{2}:[0-9]{2}")));java.time.LocalTime.parse(time)
                    if(enable&&Build.VERSION.SDK_INT>=33&&!StudyReminder.permitted(this)){
                        if(pendingReminder!=null){respond(false,error="通知授权正在进行");return}
                        pendingReminder=time to { ok->if(ok)respond(true,StudyReminder.status(this))else respond(false,error="未授予通知权限") }
                        notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }else{
                        StudyReminder.configure(this,enable,time);respond(true,StudyReminder.status(this))
                    }
                }catch(_:Exception){respond(false,error="提醒设置未保存，请检查时间与通知权限")}
            }
            "wallpaperCached", "wallpaperRefresh" -> {
                val key=args.optString("key")
                if(!WallpaperPolicy.validKey(key)){respond(false,error="不支持的壁纸主题");return}
                val refresh=req.optString("method")=="wallpaperRefresh"
                wallpaperIo.execute {
                    val before=if(refresh)wallpapers.cached(key)?.optString("sha256") else null
                    val result=try{if(refresh)wallpapers.refresh(key)else wallpapers.cached(key)}catch(_:Exception){null}
                    if(refresh&&result!=null&&result.optString("sha256")!=before)WidgetStore.refreshWallpaper(this,key)
                    runOnUiThread{respond(true,result)}
                }
            }
            "driveGet" -> {
                val path=args.optString("path")
                io.execute { try{val data=drive.get(path);runOnUiThread{respond(true,data)}}catch(e:Exception){runOnUiThread{respond(false,error=e.message?.take(180) ?: "Drive 读取失败")}} }
            }
            "export" -> {
                if(pendingExport!=null){respond(false,error="请先完成当前导出");return}
                val text=args.optString("text");val name=args.optString("name").take(120).replace(Regex("[/\\\\]"),"_")
                if(text.toByteArray().size>MAX_EXPORT||!name.endsWith(".json")){respond(false,error="预览版仅允许 24MB 以内 JSON 导出");return}
                pendingExport=text to { ok,msg -> if(ok)respond(true,msg)else respond(false,error=msg) }
                try{createFile.launch(name)}catch(_:Exception){pendingExport=null;respond(false,error="文件保存窗口无法打开")}
            }
            else->respond(false,error="不支持的原生操作")
        }
    }
    override fun onTrimMemory(level:Int){super.onTrimMemory(level);if(level>=android.content.ComponentCallbacks2.TRIM_MEMORY_BACKGROUND && ::piperSpeech.isInitialized){piperSpeech.trim();japaneseSpeech.trim();voicevoxSpeech.trim()}}
    override fun onDestroy(){
        destroyed=true;if(::piperSpeech.isInitialized)piperSpeech.close();if(::japaneseSpeech.isInitialized)japaneseSpeech.close();if(::voicevoxSpeech.isInitialized)voicevoxSpeech.close();if(::nativeSpeech.isInitialized)nativeSpeech.close();drive.disconnect();io.shutdownNow();wallpaperIo.shutdownNow()
        if(::web.isInitialized){systemModeBootstrap?.remove();web.stopLoading();web.destroy()}
        super.onDestroy()
    }
}

