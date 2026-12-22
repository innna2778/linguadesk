package com.linguadesk.preview

import org.junit.Assert.*
import org.junit.Test

class PiperPcmPlayerTest {
    private class Clock {
        var time = 0L
        var current: Sink? = null
        fun sleep(ms: Long) {
            time += ms
            current?.tick()
        }
    }
    private class Sink(private val stalled: Boolean = false, private val writeError: Boolean = false) : PiperPcmSink {
        var written = 0L
        var played = 0L
        var starts = 0
        var releases = 0
        override fun write(samples: ShortArray, offset: Int, count: Int): Int {
            if (writeError) return -6
            val n = minOf(count, (256 - (written-played)).coerceAtLeast(0).toInt())
            written += n
            return n
        }
        override fun head() = played
        override fun start() { assertTrue("prefill before start",written>0); starts++ }
        fun tick() { if (!stalled && starts>0) played=(played+128).coerceAtMost(written) }
        override fun close() { releases++ }
    }
    @Test fun shortAndLongPartsReuseTrackAndDrain() {
        val clock=Clock(); val sink=Sink(); var created=0
        PiperPcmPlayer({created++;clock.current=sink;sink},{clock.time},clock::sleep,{true},22050,100).use { p->
            for (size in listOf(15,700,21,900,15)) {
                p.play(ShortArray(size))
                assertEquals(sink.written,sink.played)
            }
            assertEquals(1,created); assertEquals(1,sink.starts)
        }
        assertEquals(1,sink.releases)
    }
    @Test fun shortClipStallRetriesOnceWithoutDroppingClip() {
        val clock=Clock(); val bad=Sink(stalled=true);val good=Sink();var created=0;var retries=0
        PiperPcmPlayer({(if(created++==0)bad else good).also{clock.current=it}},{clock.time},clock::sleep,{true},22050,100).use { p->
            p.play(ShortArray(35)){retries++}
            assertEquals(1,retries);assertEquals(2,created)
            assertEquals(35L,good.played);assertEquals(1,bad.releases)
            p.play(ShortArray(45)); assertEquals(80L,good.played);assertEquals(2,created)
        }
        assertEquals(1,good.releases)
    }
    @Test fun deadObjectAndPersistentStallCannotReportSuccess() {
        val clock=Clock();var created=0;var retries=0
        val p=PiperPcmPlayer({Sink(writeError=true).also{clock.current=it;created++}},{clock.time},clock::sleep,{true},22050,100)
        try { p.play(ShortArray(100)){retries++};fail("false success") }
        catch(e: IllegalStateException) { assertTrue(e.message!!.contains("恢复失败")) }
        assertEquals(2,created);assertEquals(1,retries);p.close()
        created=0;retries=0
        PiperPcmPlayer({Sink(stalled=true).also{clock.current=it;created++}},{clock.time},clock::sleep,{true},22050,100).use { player ->
            try { player.play(ShortArray(10)){retries++};fail("false success") }
            catch(e: IllegalStateException) { assertTrue(e.message!!.contains("恢复失败")) }
        }
        assertEquals(2,created);assertEquals(1,retries)
    }
    @Test fun cancellationDuringDrainNeverRetries() {
        val clock=Clock();val sink=Sink(stalled=true);var live=true;var retries=0
        val player=PiperPcmPlayer({clock.current=sink;sink},{clock.time},{ clock.sleep(it);live=false },{live},22050,100)
        try { player.play(ShortArray(6)){retries++};fail("false success") }
        catch(e: IllegalStateException){assertEquals("朗读已停止",e.message)}
        assertEquals(0,retries); assertEquals(1,sink.releases)
    }
}
