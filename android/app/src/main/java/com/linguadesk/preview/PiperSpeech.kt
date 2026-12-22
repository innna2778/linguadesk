package com.linguadesk.preview

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsSupertonicModelConfig
import com.k2fsa.sherpa.onnx.GenerationConfig
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorInputStream
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ScheduledThreadPoolExecutor
import java.util.concurrent.Executors
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

/** Local model packages only. Generated Romanian and Japanese PCM uses a bounded process-memory cache; never stored on disk or uploaded. */
internal data class NeuralVoiceSpec(
    val id: String, val lang: String, val name: String, val family: String,
    val folder: String, val model: String, val archiveBytes: Long, val archiveSha256: String
) {
    val url: String get() = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/$folder.tar.bz2"
}

internal class PiperSpeech(context: Context, private val spec: NeuralVoiceSpec = MIHAI) {
    companion object {
        // One allowlisted full-precision voice. Add independently validated models via the catalog.
        val MIHAI = NeuralVoiceSpec(
            "ro_RO-mihai-medium", "ro-RO", "Mihai", "piper-vits",
            "vits-piper-ro_RO-mihai-medium", "ro_RO-mihai-medium.onnx", 67182137L,
            "cfbee3cdc25cf063339f69e189f4d93cc3be6610d267567537323ced3cf87f4d"
        )
        val JAPANESE = NeuralVoiceSpec(
            "ja-supertonic-3-int8", "ja-JP", "Supertonic 3", "supertonic",
            "sherpa-onnx-supertonic-3-tts-int8-2026-05-11", "", 128774318L,
            "82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427"
        )
        private val SUPER_FILES = listOf("duration_predictor.int8.onnx","text_encoder.int8.onnx",
            "vector_estimator.int8.onnx","vocoder.int8.onnx","tts.json","unicode_indexer.bin","voice.bin")
        private const val MAX_EXPANDED = 400L * 1024 * 1024
        private const val IDLE_SECONDS = 120L
        private const val JAPANESE_IDLE_SECONDS = 480L
        private const val JAPANESE_STEPS = 5
        private const val PCM_CACHE_LIMIT = 12 * 1024 * 1024
    }
    private val root = File(context.applicationContext.noBackupFilesDir, "neural-voices")
    private val main = Handler(Looper.getMainLooper())
    private val worker = ScheduledThreadPoolExecutor(1) { task -> Thread(task,"LD-neural-voice").apply { priority = if (spec.family == "supertonic") Thread.NORM_PRIORITY else Thread.NORM_PRIORITY-1 } }.apply { removeOnCancelPolicy = true; setExecuteExistingDelayedTasksAfterShutdownPolicy(false) }
    private val downloader = Executors.newSingleThreadExecutor()
    private val audioWorker = Executors.newSingleThreadExecutor { task -> Thread(task,"LD-neural-playback") }
    private val epoch = AtomicLong(0)
    private val installing = AtomicBoolean(false)
    private val warming = AtomicBoolean(false)
    private val idleVersion = AtomicLong(0)
    private var idleTask: java.util.concurrent.ScheduledFuture<*>? = null
    @Volatile private var closed = false
    @Volatile private var stage = "idle"
    @Volatile private var progress = 0
    @Volatile private var installError = ""
    @Volatile private var ready = false
    @Volatile private var initMs = 0L
    @Volatile private var firstAudioMs = 0L
    @Volatile private var activeDownload: HttpURLConnection? = null
    // Only the single synthesis executor may access/release this native pointer.
    private var session: OfflineTts? = null
    private var planner: JapaneseSpeechPlanner? = null
    private data class PcmKey(val text: String, val speaker: Int, val speed: Float)
    private val pcmCache = LinkedHashMap<PcmKey, FloatArray>(16,.75f,true)
    private var cacheBytes = 0
    @Volatile private var cachedChunks = 0
    @Volatile private var generatedChunks = 0
    @Volatile private var underflows = 0
    @Volatile private var readingWarning = ""


