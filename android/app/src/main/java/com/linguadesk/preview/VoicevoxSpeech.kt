package com.linguadesk.preview

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import jp.hiroshiba.voicevoxcore.AccelerationMode
import jp.hiroshiba.voicevoxcore.blocking.Onnxruntime
import jp.hiroshiba.voicevoxcore.blocking.OpenJtalk
import jp.hiroshiba.voicevoxcore.blocking.Synthesizer
import jp.hiroshiba.voicevoxcore.blocking.VoiceModelFile
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledThreadPoolExecutor
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import java.util.zip.GZIPInputStream

/** Official, on-device VOICEVOX. VVM downloads are explicitly authorized by the user.
 * Only the synthesis worker owns the synthesizer and loaded model; never shares JNI state. */
internal class VoicevoxSpeech(context: Context) {
    companion object {
        const val ID="ja-voicevox-016"
        const val DEFAULT_STYLE=13
        const val RATE=24000
        const val DOWNLOAD_BYTES=147507807L
        const val CREDIT="VOICEVOX:青山龍星 / VOICEVOX:麒ヶ島宗麟"
        private const val VVM_ROOT="https://github.com/VOICEVOX/voicevox_vvm/releases/download/0.16.4/"
        private const val DICT_FOLDER="open_jtalk_dic_utf_8-1.11"
        private val STYLES=mapOf(13 to "ノーマル",81 to "熱血",82 to "不機嫌",83 to "喜び",84 to "しっとり",85 to "かなしみ",86 to "囁き",53 to "ノーマル")
        private const val CACHE_LIMIT=12*1024*1024
        private const val INSTALL_MARKER="voicevox-0.16.3-vvm-0.16.4"
        fun validStyle(sid:Int)=sid in STYLES
        fun modelFor(sid:Int)=if(sid==53)"12.vvm" else "15.vvm"
    }
    private data class Asset(val name:String,val url:String,val size:Long,val sha:String)
    private val app=context.applicationContext
    private val main=Handler(Looper.getMainLooper())
    private val root=File(app.noBackupFilesDir,"voicevox-ja")
    private val models=listOf(
        Asset("12.vvm",VVM_ROOT+"12.vvm",58213390L,"5961b7f7eecec1be9eb38c0868898483d9582e490e9d9631dca9ea5018bd0e70"),
        Asset("15.vvm",VVM_ROOT+"15.vvm",65647574L,"1caa2a42417f6b9bbb1a3c8ec1370724d7e153862b4d12f8c317c4e37cea786f")
    )
    private val dict:Asset by lazy {
        val d=app.assets.open("voicevox/dictionary.json").bufferedReader().use{JSONObject(it.readText())}
        val url="https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz"
        check(d.getString("url")==url && d.getLong("size")==23646843L)
        val hash=d.getString("sha256");check(hash.matches(Regex("[0-9a-f]{64}")))
        Asset("dictionary.tar.gz",url,23646843L,hash)
    }
    private val worker=ScheduledThreadPoolExecutor(1){r->Thread(r,"LD-VOICEVOX-synthesis")}.apply{removeOnCancelPolicy=true;setExecuteExistingDelayedTasksAfterShutdownPolicy(false)}
    private val audioWorker=Executors.newSingleThreadExecutor{r->Thread(r,"LD-VOICEVOX-audio")}
    private val downloader=Executors.newSingleThreadExecutor{r->Thread(r,"LD-VOICEVOX-download")}
    private val epoch=AtomicLong()
    private val installing=AtomicBoolean(false)
    private val warming=AtomicBoolean(false)
    private val idleGeneration=AtomicLong()
    private var idleTask:ScheduledFuture<*>?=null
    @Volatile private var closed=false
    @Volatile private var stage="idle"
    @Volatile private var lastError=""
    @Volatile private var progress=0
    @Volatile private var activeDownload:HttpURLConnection?=null
    @Volatile private var ready=false
    @Volatile private var firstAudioMs=0L
    @Volatile private var initMs=0L
    @Volatile private var cachedChunks=0
    @Volatile private var generatedChunks=0
    @Volatile private var underflows=0
    private var engine:Synthesizer?=null
    private var loadedId:UUID?=null
    private var loadedFile=""
    private data class Key(val text:String,val sid:Int,val speed:Double)
    private val cache=LinkedHashMap<Key,ShortArray>(16,.75f,true)
    private var cacheBytes=0

