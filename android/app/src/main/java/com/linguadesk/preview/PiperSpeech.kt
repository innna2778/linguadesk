package com.linguadesk.preview

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorInputStream
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ScheduledThreadPoolExecutor
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

/** Local model packages only. No generated audio is written to disk, uploaded or retained. */
internal data class NeuralVoiceSpec(
    val id: String, val lang: String, val name: String, val family: String,
    val folder: String, val model: String, val archiveBytes: Long, val archiveSha256: String
) {
    val url: String get() = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/$folder.tar.bz2"
}

internal class PiperSpeech(context: Context) {
    companion object {
        // One allowlisted full-precision voice. Add independently validated models via the catalog.
        val MIHAI = NeuralVoiceSpec(
            "ro_RO-mihai-medium", "ro-RO", "Mihai", "piper-vits",
            "vits-piper-ro_RO-mihai-medium", "ro_RO-mihai-medium.onnx", 67182137L,
            "cfbee3cdc25cf063339f69e189f4d93cc3be6610d267567537323ced3cf87f4d"
        )
        private const val MAX_EXPANDED = 220L * 1024 * 1024
        private const val IDLE_SECONDS = 120L
    }
    private val root = File(context.applicationContext.noBackupFilesDir, "neural-voices")
    private val main = Handler(Looper.getMainLooper())
    private val worker = ScheduledThreadPoolExecutor(1) { task -> Thread(task,"LD-neural-voice").apply { priority = Thread.NORM_PRIORITY-1 } }.apply { removeOnCancelPolicy = true; setExecuteExistingDelayedTasksAfterShutdownPolicy(false) }
    private val downloader = Executors.newSingleThreadExecutor()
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

    private fun directory(spec: NeuralVoiceSpec) = File(root, spec.id)
    private fun complete(dir: File, spec: NeuralVoiceSpec) =
        File(dir, ".verified-model").let { it.isFile && runCatching { it.readText() == spec.archiveSha256 }.getOrDefault(false) } &&
        File(dir, spec.model).let { it.isFile && it.length() > 10_000_000L } &&
        File(dir, "tokens.txt").let { it.isFile && it.length() > 0L } &&
        File(dir, "espeak-ng-data").isDirectory

    private fun installed() = complete(directory(MIHAI), MIHAI)

    fun status(): JSONObject = JSONObject()
        .put("id", MIHAI.id).put("lang", MIHAI.lang).put("name", MIHAI.name)
        .put("family", MIHAI.family).put("archiveBytes", MIHAI.archiveBytes)
        .put("installed", installed()).put("ready", ready).put("busy", installing.get())
        .put("stage", stage).put("progress", progress).put("error", installError)
        .put("initMs", initMs).put("firstAudioMs", firstAudioMs)