    private fun directory(spec: NeuralVoiceSpec) = File(root, spec.id)
    private fun validFiles(dir: File, spec: NeuralVoiceSpec) =
        if (spec.family == "supertonic") SUPER_FILES.all { File(dir,it).let { f -> f.isFile && f.length() > 0 } }
        else File(dir, spec.model).let { it.isFile && it.length() > 10_000_000L } &&
            File(dir, "tokens.txt").let { it.isFile && it.length() > 0L } &&
            File(dir, "espeak-ng-data").isDirectory
    private fun complete(dir: File, spec: NeuralVoiceSpec) =
        File(dir, ".verified-model").let { it.isFile && runCatching { it.readText() == spec.archiveSha256 }.getOrDefault(false) } &&
        validFiles(dir,spec)

    private fun installed() = complete(directory(spec), spec)

    fun status(): JSONObject = JSONObject()
        .put("id", spec.id).put("lang", spec.lang).put("name", spec.name)
        .put("family", spec.family).put("archiveBytes", spec.archiveBytes)
        .put("installed", installed()).put("ready", ready).put("busy", installing.get())
        .put("stage", stage).put("progress", progress).put("error", installError)
        .put("initMs", initMs).put("firstAudioMs", firstAudioMs)
        .put("cachedChunks", cachedChunks).put("generatedChunks", generatedChunks).put("underflows", underflows)
        .put("readingWarning", readingWarning)

    fun install(id: String): Boolean {
        if (closed || id != spec.id || installing.get()) return false
        if (installed()) { warm(id); return true }
        if (!installing.compareAndSet(false, true)) return false
        stage = "downloading"; progress = 0; installError = ""
        downloader.execute {
            val archive = File(root, ".${spec.id}-download.part")
            val temp = File(root, ".${spec.id}-extract")
            try {
                check(root.mkdirs() || root.isDirectory)
                check(root.usableSpace > spec.archiveBytes + MAX_EXPANDED) { "手机剩余空间不足（需约 ${(spec.archiveBytes+MAX_EXPANDED)/1000000} MB 临时空间）" }
                temp.deleteRecursively(); archive.delete()
                download(spec, archive)
                stage = "verifying"
                extract(spec, archive, temp)
                val unpacked = File(temp, spec.folder)
                check(validFiles(unpacked,spec)) { "模型包结构不兼容" }
                File(unpacked,".verified-model").writeText(spec.archiveSha256)
                check(complete(unpacked, spec)) { "模型包不完整" }
                check(!closed) { "安装已停止" }
                val target = directory(spec)
                check(!installed()) { "模型已经安装" }
                if (target.exists()) check(target.deleteRecursively()) { "无法清理损坏的模型" }
                check(unpacked.renameTo(target)) { "无法完成模型安装" }
                check(installed()) { "模型安装校验失败" }
                stage = "installed"; progress = 100
            } catch (e: Exception) {
                stage = "error"; installError = e.message?.take(180) ?: "下载失败，请重试"
            } finally {
                activeDownload = null; archive.delete(); temp.deleteRecursively(); installing.set(false)
                if (!closed && installed()) warm(spec.id)
            }
        }
        return true
    }

    private fun download(spec: NeuralVoiceSpec, target: File) {
        var url = URL(spec.url)
        var connection: HttpURLConnection? = null
        try {
            // Follow HTTPS GitHub release redirects only; do not send user credentials.
            for (attempt in 0..5) {
                check(url.protocol == "https" && (url.host == "github.com" || url.host.endsWith(".githubusercontent.com"))) { "非预期模型下载地址" }
                val c = url.openConnection() as HttpURLConnection
                connection = c; activeDownload = c
                c.instanceFollowRedirects = false; c.connectTimeout = 20000; c.readTimeout = 25000
                c.setRequestProperty("User-Agent","LinguaDesk/RC11"); c.setRequestProperty("Accept-Encoding","identity")
                val code = c.responseCode
                if (code in 300..399) {
                    val redirect = c.getHeaderField("Location") ?: error("下载重定向无效")
                    url = URL(url,redirect); c.disconnect(); connection = null
                } else {
                    check(code == 200) { "模型下载失败（HTTP $code）" }
                    break
                }
            }
            val c = connection ?: error("模型重定向过多")
            val digest = MessageDigest.getInstance("SHA-256")
            var total = 0L
            c.inputStream.use { input -> target.outputStream().buffered().use { output ->
                val buffer = ByteArray(65536)
                while (true) {
                    check(!closed && !Thread.currentThread().isInterrupted) { "安装已停止" }
                    val n = input.read(buffer); if (n < 0) break
                    total += n
                    check(total <= spec.archiveBytes) { "下载大小不符" }
                    digest.update(buffer,0,n); output.write(buffer,0,n)
                    progress = (total * 100 / spec.archiveBytes).toInt().coerceIn(0,99)
                }
            } }
            check(total == spec.archiveBytes && digest.digest().joinToString("") { "%02x".format(it.toInt() and 255) } == spec.archiveSha256) { "模型包 SHA256 或大小不符，未安装" }
        } finally { connection?.disconnect(); activeDownload = null }
    }

