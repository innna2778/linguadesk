package com.linguadesk.preview

import org.junit.Assert.*
import org.junit.Test

class MusicEditionTest {
    @Test fun everyThemeHasTwoDistinctBundledAssets() {
        assertEquals(10, MusicEdition.THEMES.size)
        assertTrue(MusicEdition.THEMES.contains("holy-light-temple"))
        for (theme in MusicEdition.THEMES) {
            assertEquals("music/$theme.ogg", MusicEdition.CLASSIC.assetPath(theme))
            assertEquals("music/extended/$theme.mp3", MusicEdition.EXTENDED.assetPath(theme))
        }
        assertEquals(MusicEdition.EXTENDED, MusicEdition.parse("extended"))
        assertEquals(MusicEdition.CLASSIC, MusicEdition.parse("classic"))
    }
    @Test(expected=IllegalArgumentException::class) fun unknownEditionRejected() { MusicEdition.parse("remote") }
    @Test(expected=IllegalArgumentException::class) fun pathTraversalRejected() { MusicEdition.EXTENDED.assetPath("../other") }
}

