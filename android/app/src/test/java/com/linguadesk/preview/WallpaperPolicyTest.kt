package com.linguadesk.preview

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayInputStream

class WallpaperPolicyTest {
    @Test fun keyAndManifestAreStrict() {
        assertTrue(WallpaperPolicy.validKey("aero/light"))
        assertTrue(WallpaperPolicy.validKey("starry-universe/dark"))
        assertTrue(WallpaperPolicy.validKey("holy-light-temple/light"))
        assertTrue(WallpaperPolicy.validKey("holy-light-temple/dark"))
        assertFalse(WallpaperPolicy.validKey("../light"))
        assertFalse(WallpaperPolicy.validKey("aero/light/../../"))
        val data = "RIFF0000WEBPdata".toByteArray()
        val hash = WallpaperPolicy.sha256(data)
        val entry = JSONObject().put("sha256", hash).put("bytes", data.size)
        val manifest = JSONObject().put("schema", 1).put("images", JSONObject().put("aero/light", entry))
        assertNull(WallpaperPolicy.entry(manifest, "aero/dark"))
        val spec = WallpaperPolicy.entry(manifest, "aero/light")!!
        assertTrue(WallpaperPolicy.matches(spec, data))
        assertFalse(WallpaperPolicy.matches(spec, "RIFF0000WEBPbad!".toByteArray()))
        entry.put("sha256", "../../remote")
        assertThrows(IllegalArgumentException::class.java) { WallpaperPolicy.entry(manifest, "aero/light") }
    }
    @Test fun boundedRead() {
        assertArrayEquals(byteArrayOf(1,2), WallpaperPolicy.readLimited(ByteArrayInputStream(byteArrayOf(1,2)), 2))
        assertThrows(IllegalArgumentException::class.java) {
            WallpaperPolicy.readLimited(ByteArrayInputStream(ByteArray(3)), 2)
        }
    }
}
