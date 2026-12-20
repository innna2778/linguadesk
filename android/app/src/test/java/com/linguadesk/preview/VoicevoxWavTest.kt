package com.linguadesk.preview
import org.junit.Assert.*
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder

class VoicevoxWavTest {
    private fun wav(rate:Int=24000):ByteArray{
        // An odd-length ancillary chunk must be skipped including its padding byte.
        val b=ByteBuffer.allocate(58).order(ByteOrder.LITTLE_ENDIAN)
        b.put("RIFF".toByteArray()).putInt(50).put("WAVE".toByteArray())
        b.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(1).putInt(rate).putInt(rate*2).putShort(2).putShort(16)
        b.put("JUNK".toByteArray()).putInt(1).put(0).put(0)
        b.put("data".toByteArray()).putInt(4).putShort(123).putShort(-456)
        return b.array()
    }
    @Test fun parsesPcmAndSkipsOtherChunks(){assertArrayEquals(shortArrayOf(123,-456),VoicevoxWav.decode(wav()))}
    @Test fun rejectsWrongSampleRate(){assertThrows(IllegalArgumentException::class.java){VoicevoxWav.decode(wav(44100))}}
    @Test fun styleAllowlist(){
        assertEquals("12.vvm",VoicevoxSpeech.modelFor(53))
        for(s in listOf(13,81,82,83,84,85,86)){assertTrue(VoicevoxSpeech.validStyle(s));assertEquals("15.vvm",VoicevoxSpeech.modelFor(s))}
        assertFalse(VoicevoxSpeech.validStyle(12));assertFalse(VoicevoxSpeech.validStyle(3013))
    }
}
