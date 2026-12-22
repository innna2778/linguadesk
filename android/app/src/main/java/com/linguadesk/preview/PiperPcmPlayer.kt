package com.linguadesk.preview

/** Testable progress-based audio writer. One sink is reused across all clips
 * in a dialogue. A stalled or dead output is recreated only once per clip.
 * Never report success before the entire submitted PCM has drained. */
internal interface PiperPcmSink : AutoCloseable {
    fun write(samples: ShortArray, offset: Int, count: Int): Int
    fun head(): Long
    fun start()
}

internal class PiperPcmPlayer(
    private val makeSink: () -> PiperPcmSink,
    private val now: () -> Long,
    private val sleep: (Long) -> Unit,
    private val active: () -> Boolean,
    private val sampleRate: Int,
    private val stallMs: Long = 4000L
) : AutoCloseable {
    private var sink: PiperPcmSink? = null
    private var submitted = 0L
    private var started = false

    private fun requireActive() { check(active()) { "朗读已停止" } }

    fun play(samples: ShortArray, onRetry: () -> Unit = {}) {
        require(samples.isNotEmpty())
        var attempt = 0
        while (true) {
            requireActive()
            try {
                writeAndDrain(samples)
                return
            } catch (e: Exception) {
                close()
                requireActive()
                if (attempt++ >= 1) throw IllegalStateException("音频轨恢复失败：${e.message ?: "播放停滞"}", e)
                onRetry()
            }
        }
    }

    private fun writeAndDrain(samples: ShortArray) {
        requireActive()
        val s = sink ?: makeSink().also { sink = it }
        var offset = 0
        var progressAt = now()
        var lastHead = s.head()
        val deadline = now() + samples.size.toLong() * 1000 / sampleRate + 2 * stallMs + 2000
        fun checkProgress(wrote: Boolean = false) {
            requireActive()
            val head = s.head()
            if (head > lastHead || wrote) progressAt = now()
            lastHead = head
            check(now() < deadline && now()-progressAt < stallMs) { "音频轨长时间无播放进度" }
        }
        while (offset < samples.size) {
            requireActive()
            val n = s.write(samples, offset, minOf(2048, samples.size-offset))
            check(n in 0..minOf(2048,samples.size-offset)) { "音频轨写入失败 ($n)" }
            if (n > 0) {
                offset += n; submitted += n
                // Write before play: avoids starting an empty track.
                if (!started) { s.start(); started = true }
            }
            checkProgress(n > 0)
            if (n == 0) sleep(8)
        }
        while (s.head() < submitted) {
            checkProgress()
            sleep(8)
        }
        requireActive()
    }

    override fun close() {
        val old = sink
        sink = null; started = false; submitted = 0
        runCatching { old?.close() }
    }
}