    private fun extract(spec: NeuralVoiceSpec, archive: File, out: File) {
        check(out.mkdirs() || out.isDirectory)
        val base = out.canonicalFile
        var total = 0L; var count = 0
        TarArchiveInputStream(BZip2CompressorInputStream(archive.inputStream().buffered())).use { tar ->
            while (true) {
                check(!closed && !Thread.currentThread().isInterrupted) { "安装已停止" }
                val entry = tar.nextTarEntry ?: break
                check(++count <= 15000)
                val name = entry.name.removePrefix("./").trimEnd('/')
                check(name == spec.folder || name.startsWith(spec.folder+"/"))
                check(!name.split('/').any { it == ".." || it == "." || it.isEmpty() })
                val file = File(base,name).canonicalFile
                check(file.path.startsWith(base.path+File.separator))
                check(!entry.isSymbolicLink && !entry.isLink && (entry.isDirectory || entry.isFile))
                if (entry.isDirectory) { check(file.mkdirs() || file.isDirectory); continue }
                check(entry.size >= 0 && entry.size <= MAX_EXPANDED-total)
                check(file.parentFile?.let { it.mkdirs() || it.isDirectory } == true)
                check(!file.exists())
                var copied = 0L
                file.outputStream().buffered().use { output ->
                    val buf = ByteArray(65536)
                    while (true) {
                        check(!closed)
                        val n = tar.read(buf); if (n < 0) break
                        copied += n; total += n
                        check(copied <= entry.size && total <= MAX_EXPANDED)
                        output.write(buf,0,n)
                    }
                }
                check(copied == entry.size)
            }
        }
    }

    fun warm(id: String) {
        if (closed || id != spec.id || !installed()) return
        if (ready) { unloadLater(); return }
        if (!warming.compareAndSet(false,true)) return
        worker.execute {
            try { if (!closed && !installing.get()) engine() }
            catch (e: Exception) { stage = "error"; installError = e.message?.take(180) ?: "原生初始化失败" }
            catch (_: LinkageError) { stage = "error"; installError = "此设备无法加载原生语音库" }
            finally { warming.set(false); unloadLater() }
        }
    }

    private fun engine(): OfflineTts {
        session?.let { return it }
        check(installed()) { "请先在语音设置中安装 ${spec.name} 模型（约 ${spec.archiveBytes/1000000} MB）" }
        stage = "warming"
        val start = SystemClock.elapsedRealtime()
        val dir = directory(spec)
        val config = if (spec.family == "supertonic") OfflineTtsConfig(model = OfflineTtsModelConfig(
            supertonic = OfflineTtsSupertonicModelConfig(
                durationPredictor = File(dir,"duration_predictor.int8.onnx").absolutePath,
                textEncoder = File(dir,"text_encoder.int8.onnx").absolutePath,
                vectorEstimator = File(dir,"vector_estimator.int8.onnx").absolutePath,
                vocoder = File(dir,"vocoder.int8.onnx").absolutePath,
                ttsJson = File(dir,"tts.json").absolutePath,
                unicodeIndexer = File(dir,"unicode_indexer.bin").absolutePath,
                voiceStyle = File(dir,"voice.bin").absolutePath
            ), numThreads=Runtime.getRuntime().availableProcessors().coerceIn(2,4), debug=false, provider="cpu"
        )) else OfflineTtsConfig(model = OfflineTtsModelConfig(
            vits = OfflineTtsVitsModelConfig(
                model = File(dir, spec.model).absolutePath,
                tokens = File(dir,"tokens.txt").absolutePath,
                dataDir = File(dir,"espeak-ng-data").absolutePath
            ), numThreads = 2, debug = false, provider = "cpu"
        ))
        val tts = OfflineTts(config = config)
        val valid = if (spec.family == "supertonic") tts.sampleRate() in 16000..48000 && tts.numSpeakers() == 10
            else tts.sampleRate() == 22050 && tts.numSpeakers() == 1
        if (!valid) { tts.release(); error("模型采样率或说话人配置不符合预期") }
        session = tts
        if (spec.family == "supertonic") {
            try { planner = JapaneseSpeechPlanner(); readingWarning = "" }
            catch (e: Exception) { readingWarning = "离线读音词典不可用；已保留明确词汇纠音" }
            catch (_: LinkageError) { readingWarning = "离线读音词典不可用；已保留明确词汇纠音" }
        }
        ready = true; stage = "ready"; installError = ""
        initMs = SystemClock.elapsedRealtime()-start
        return tts
    }

