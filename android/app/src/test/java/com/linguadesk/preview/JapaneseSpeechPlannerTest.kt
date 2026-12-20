package com.linguadesk.preview

import org.junit.Assert.*
import org.junit.Test

class JapaneseSpeechPlannerTest {
    @Test fun lexicalCorrections() {
        val p = JapaneseSpeechPlanner()
        assertEquals("たおやか。しとやか。おくゆかしい。つつましい。きひんがある。",
            p.normalize("嫋やか。淑やか。奥ゆかしい。慎ましい。気品がある。"))
        assertEquals("いちりある。ふにおちない。いちがいにはいえない。",
            p.normalize("一理ある。腑に落ちない。一概には言えない。"))
        assertEquals("きょうはいいてんきです。", p.normalize("今日はいい天気です。"))
        assertEquals("ABC、123。", p.normalize("ABC、123。"))
        assertEquals("たおやかなひと", p.normalize("嫋やかな人"))
    }
    @Test fun chunksPreservePunctuationAndCodePoints() {
        val input = "たおやかです。しとやかなひとです。"
        assertEquals(listOf("たおやかです。","しとやかなひとです。"),JapaneseSpeechPlanner.chunks(input))
        val long = "あ".repeat(89) + "𠮷" + "い".repeat(95)+"。"
        val chunks = JapaneseSpeechPlanner.chunks(long)
        assertEquals(long,chunks.joinToString(""))
        assertTrue(chunks.all { it.codePointCount(0,it.length)<=90 })
    }
}
