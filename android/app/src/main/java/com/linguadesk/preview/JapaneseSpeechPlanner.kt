package com.linguadesk.preview

import com.atilika.kuromoji.ipadic.Tokenizer
import java.text.Normalizer

/** Only speech input is altered; the original orthography and lesson data stay intact.
 * IPADIC uses surrounding tokens to choose readings; it cannot resolve every polyphone.
 * Unknown entries are preserved instead of inventing readings. */
internal class JapaneseSpeechPlanner {
    private val tokenizer = Tokenizer()
    companion object {
        private val corrections = linkedMapOf(
            "嫋やか" to "たおやか", "淑やか" to "しとやか",
            "奥ゆかし" to "おくゆかし", "慎まし" to "つつまし",
            "気品" to "きひん", "一概に" to "いちがいに"
        )
        fun explicit(text: String): String {
            var value = Normalizer.normalize(text, Normalizer.Form.NFC)
                .replace(Regex("一理(?=(?:が|は|も)?(?:ある|あった|あり|ない|なかった|なく))"), "いちり")
                .replace(Regex("腑に(?=落ち)"), "ふに")
            for ((word, reading) in corrections) value = value.replace(word, reading)
            return value
        }
        private fun hiragana(katakana: String) = katakana.map {
            if (it in '\u30A1'..'\u30F6' || it in '\u30FD'..'\u30FE') it - 0x60 else it
        }.joinToString("")
        private fun hasKanji(s: String) = s.codePoints().anyMatch { Character.UnicodeScript.of(it) == Character.UnicodeScript.HAN }

        // Keep sentence punctuation; if a sentence is very long prefer a clause boundary.
        // Code-point offsets avoid cutting a supplementary character in half.
        fun chunks(text: String): List<String> {
            val result = mutableListOf<String>()
            for (part in text.trim().split(Regex("(?<=[。！？!?；;])"))) {
                var rest = part.trim()
                while (rest.codePointCount(0,rest.length)>90) {
                    val limit = rest.offsetByCodePoints(0,90)
                    val clause = rest.substring(0,limit).lastIndexOfAny(charArrayOf('、','，',',','：',':',' '))
                    val cut = if (clause >= 20) clause+1 else limit
                    result.add(rest.substring(0,cut)); rest=rest.substring(cut).trimStart()
                }
                if (rest.isNotBlank()) result.add(rest)
            }
            return result
        }
    }

    fun normalize(text: String): String = tokenizer.tokenize(explicit(text)).joinToString("") { token ->
        val surface = token.surface
        val reading = token.reading
        if (hasKanji(surface) && reading.isNotBlank() && reading != "*" &&
            reading.all { it in '\u30A0'..'\u30FF' }) hiragana(reading) else surface
    }
}
