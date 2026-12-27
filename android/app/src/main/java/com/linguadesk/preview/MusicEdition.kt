package com.linguadesk.preview

/** Only known editions and existing immutable theme IDs may resolve bundled assets. */
internal enum class MusicEdition(val id:String,val label:String) {
    CLASSIC("classic","经典短循环"),
    EXTENDED("extended","完整版 · 主题原声");
    fun assetPath(theme:String):String {
        require(theme in THEMES)
        return when(this) {
            CLASSIC -> "music/$theme.ogg"
            EXTENDED -> "music/extended/$theme.mp3"
        }
    }
    companion object {
        val THEMES=setOf("frutiger","fluent","aero","ancient-forest","volcanic-lava","golden-autumn","lunar-surface","christmas-eve","starry-universe","holy-light-temple")
        fun parse(id:String):MusicEdition=entries.firstOrNull{it.id==id} ?: throw IllegalArgumentException("Unknown music edition")
    }
}