    fun speak(id: String, text: String, speed: Double, sid: Int, callback: (String?) -> Unit) {
        if (closed || id != spec.id || text.isBlank() || text.length > 4000 || !speed.isFinite() || (if (spec.family == "supertonic") sid !in 0..9 else sid != 0)) {
            callback("无效的原生语音请求"); return
        }
        if (spec.family != "supertonic") {
            speakSequence(id, listOf(text), speed, { _, _ -> }, callback)
            return
        }
        if (!installed() || installing.get()) { callback("请先在语音设置中安装 ${spec.name} 模型（约 ${spec.archiveBytes/1000000} MB）"); return }
        val ticket = epoch.incrementAndGet(); idleVersion.incrementAndGet()
        val start = SystemClock.elapsedRealtime()
        worker.execute {
            var failure: String? = null
            try {
                check(active(ticket)) { "朗读已停止" }
                val tts = engine()
                speakJapanese(tts,text,speed.coerceIn(.7,1.25).toFloat(),sid,ticket,start)
                if (!active(ticket)) error("朗读已停止")
            } catch (e: Exception) { failure = e.message?.take(180) ?: "原生合成失败" }
            catch (_: LinkageError) { failure = "原生语音库无法加载" }
            finally {
                stage = if (ready) "ready" else if (installed()) "installed" else "idle"
                unloadLater(); main.post { callback(failure) }
            }
        }
    }

    private data class RomanianPart(val line: Int, val samples: ShortArray)

    // A single native request covers a bounded batch of lines. Repeated clicks
    // invalidate old tickets; the current inference is never run concurrently.
    fun speakSequence(id: String, lines: List<String>, speed: Double,
                      progress: (Int, String) -> Unit, callback: (String?) -> Unit) {
        if (closed || id != spec.id || spec.family != "piper-vits" || lines.isEmpty() ||
            lines.size > 20 || lines.any { it.isBlank() || it.length > 4000 } ||
            lines.sumOf { it.length } > 4000 || !speed.isFinite()) {
            callback("无效的 Piper 连续朗读请求"); return
        }
        if (!installed() || installing.get()) {
            callback("请先在语音设置中安装 ${spec.name} 模型（约 ${spec.archiveBytes/1000000} MB）"); return
        }
        val ticket = epoch.incrementAndGet(); idleVersion.incrementAndGet()
        val start = SystemClock.elapsedRealtime()
        fun notify(line: Int, state: String) {
            main.post { if (active(ticket)) progress(line,state) }
        }
        worker.execute {
            var failure: String? = null
            try {
                check(active(ticket)) { "朗读已停止" }
                notify(0,"synthesizing")
                val tts = engine()
                speakRomanian(tts,lines,speed.coerceIn(.5,1.25).toFloat(),ticket,start,::notify)
                check(active(ticket)) { "朗读已停止" }
            } catch (e: Exception) { failure = e.cause?.message?.take(180) ?: e.message?.take(180) ?: "Piper 连续朗读失败" }
            catch (_: LinkageError) { failure = "原生语音库无法加载" }
            finally {
                stage = if (ready) "ready" else if (installed()) "installed" else "idle"
                unloadLater()
                main.post { callback(failure) }
            }
        }
    }