    fun install(id: String): Boolean {
        if (closed || id != MIHAI.id || installing.get()) return false
        if (installed()) { warm(id); return true }
        if (!installing.compareAndSet(false, true)) return false
        stage = "downloading"; progress = 0; installError = ""
        downloader.execute {
            val archive = File(root, ".mihai-download.part")
            val temp = File(root, ".mihai-extract")
            try {
                check(root.mkdirs() || root.isDirectory)
                check(root.usableSpace > 260L * 1024 * 1024) { "手机剩余空间不足（需约 260 MB 临时空间）" }
                temp.deleteRecursively(); archive.delete()
                download(MIHAI, archive)
                stage = "verifying"
                extract(MIHAI, archive, temp)
                val unpacked = File(temp, MIHAI.folder)
                check(File(unpacked, MIHAI.model).isFile && File(unpacked,"tokens.txt").isFile && File(unpacked,"espeak-ng-data").isDirectory) { "模型包结构不兼容" }
                File(unpacked,".verified-model").writeText(MIHAI.archiveSha256)
                check(complete(unpacked, MIHAI)) { "模型包不完整" }
                check(!closed) { "安装已停止" }
                val target = directory(MIHAI)
                check(!installed()) { "模型已经安装" }
                if (target.exists()) check(target.deleteRecursively()) { "无法清理损坏的模型" }
                check(unpacked.renameTo(target)) { "无法完成模型安装" }
                check(installed()) { "模型安装校验失败" }
                stage = "installed"; progress = 100
            } catch (e: Exception) {
                stage = "error"; installError = e.message?.take(180) ?: "下载失败，请重试"
            } finally {
                activeDownload = null; archive.delete(); temp.deleteRecursively(); installing.set(false)
                if (!closed && installed()) warm(MIHAI.id)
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
        if (closed || id != MIHAI.id || !installed() || ready || !warming.compareAndSet(false,true)) return
        worker.execute {
            try { if (!closed && !installing.get()) engine() }
            catch (e: Exception) { stage = "error"; installError = e.message?.take(180) ?: "原生初始化失败" }
            catch (_: LinkageError) { stage = "error"; installError = "此设备无法加载原生语音库" }
            finally { warming.set(false); unloadLater() }
        }
    }

    private fun engine(): OfflineTts {
        session?.let { return it }
        check(installed()) { "请先在语音设置中安装原生 Mihai 模型（约 67 MB）" }
        stage = "warming"
        val start = SystemClock.elapsedRealtime()
        val dir = directory(MIHAI)
        val config = OfflineTtsConfig(model = OfflineTtsModelConfig(
            vits = OfflineTtsVitsModelConfig(
                model = File(dir, MIHAI.model).absolutePath,
                tokens = File(dir,"tokens.txt").absolutePath,
                dataDir = File(dir,"espeak-ng-data").absolutePath
            ), numThreads = 2, debug = false, provider = "cpu"
        ))
        val tts = OfflineTts(config = config)
        if (tts.sampleRate() != 22050 || tts.numSpeakers() != 1) {
            tts.release(); error("Mihai 模型采样率或说话人配置不符合预期")
        }
        session = tts; ready = true; stage = "ready"; installError = ""
        initMs = SystemClock.elapsedRealtime()-start
        return tts
    }

    fun speak(id: String, text: String, speed: Double, callback: (String?) -> Unit) {
        if (closed || id != MIHAI.id || text.isBlank() || text.length > 4000 || !speed.isFinite()) {
            callback("无效的原生语音请求"); return
        }
        if (!installed() || installing.get()) { callback("请先在语音设置中安装原生 Mihai 模型（约 67 MB）"); return }
        val ticket = epoch.incrementAndGet(); idleVersion.incrementAndGet()
        val start = SystemClock.elapsedRealtime()
        worker.execute {
            var failure: String? = null
            try {
                check(active(ticket)) { "朗读已停止" }
                val tts = engine()
                stage = "speaking"; var first = true
                for (chunk in chunks(text)) {
                    check(active(ticket) && SystemClock.elapsedRealtime()-start < 155000L) { "朗读已停止或超时" }
                    val audio = tts.generate(chunk, sid = 0, speed = speed.coerceIn(.5,1.25).toFloat())
                    if (!active(ticket)) error("朗读已停止")
                    check(audio.samples.isNotEmpty() && audio.sampleRate == 22050) { "原生模型未返回有效音频" }
                    if (first) { firstAudioMs = SystemClock.elapsedRealtime()-start; first = false }
                    play(audio.samples,audio.sampleRate,ticket,start+155000L)
                }
                if (!active(ticket)) error("朗读已停止")
            } catch (e: Exception) { failure = e.message?.take(180) ?: "原生合成失败" }
            catch (_: LinkageError) { failure = "原生语音库无法加载" }
            finally {
                stage = if (ready) "ready" else if (installed()) "installed" else "idle"
                unloadLater(); main.post { callback(failure) }
            }
        }
    }

    private fun chunks(text: String): List<String> {
        // Short clauses bound transient PCM size and avoid synthesizing an entire long lesson.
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

    private fun play(samples: FloatArray, rate: Int, ticket: Long, deadline: Long) {
        val channel = AudioFormat.CHANNEL_OUT_MONO
        val encoding = AudioFormat.ENCODING_PCM_FLOAT
        val minimum = AudioTrack.getMinBufferSize(rate,channel,encoding)
        check(minimum > 0) { "设备不支持原生语音 PCM 格式" }
        val track = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(AudioFormat.Builder().setSampleRate(rate).setChannelMask(channel).setEncoding(encoding).build())
            .setTransferMode(AudioTrack.MODE_STREAM).setBufferSizeInBytes(maxOf(minimum,rate/4*4)).build()
        try {
            check(track.state == AudioTrack.STATE_INITIALIZED)
            if (!active(ticket)) return
            track.play()
            var offset = 0
            while (offset < samples.size && active(ticket)) {
                check(SystemClock.elapsedRealtime()<deadline) { "朗读超时" }
                val n = track.write(samples,offset,minOf(2048,samples.size-offset),AudioTrack.WRITE_NON_BLOCKING)
                check(n >= 0) { "原生音频写入失败" }
                if (n == 0) Thread.sleep(10) else offset += n
            }
            while (active(ticket) && (track.playbackHeadPosition.toLong() and 0xffffffffL) < offset) {
                check(SystemClock.elapsedRealtime()<deadline) { "朗读超时" }; Thread.sleep(12)
            }
        } finally { runCatching { track.pause(); track.flush(); track.stop() }; track.release() }
    }

    private fun release() {
        val old = session; session = null; ready = false
        runCatching { old?.release() }
        stage = if (installed()) "installed" else "idle"
    }

    @Synchronized private fun unloadLater() {
        if (closed) return
        val v = idleVersion.incrementAndGet()
        idleTask?.cancel(false)
        idleTask = worker.schedule({ if (!closed && v == idleVersion.get()) release() },IDLE_SECONDS,TimeUnit.SECONDS)
    }

    fun stop() { epoch.incrementAndGet(); idleVersion.incrementAndGet(); if (!closed) unloadLater() }

    fun remove(id: String): Boolean {
        if (closed || id != MIHAI.id || !installing.compareAndSet(false,true)) return false
        stop()
        worker.execute {
            try { release(); check(directory(MIHAI).deleteRecursively() || !directory(MIHAI).exists()); progress = 0; installError = ""; stage = "idle" }
            catch (e: Exception) { stage = "error"; installError = "无法删除模型" }
            finally { installing.set(false) }
        }
        return true
    }

    fun trim() {
        stop(); if (!closed) worker.execute { release() }
    }

    fun close() {
        closed = true; epoch.incrementAndGet(); activeDownload?.disconnect(); downloader.shutdownNow()
        worker.execute { release() }; worker.shutdown()
    }
}