    private fun installed()=runCatching {
        File(root,".verified").readText()==INSTALL_MARKER &&
            models.all{File(root,it.name).let{f->f.isFile&&f.length()==it.size}} &&
            File(root,"$DICT_FOLDER/sys.dic").isFile && File(root,"$DICT_FOLDER/matrix.bin").isFile
    }.getOrDefault(false)
    fun status()=JSONObject().put("id",ID).put("family","voicevox").put("lang","ja-JP").put("name","VOICEVOX")
        .put("installed",installed()).put("ready",ready).put("busy",installing.get()).put("stage",stage)
        .put("progress",progress).put("error",lastError).put("credit",CREDIT).put("firstAudioMs",firstAudioMs)
        .put("initMs",initMs).put("cachedChunks",cachedChunks).put("generatedChunks",generatedChunks).put("underflows",underflows)
        .put("archiveBytes",DOWNLOAD_BYTES)
    fun install(consent:Boolean):Boolean {
        if(!consent||closed||!installing.compareAndSet(false,true))return false
        if(installed()){installing.set(false);return true}
        lastError="";stage="downloading";progress=0
        downloader.execute{
            val temp=File(root.parentFile,".voicevox-install")
            try {
                check(root.parentFile!!.usableSpace>350L*1024*1024){"手机剩余空间不足（需要约 350 MB）"}
                temp.deleteRecursively();check(temp.mkdirs())
                var completed=0L
                for(asset in models+dict){
                    val target=File(temp,asset.name)
                    download(asset,target,completed);completed+=asset.size
                }
                stage="verifying"
                extractDict(File(temp,dict.name),temp)
                File(temp,dict.name).delete()
                check(!closed)
                File(temp,".verified").writeText(INSTALL_MARKER)
                if(root.exists())check(root.deleteRecursively())
                check(temp.renameTo(root));check(installed())
                progress=100;stage="installed"
            }catch(e:Exception){lastError=e.message?.take(180)?:"VOICEVOX 安装失败";stage="error"}
            finally{activeDownload=null;temp.deleteRecursively();installing.set(false)}
        }
        return true
    }
    private fun download(asset:Asset,target:File,previous:Long){
        var url=URL(asset.url);var connection:HttpURLConnection?=null
        try {
            for(attempt in 0..5){
                check(url.protocol=="https"&&(url.host=="github.com"||url.host.endsWith(".githubusercontent.com"))){"非预期下载地址"}
                val c=url.openConnection() as HttpURLConnection;connection=c;activeDownload=c
                c.instanceFollowRedirects=false;c.connectTimeout=20000;c.readTimeout=30000
                c.setRequestProperty("User-Agent","LinguaDesk/RC18");c.setRequestProperty("Accept-Encoding","identity")
                val code=c.responseCode
                if(code in 300..399){
                    url=URL(url,c.getHeaderField("Location")?:error("下载重定向无效"));c.disconnect();connection=null
                }else{check(code==200){"模型下载失败（HTTP $code）"};break}
            }
            val c=connection?:error("下载重定向过多")
            val digest=MessageDigest.getInstance("SHA-256")
            var total=0L
            c.inputStream.use{input->target.outputStream().buffered().use{out->
                val b=ByteArray(65536)
                while(true){
                    check(!closed&&!Thread.currentThread().isInterrupted){"安装已停止"}
                    val n=input.read(b);if(n<0)break
                    total+=n;check(total<=asset.size);digest.update(b,0,n);out.write(b,0,n)
                    progress=((previous+total)*100/DOWNLOAD_BYTES).toInt().coerceIn(0,99)
                }
            }}
            check(total==asset.size&&digest.digest().joinToString(""){"%02x".format(it.toInt() and 255)}==asset.sha){"VOICEVOX 文件校验失败：${asset.name}"}
        }finally{connection?.disconnect();activeDownload=null}
    }
    private fun extractDict(archive:File,temp:File){
        val base=temp.canonicalFile;var total=0L;var count=0
        TarArchiveInputStream(GZIPInputStream(archive.inputStream().buffered())).use{tar->
            while(true){
                check(!closed);val e=tar.nextTarEntry?:break
                check(++count<=10000)
                val name=e.name.removePrefix("./").trimEnd('/')
                check(name==DICT_FOLDER||name.startsWith("$DICT_FOLDER/"))
                check(name.split('/').none{it.isEmpty()||it==".."||it=="."})
                check(!e.isSymbolicLink&&!e.isLink&&(e.isDirectory||e.isFile))
                val f=File(base,name).canonicalFile;check(f.path.startsWith(base.path+File.separator))
                if(e.isDirectory){check(f.mkdirs()||f.isDirectory);continue}
                check(e.size>=0&&e.size<=160L*1024*1024-total&&!f.exists())
                check(f.parentFile!!.mkdirs()||f.parentFile!!.isDirectory)
                var copied=0L
                f.outputStream().buffered().use{out->
                    val b=ByteArray(65536)
                    while(true){check(!closed);val n=tar.read(b);if(n<0)break;copied+=n;total+=n;check(copied<=e.size&&total<=160L*1024*1024);out.write(b,0,n)}
                }
                check(copied==e.size)
            }
        }
        check(File(temp,"$DICT_FOLDER/sys.dic").isFile&&File(temp,"$DICT_FOLDER/matrix.bin").isFile)
    }
    private fun prepare(sid:Int):Synthesizer {
        check(installed()){"请在语音设置中安装 VOICEVOX（约 148 MB）"}
        val model=modelFor(sid)
        if(engine!=null&&loadedFile==model&&loadedId!=null)return engine!!
        stage="warming";val start=SystemClock.elapsedRealtime()
        val core=engine?:Synthesizer.builder(Onnxruntime.loadOnce().filename("libvoicevox_onnxruntime.so").perform(),OpenJtalk(File(root,DICT_FOLDER).absolutePath))
            .accelerationMode(AccelerationMode.CPU).build().also{engine=it}
        loadedId?.let{core.unloadVoiceModel(it)}
        loadedId=null;loadedFile="";ready=false
        VoiceModelFile(File(root,model).absolutePath).use{v->
            val who=if(sid==53)"麒ヶ島宗麟" else "青山龍星"
            val expected=if(sid==53)mapOf(53 to "ノーマル") else STYLES.filterKeys{it!=53}
            val actual=v.metas.filter{it.name==who}.flatMap{it.styles.toList()}.associate{it.id to it.name}
            check(expected.all{actual[it.key]==it.value}){"VOICEVOX 音色编号不符合预期"}
            core.loadVoiceModel(v);loadedId=v.id
        }
        loadedFile=model;ready=true;lastError="";stage="ready";initMs=SystemClock.elapsedRealtime()-start
        return core
    }
    fun warm(sid:Int){
        if(closed||!validStyle(sid)||!installed()||installing.get()||!warming.compareAndSet(false,true))return
        val ticket=epoch.get()
        worker.execute{
            try{if(active(ticket))prepare(sid)}
            catch(e:Exception){lastError=e.message?.take(180)?:"VOICEVOX 初始化失败";stage="error"}
            catch(_:LinkageError){lastError="VOICEVOX 原生运行库无法加载（需 ARM64 或 x86_64）";stage="error"}
            finally{warming.set(false);unloadLater()}
        }
    }
    private fun active(ticket:Long)=!closed&&epoch.get()==ticket
    fun speak(text:String,rate:Double,sid:Int,callback:(String?)->Unit){
        if(closed||text.isBlank()||text.length>4000||!rate.isFinite()||!validStyle(sid)){callback("无效的 VOICEVOX 请求");return}
        if(!installed()||installing.get()){callback("请在语音设置中安装 VOICEVOX（约 148 MB）");return}
        val ticket=epoch.incrementAndGet();idleGeneration.incrementAndGet();val start=SystemClock.elapsedRealtime()
        worker.execute{
            var failure:String?=null
            try{
                check(active(ticket)){"朗读已停止"}
                val core=prepare(sid)
                check(active(ticket)){"朗读已停止"}
                playUtterance(core,JapaneseSpeechPlanner.explicit(text),rate.coerceIn(.5,1.25),sid,ticket,start)
            }catch(e:Exception){failure=e.message?.take(180)?:"VOICEVOX 合成失败"}
            catch(_:LinkageError){failure="VOICEVOX 原生运行库无法加载"}
            finally{stage=if(ready)"ready" else if(installed())"installed" else "idle";unloadLater();main.post{callback(failure)}}
        }
    }
    private fun generate(core:Synthesizer,text:String,sid:Int,speed:Double):ShortArray{
        val key=Key(text,sid,speed)
        cache[key]?.let{cachedChunks++;return it}
        // Preserve the original contextual text and grammatical particles for Open JTalk.
        val q=core.createAudioQuery(text,sid)
        q.speedScale=speed;q.prePhonemeLength=.025;q.postPhonemeLength=.12
        q.outputSamplingRate=RATE;q.outputStereo=false
        val pcm=VoicevoxWav.decode(core.synthesis(q,sid).perform())
        generatedChunks++
        val bytes=pcm.size.toLong()*2
        if(bytes<=CACHE_LIMIT){
            while(cacheBytes+bytes>CACHE_LIMIT&&cache.isNotEmpty()){
                val i=cache.entries.iterator();val e=i.next();cacheBytes-=e.value.size*2;i.remove()
            }
            cache[key]=pcm;cacheBytes+=bytes.toInt()
        }
        return pcm
    }
    private fun playUtterance(core:Synthesizer,text:String,speed:Double,sid:Int,ticket:Long,start:Long){
        val deadline=start+155000L
        val chunks=JapaneseSpeechPlanner.chunks(text);check(chunks.isNotEmpty())
        val q=ArrayBlockingQueue<ShortArray>(2)
        val done=AtomicBoolean(false);val abort=AtomicBoolean(false)
        fun live()=active(ticket)&&!abort.get()&&SystemClock.elapsedRealtime()<deadline
        firstAudioMs=0;cachedChunks=0;generatedChunks=0;underflows=0;stage="synthesizing"
        val player=audioWorker.submit{
            var track:AudioTrack?=null;var submitted=0L;var waiting=false
            try{
                while(live()){
                    if(done.get()&&q.isEmpty())break
                    val samples=q.poll(30,TimeUnit.MILLISECONDS)
                    if(samples==null){
                        if(track!=null&&submitted>0&&!done.get()&&!waiting&&(track!!.playbackHeadPosition.toLong() and 0xffffffffL)>=submitted){
                            waiting=true;underflows++;stage="synthesizing"
                        }
                        continue
                    }
                    if(!live())break
                    waiting=false
                    val t=track?:createTrack().also{track=it;it.play();firstAudioMs=SystemClock.elapsedRealtime()-start}
                    stage="playing"
                    var offset=0
                    while(offset<samples.size&&live()){
                        val n=t.write(samples,offset,minOf(2048,samples.size-offset),AudioTrack.WRITE_NON_BLOCKING)
                        check(n>=0){"VOICEVOX 音频写入失败"}
                        if(n==0)Thread.sleep(5) else{offset+=n;submitted+=n}
                    }
                }
                track?.let{t->while(live()&&(t.playbackHeadPosition.toLong() and 0xffffffffL)<submitted)Thread.sleep(8)}
                check(live()){"朗读已停止或超时"}
            }catch(e:Exception){abort.set(true);throw e}
            finally{track?.let{t->runCatching{t.pause();t.flush();t.stop()};t.release()}}
        }
        try{
            for(chunk in chunks){
                check(live()){"朗读已停止或超时"}
                val pcm=generate(core,chunk,sid,speed)
                check(live()){"朗读已停止或超时"}
                while(!q.offer(pcm,50,TimeUnit.MILLISECONDS)){
                    if(player.isDone)player.get()
                    check(live()){"朗读已停止或超时"}
                }
            }
            done.set(true);player.get((deadline-SystemClock.elapsedRealtime()).coerceAtLeast(1),TimeUnit.MILLISECONDS)
            check(live()){"朗读已停止或超时"}
        }finally{abort.set(true);done.set(true);q.clear();if(!player.isDone)runCatching{player.get(500,TimeUnit.MILLISECONDS)}}
    }
    private fun createTrack():AudioTrack{
        val channel=AudioFormat.CHANNEL_OUT_MONO;val encoding=AudioFormat.ENCODING_PCM_16BIT
        val minimum=AudioTrack.getMinBufferSize(RATE,channel,encoding);check(minimum>0)
        val track=AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(AudioFormat.Builder().setSampleRate(RATE).setChannelMask(channel).setEncoding(encoding).build())
            .setTransferMode(AudioTrack.MODE_STREAM).setBufferSizeInBytes(maxOf(minimum,RATE/4*2)).build()
        if(track.state!=AudioTrack.STATE_INITIALIZED){track.release();error("VOICEVOX 音频轨初始化失败")}
        return track
    }
    private fun release(){
        loadedId?.let{id->runCatching{engine?.unloadVoiceModel(id)}}
        loadedId=null;loadedFile="";engine=null;ready=false;cache.clear();cacheBytes=0
        stage=if(installed())"installed" else "idle"
    }
    @Synchronized private fun unloadLater(){
        if(closed)return
        val g=idleGeneration.incrementAndGet();idleTask?.cancel(false)
        idleTask=worker.schedule({if(!closed&&g==idleGeneration.get())release()},480L,TimeUnit.SECONDS)
    }
    fun stop(){epoch.incrementAndGet();idleGeneration.incrementAndGet();if(!closed)unloadLater()}
    fun trim(){stop();if(!closed)worker.execute{release()}}
    fun remove():Boolean{
        if(closed||!installing.compareAndSet(false,true))return false
        stop();worker.execute{
            try{release();check(root.deleteRecursively()||!root.exists());lastError="";progress=0;stage="idle"}
            catch(e:Exception){lastError="无法删除 VOICEVOX 模型";stage="error"}
            finally{installing.set(false)}
        }
        return true
    }
    fun close(){closed=true;epoch.incrementAndGet();activeDownload?.disconnect();downloader.shutdownNow();audioWorker.shutdownNow();worker.execute{release()};worker.shutdown()}
}

/** Strict RIFF/WAVE parser; never assumes a fixed 44-byte header. */
internal object VoicevoxWav {
    fun decode(raw:ByteArray):ShortArray{
        require(raw.size in 44..12000000)
        fun tag(p:Int,s:String)=p>=0&&p+s.length<=raw.size&&s.indices.all{raw[p+it].toInt()==s[it].code}
        val b=ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN)
        require(tag(0,"RIFF")&&tag(8,"WAVE"))
        var pos=12;var fmt=false;var dataOffset=-1;var dataLength=0
        while(pos<=raw.size-8){
            val len=b.getInt(pos+4);require(len>=0&&len<=raw.size-pos-8)
            if(tag(pos,"fmt ")){
                require(len>=16&&b.getShort(pos+8).toInt()==1&&b.getShort(pos+10).toInt()==1&&b.getInt(pos+12)==VoicevoxSpeech.RATE&&b.getShort(pos+22).toInt()==16)
                fmt=true
            }else if(tag(pos,"data")){require(len>0&&len%2==0);dataOffset=pos+8;dataLength=len}
            pos+=8+len+(len and 1)
        }
        require(fmt&&dataOffset>=0)
        b.position(dataOffset);return ShortArray(dataLength/2){b.short}
    }
}