    private fun romanianPcm(tts: OfflineTts, text: String, speed: Float): ShortArray {
        val key = PcmKey(text,0,speed)
        val samples = pcmCache[key]?.also { cachedChunks++ } ?: run {
            val audio = tts.generate(text,sid=0,speed=speed)
            check(audio.samples.isNotEmpty() && audio.sampleRate==tts.sampleRate() &&
                audio.samples.all { it.isFinite() }) { "Piper 未返回有效音频" }
            val pcm=audio.samples; generatedChunks++
            rememberPcm(key,pcm)
            pcm
        }
        return ShortArray(samples.size) { i -> (samples[i].coerceIn(-1f,1f)*32767f).toInt().toShort() }
    }

    private fun speakRomanian(tts: OfflineTts, lines: List<String>, speed: Float, ticket: Long,
                              start: Long, notify: (Int,String) -> Unit) {
        val deadline = start+155000L
        val queue = ArrayBlockingQueue<RomanianPart>(2)
        val done = AtomicBoolean(false)
        val abort = AtomicBoolean(false)
        val rate = tts.sampleRate()
        firstAudioMs=0; cachedChunks=0; generatedChunks=0; underflows=0
        fun live() = active(ticket) && !abort.get() && SystemClock.elapsedRealtime()<deadline
        val playback = audioWorker.submit {
            try {
                PiperPcmPlayer({ romanianSink(rate) },{SystemClock.elapsedRealtime()},{Thread.sleep(it)},::live,rate).use { player ->
                    var lastLine = -1
                    while (live()) {
                        if (done.get() && queue.isEmpty()) break
                        val part = queue.poll(30,TimeUnit.MILLISECONDS) ?: continue
                        if (!live()) break
                        if (lastLine != part.line) {
                            if (firstAudioMs==0L) firstAudioMs=SystemClock.elapsedRealtime()-start
                            lastLine=part.line
                        }
                        stage="playing"; notify(part.line,"playing")
                        player.play(part.samples) {
                            underflows++; notify(part.line,"retrying")
                        }
                    }
                    check(live()) { "Piper 朗读已停止或超时" }
                }
            } catch (e: Exception) { abort.set(true); throw e }
        }
        try {
            for ((idx,line) in lines.withIndex()) {
                for (chunk in chunks(line)) {
                    if (playback.isDone) playback.get()
                    check(live()) { "Piper 朗读已停止或超时" }
                    if (firstAudioMs==0L) { stage="synthesizing"; notify(idx,"synthesizing") }
                    val pcm = romanianPcm(tts,chunk,speed)
                    if (playback.isDone) playback.get()
                    check(live()) { "Piper 朗读已停止或超时" }
                    while (!queue.offer(RomanianPart(idx,pcm),50,TimeUnit.MILLISECONDS)) {
                        if (playback.isDone) playback.get()
                        check(live()) { "Piper 朗读已停止或超时" }
                    }
                }
            }
            done.set(true)
            playback.get((deadline-SystemClock.elapsedRealtime()).coerceAtLeast(1),TimeUnit.MILLISECONDS)
            check(active(ticket)) { "朗读已停止" }
        } finally {
            abort.set(true); done.set(true); queue.clear()
            if (!playback.isDone) runCatching { playback.get(500,TimeUnit.MILLISECONDS) }
        }
    }

    private fun romanianSink(rate: Int): PiperPcmSink {
        val channel=AudioFormat.CHANNEL_OUT_MONO
        val encoding=AudioFormat.ENCODING_PCM_16BIT
        val minimum=AudioTrack.getMinBufferSize(rate,channel,encoding)
        check(minimum>0) { "设备不支持 Piper PCM 格式" }
        val track=AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(AudioFormat.Builder().setSampleRate(rate).setChannelMask(channel).setEncoding(encoding).build())
            .setTransferMode(AudioTrack.MODE_STREAM).setBufferSizeInBytes(maxOf(minimum,rate/5*2)).build()
        try {
            check(track.state==AudioTrack.STATE_INITIALIZED) { "Piper 音频轨初始化失败" }
            // Android 12+: streaming normally waits until the entire buffer
            // is filled. Short clips must be allowed to start immediately.
            if (Build.VERSION.SDK_INT>=31) track.setStartThresholdInFrames(1)
            return object : PiperPcmSink {
                override fun write(samples: ShortArray,offset:Int,count:Int)=track.write(samples,offset,count,AudioTrack.WRITE_NON_BLOCKING)
                override fun head()=track.playbackHeadPosition.toLong() and 0xffffffffL
                override fun start()=track.play()
                override fun close() {
                    runCatching { track.pause(); track.flush(); track.stop() }
                    track.release()
                }
            }
        } catch (e: Exception) { track.release(); throw e }
    }

