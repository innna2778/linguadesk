package com.linguadesk.preview

import org.junit.Assert.*
import org.junit.Test

class WallpaperQualityTest {
    @Test fun rejectTinyAndOversizedWallpapers() {
        assertTrue(WallpaperPolicy.acceptableDimensions(864, 1536))
        assertTrue(WallpaperPolicy.acceptableDimensions(1024, 1536))
        assertTrue(WallpaperPolicy.acceptableDimensions(1280, 720))
        assertFalse(WallpaperPolicy.acceptableDimensions(180, 400))
        assertFalse(WallpaperPolicy.acceptableDimensions(719, 1536))
        assertFalse(WallpaperPolicy.acceptableDimensions(1024, 1024))
        assertFalse(WallpaperPolicy.acceptableDimensions(4096, 4096))
        assertFalse(WallpaperPolicy.acceptableDimensions(-1, 1536))
    }
}
