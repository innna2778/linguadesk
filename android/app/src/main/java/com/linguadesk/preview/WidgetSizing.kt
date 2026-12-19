package com.linguadesk.preview

import kotlin.math.*

/** Geometry is in launcher-provided dp, independent of the bitmap resolution. */
internal data class WidgetFrame(val width: Float, val height: Float) {
    val safeWidth get() = width.takeIf { it.isFinite() && it > 0 }?.coerceIn(48f, 1600f) ?: 180f
    val safeHeight get() = height.takeIf { it.isFinite() && it > 0 }?.coerceIn(48f, 1600f) ?: 100f
    val progressCompact get() = safeWidth < 170f || safeHeight < 108f
    val mini get() = safeWidth < 105f || safeHeight < 78f
    val courseCompact get() = safeWidth < 145f || safeHeight < 138f
    val courseTwoLines get() = safeWidth >= 193f && safeHeight >= 190f
    val courseRowDp get() = if(courseTwoLines) 49 else 34
    val courseRows get() = if(courseCompact) 0 else ((safeHeight - 104f) / courseRowDp).toInt().coerceIn(1,8)
    val paddingDp get() = if(mini) 6 else if(safeWidth < 180 || safeHeight < 110) 8 else 12
    fun pixels(density: Float): Pair<Int,Int> {
        val scale=min(density.coerceIn(1f,3f),sqrt(180000f/(safeWidth*safeHeight)))
        return max(1,(safeWidth*scale).roundToInt()) to max(1,(safeHeight*scale).roundToInt())
    }
}

/** Source of truth for all eighteen Android offline artwork fallbacks. */
internal object WidgetArtwork {
    private val classic = mapOf(
        "aero/light" to "aero-coast-day.webp", "aero/dark" to "aero-coast-night.webp",
        "fluent/light" to "fluent-aurora-day.webp", "frutiger/dark" to "frutiger-midnight-city.webp")
    fun asset(theme: String, mode: String): String {
        val key="$theme/$mode"
        require(WallpaperPolicy.validKey(key))
        return "www/release-166/assets/wallpapers/" + (classic[key] ?: "rc12/${theme}-${mode}.webp")
    }
}