    private fun rememberPcm(key: PcmKey, samples: FloatArray) {
        val bytes=samples.size.toLong()*4
        if (bytes<=PCM_CACHE_LIMIT) {
            while (cacheBytes.toLong()+bytes>PCM_CACHE_LIMIT && pcmCache.isNotEmpty()) {
                val iterator=pcmCache.entries.iterator(); val entry=iterator.next()
                cacheBytes-=entry.value.size*4; iterator.remove()
            }
            pcmCache[key]=samples; cacheBytes+=bytes.toInt()
        }
    }

    // Only the synthesis worker accesses this cache or the JNI session.
    private fun japanesePcm(tts: OfflineTts, text: String, sid: Int, speed: Float): FloatArray {
        val key = PcmKey(text,sid,speed)
        pcmCache[key]?.let { cachedChunks++; return it }
        val audio = tts.generateWithConfig(text, GenerationConfig(
            sid=sid, speed=speed, numSteps=JAPANESE_STEPS, extra=mapOf("lang" to "ja")
        ))
        check(audio.samples.isNotEmpty() && audio.sampleRate==tts.sampleRate()) { "原生模型未返回有效音频" }
        val samples = audio.samples
        generatedChunks++
        rememberPcm(key,samples)
        return samples
    }

    /** Bounded producer/consumer queue: next sentence can synthesize while current one plays.
     * One JNI caller, one continuous PCM stream, no wait for earlier audio on the synthesis path.
     * Completion is returned only when the final submitted audio actually drains. */
    private fun speakJapanese(tts: OfflineTts, text: String, speed: Float, sid: Int, ticket: Long, start: Long) {
        val deadline = start+155000L
        val queue = ArrayBlockingQueue<FloatArray>(2)
        val done = AtomicBoolean(false)
        val abort = AtomicBoolean(false)
        val rate = tts.sampleRate()
        firstAudioMs=0; cachedChunks=0; generatedChunks=0; underflows=0
        stage="synthesizing"
        val normalized = try { planner?.normalize(text) ?: JapaneseSpeechPlanner.explicit(text) }
        catch (_: Exception) {
            readingWarning="离线读音词典处理异常；已保留明确词汇纠音"
            JapaneseSpeechPlanner.explicit(text)
        }
        val chunks = JapaneseSpeechPlanner.chunks(normalized)
        check(chunks.isNotEmpty()) { "没有可朗读的文字" }
        fun live() = active(ticket) && !abort.get() && SystemClock.elapsedRealtime()<deadline
        val playback = audioWorker.submit {
            try {
                playJapaneseStream(queue,done,rate,ticket,start,deadline,abort)
            } catch (e: Exception) { abort.set(true); throw e }
        }
        try {
            for (chunk in chunks) {
                check(live()) { "朗读已停止或超时" }
                val pcm = japanesePcm(tts,chunk,sid,speed)
                check(live()) { "朗读已停止或超时" }
                while (!queue.offer(pcm,50,TimeUnit.MILLISECONDS)) {
                    if (playback.isDone) playback.get()
                    check(live()) { "朗读已停止或超时" }
                }
            }
            done.set(true)
            playback.get((deadline-SystemClock.elapsedRealtime()).coerceAtLeast(1),TimeUnit.MILLISECONDS)
            check(live()) { "朗读已停止或超时" }
        } finally {
            abort.set(true); done.set(true); queue.clear()
            // The consumer uses nonblocking writes and short polling; wait briefly for release.
            if (!playback.isDone) runCatching { playback.get(500,TimeUnit.MILLISECONDS) }
        }
    }

