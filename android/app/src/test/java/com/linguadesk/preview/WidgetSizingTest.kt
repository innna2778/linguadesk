package com.linguadesk.preview

import org.junit.Assert.*
import org.junit.Test

class WidgetSizingTest {
    @Test fun compactAndExpandedLayoutThresholds(){
        assertTrue(WidgetFrame(56f,56f).mini)
        assertTrue(WidgetFrame(130f,68f).progressCompact)
        assertFalse(WidgetFrame(200f,120f).progressCompact)
        assertTrue(WidgetFrame(110f,64f).courseCompact)
        assertEquals(1,WidgetFrame(160f,140f).courseRows)
        assertTrue(WidgetFrame(250f,300f).courseRows>=3)
        assertEquals(8,WidgetFrame(320f,900f).courseRows)
    }
    @Test fun bitmapsPreserveAspectAndHaveBoundedMemory(){
        for(w in listOf(56f,110f,180f,400f,900f))for(h in listOf(56f,100f,220f,600f,1100f)){
            val (x,y)=WidgetFrame(w,h).pixels(3f)
            assertTrue(x*y<=182000)
            assertTrue(kotlin.math.abs((x.toFloat()/y)/(w/h)-1)<.03)
        }
    }
    @Test fun allThemesAndModesResolveUniqueArtwork(){
        val themes=listOf("frutiger","fluent","aero","ancient-forest","volcanic-lava","golden-autumn","lunar-surface","christmas-eve","starry-universe","holy-light-temple")
        val results=themes.flatMap{t->listOf("light","dark").map{m->WidgetArtwork.asset(t,m)}}
        assertEquals(20,results.toSet().size)
        assertTrue(results.all{it.startsWith("www/release-166/assets/wallpapers/")&&it.endsWith(".webp")})
        assertTrue(WidgetArtwork.asset("starry-universe","dark").endsWith("rc12/starry-universe-dark.webp"))
        assertTrue(WidgetArtwork.asset("holy-light-temple","light").endsWith("rc12/holy-light-temple-light.webp"))
        assertTrue(WidgetArtwork.asset("holy-light-temple","dark").endsWith("rc12/holy-light-temple-dark.webp"))
        assertTrue(WidgetArtwork.asset("aero","dark").endsWith("aero-coast-night.webp"))
    }
}