    private fun playJapaneseStream(queue: ArrayBlockingQueue<FloatArray>, done: AtomicBoolean, rate: Int,
                                   ticket: Long, start: Long, deadline: Long, abort: AtomicBoolean) {
        fun live() = active(ticket) && !abort.get() && SystemClock.elapsedRealtime()<deadline
        var track: AudioTrack? = null
        var submitted=0L
        var waiting=false
        try {
            while (live()) {
                // Check done before poll so no last-chunk offer can race with termination.
                if (done.get() && queue.isEmpty()) break
                val samples=queue.poll(30,TimeUnit.MILLISECONDS)
                if (samples==null) {
                    val t=track
                    if(t!=null && submitted>0 && !done.get() &&
                        (t.playbackHeadPosition.toLong() and 0xffffffffL)>=submitted && !waiting) {
                        waiting=true; underflows++; stage="synthesizing"
                    }
                    continue
                }
                if (!live()) break
                waiting=false
                val t=track ?: createTrack(rate).also {
                    track=it
                    it.play()
                    firstAudioMs=SystemClock.elapsedRealtime()-start
                }
                stage="playing"
                var offset=0
                while (offset<samples.size && live()) {
                    val n=t.write(samples,offset,minOf(2048,samples.size-offset),AudioTrack.WRITE_NON_BLOCKING)
                    check(n>=0) { "原生音频写入失败" }
                    if(n==0) Thread.sleep(5) else { offset+=n; submitted+=n }
                }
            }
            track?.let { t ->
                while (live() && (t.playbackHeadPosition.toLong() and 0xffffffffL)<submitted) Thread.sleep(8)
            }
            check(live()) { "朗读已停止或超时" }
        } finally {
            track?.let { t -> runCatching { t.pause(); t.flush(); t.stop() }; t.release() }
        }
    }

    private fun chunks(text: String): List<String> {
        // Bound model inputs; punctuation chunks now share a continuous PCM track.
        val out = mutableListOf<String>()
        var b = StringBuilder()
        for (word in text.trim().split(Regex("\\s+"))) {
            if (b.isNotEmpty() && b.length + word.length + 1 > 150) { out.add(b.toString()); b = StringBuilder() }
            if (b.isNotEmpty()) b.append(' ')
            b.append(word)
            if (word.lastOrNull() in listOf('.', '?', '!', ';', ':', '…')) { out.add(b.toString()); b = StringBuilder() }
        }
        if (b.isNotEmpty()) out.add(b.toString())
        return out.flatMap { if (it.length <= 300) listOf(it) else it.chunked(300) }
    }

    private fun active(ticket: Long) = !closed && epoch.get() == ticket

    private fun createTrack(rate: Int): AudioTrack {
        val channel = AudioFormat.CHANNEL_OUT_MONO
        val encoding = AudioFormat.ENCODING_PCM_FLOAT
        val minimum = AudioTrack.getMinBufferSize(rate,channel,encoding)
        check(minimum > 0) { "设备不支持原生语音 PCM 格式" }
        val track = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(AudioFormat.Builder().setSampleRate(rate).setChannelMask(channel).setEncoding(encoding).build())
            .setTransferMode(AudioTrack.MODE_STREAM).setBufferSizeInBytes(maxOf(minimum,rate/4*4)).build()
        if (track.state!=AudioTrack.STATE_INITIALIZED) { track.release(); error("原生音频轨初始化失败") }
        return track
    }

    private fun release() {
        val old = session; session = null; ready = false
        planner=null; pcmCache.clear(); cacheBytes=0
        runCatching { old?.release() }
        stage = if (installed()) "installed" else "idle"
    }

    @Synchronized private fun unloadLater() {
        if (closed) return
        val v = idleVersion.incrementAndGet()
        idleTask?.cancel(false)
        idleTask = worker.schedule({ if (!closed && v == idleVersion.get()) release() },if (spec.family=="supertonic") JAPANESE_IDLE_SECONDS else IDLE_SECONDS,TimeUnit.SECONDS)
    }

    fun stop() { epoch.incrementAndGet(); idleVersion.incrementAndGet(); if (!closed) unloadLater() }

    fun remove(id: String): Boolean {
        if (closed || id != spec.id || !installing.compareAndSet(false,true)) return false
        stop()
        worker.execute {
            try { release(); check(directory(spec).deleteRecursively() || !directory(spec).exists()); progress = 0; installError = ""; stage = "idle" }
            catch (e: Exception) { stage = "error"; installError = "无法删除模型" }
            finally { installing.set(false) }
        }
        return true
    }

    fun trim() {
        stop(); if (!closed) worker.execute { release() }
    }

    fun close() {
        closed = true; epoch.incrementAndGet(); activeDownload?.disconnect(); downloader.shutdownNow(); audioWorker.shutdownNow()
        worker.execute { release() }; worker.shutdown()
    }
}

