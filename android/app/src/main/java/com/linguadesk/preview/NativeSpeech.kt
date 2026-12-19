package com.linguadesk.preview

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Android system TTS only: no app-managed network speech service or microphone. */
internal class NativeSpeech(private val context: Context) {
    private val handler = Handler(Looper.getMainLooper())
    private val allowed = setOf("en-GB","ja-JP","de-DE","fr-FR","ro-RO","ko-KR","he-IL")
    private var tts: TextToSpeech? = null
    private var initialized = false
    private var initializing = false
    private var closed = false
    private var initEpoch = 0L
    private var playbackEpoch = 0L
    private val waiters = mutableListOf<(TextToSpeech?) -> Unit>()
    private data class Playing(val id: String, val finish: (String?) -> Unit, val timeout: Runnable)
    private var playing: Playing? = null

    fun warm() { ensure { } }

    private fun ensure(callback: (TextToSpeech?) -> Unit) {
        if (closed) { callback(null); return }
        if (initialized) { callback(tts); return }
        waiters.add(callback)
        if (initializing) return
        initializing = true
        val epoch = ++initEpoch
        try {
            tts = TextToSpeech(context.applicationContext) { status ->
                handler.post {
                    if (closed || epoch != initEpoch) return@post
                    completeInit(status == TextToSpeech.SUCCESS, epoch)
                }
            }
            handler.postDelayed({
                if (!closed && epoch == initEpoch && initializing) completeInit(false, epoch)
            }, 12000L)
        } catch (_: Exception) {
            completeInit(false, epoch)
        }
    }

    private fun completeInit(ok: Boolean, epoch: Long) {
        if (!initializing || epoch != initEpoch) return
        initializing = false
        initialized = ok && tts != null
        if (initialized) {
            val listener = object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String) {}
                override fun onDone(utteranceId: String) { handler.post { finish(utteranceId, null) } }
                @Deprecated("Android invokes this callback on older engines")
                override fun onError(utteranceId: String) {
                    handler.post { finish(utteranceId, "系统语音播放失败，请检查语音引擎或语音包。") }
                }
                override fun onError(utteranceId: String, errorCode: Int) {
                    handler.post { finish(utteranceId, "系统语音播放失败（$errorCode），请检查语音引擎或语音包。") }
                }
                override fun onStop(utteranceId: String, interrupted: Boolean) {
                    handler.post { finish(utteranceId, "朗读已停止") }
                }
            }
            initialized = try {
                tts?.setOnUtteranceProgressListener(listener) == TextToSpeech.SUCCESS
            } catch (_: Exception) { false }
        }
        if (!initialized) {
            try { tts?.shutdown() } catch (_: Exception) {}
            tts = null
        }
        val callbacks = waiters.toList()
        waiters.clear()
        callbacks.forEach { it(if (initialized) tts else null) }
    }

    private fun base(locale: Locale): String =
        locale.language.lowercase(Locale.ROOT).let { if (it == "iw") "he" else it }

    private fun sameLanguage(voice: Voice, locale: Locale) = base(voice.locale) == base(locale)

    private fun installed(voice: Voice): Boolean =
        voice.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) != true

    private fun voices(engine: TextToSpeech, locale: Locale): List<Voice> {
        val all = try { engine.voices.orEmpty() } catch (_: Exception) { emptySet() }
        return all.filter { sameLanguage(it, locale) && installed(it) }.sortedWith(
            compareBy<Voice>({ it.isNetworkConnectionRequired }, { it.locale.toLanguageTag() != locale.toLanguageTag() }, { it.name })
        )
    }

    fun info(callback: (JSONObject) -> Unit) {
        ensure { engine ->
            val result = JSONObject().put("ready", engine != null)
            val rows = JSONArray()
            val availability = JSONObject()
            if (engine != null) {
                for (tag in allowed.sorted()) {
                    val locale = Locale.forLanguageTag(tag)
                    val available = try { engine.isLanguageAvailable(locale) } catch (_: Exception) { TextToSpeech.LANG_NOT_SUPPORTED }
                    val options = voices(engine, locale)
                    availability.put(tag, JSONObject().put("available", available >= TextToSpeech.LANG_AVAILABLE || options.isNotEmpty())
                        .put("missingData", available == TextToSpeech.LANG_MISSING_DATA))
                    for (v in options) rows.put(JSONObject().put("id",v.name).put("name",v.name)
                        .put("lang",v.locale.toLanguageTag()).put("network",v.isNetworkConnectionRequired))
                }
            }
            callback(result.put("voices",rows).put("availability",availability))
        }
    }

    fun speak(text: String, tag: String, requested: String, rate: Double, pitch: Double, callback: (String?) -> Unit) {
        if (closed || tag !in allowed || text.isBlank() || text.length > minOf(4000, TextToSpeech.getMaxSpeechInputLength()) ||
            requested.length > 300 || !rate.isFinite() || !pitch.isFinite()) {
            callback("没有可朗读的文字或语言"); return
        }
        stop()
        val epoch = playbackEpoch
        ensure { engine ->
            if (epoch != playbackEpoch || closed) { callback("朗读已停止"); return@ensure }
            if (engine == null) { callback("Android 系统语音引擎未就绪，请打开语音设置安装或启用引擎。"); return@ensure }
            val locale = Locale.forLanguageTag(tag)
            try {
                val options = voices(engine, locale)
                val requestedVoice = options.firstOrNull { it.name == requested }
                val selected = requestedVoice ?: options.firstOrNull()
                val languageResult = engine.setLanguage(locale)
                // A valid same-language installed voice may be usable even when the engine's
                // generic isLanguageAvailable result is unreliable; verify the selected voice.
                val voiceResult = selected?.let { engine.setVoice(it) }
                if (selected != null && voiceResult != TextToSpeech.SUCCESS) {
                    callback("无法选择 $tag 系统音色，请在语音设置中重新选择。"); return@ensure
                }
                if (selected == null && languageResult < TextToSpeech.LANG_AVAILABLE) {
                    callback("Android 缺少 $tag 语音数据。请在学习台的语音设置中打开系统语音包，安装对应语言。"); return@ensure
                }
                val currentVoice = engine.voice
                if (currentVoice != null && (!sameLanguage(currentVoice, locale) || !installed(currentVoice))) {
                    callback("Android 未能选择 $tag 的正确音色，请安装对应语音包；不会用其他语言代读。"); return@ensure
                }
                if (engine.setSpeechRate(rate.coerceIn(0.5,1.25).toFloat()) != TextToSpeech.SUCCESS ||
                    engine.setPitch(pitch.coerceIn(0.7,1.3).toFloat()) != TextToSpeech.SUCCESS) {
                    callback("系统语音语速或音高设置失败"); return@ensure
                }
                val id = "ld-tts-$epoch"
                val timeout = Runnable {
                    if (playing?.id == id) {
                        finish(id,"系统语音播放超时，请重试。")
                        try { engine.stop() } catch (_: Exception) {}
                    }
                }
                playing = Playing(id, callback, timeout)
                handler.postDelayed(timeout, 160000L)
                if (engine.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle(), id) != TextToSpeech.SUCCESS)
                    finish(id,"系统语音无法启动，请检查语音包。")
            } catch (_: Exception) {
                val id = "ld-tts-$epoch"
                if (playing?.id == id) finish(id,"系统语音无法启动，请检查语音引擎。")
                else callback("系统语音无法启动，请检查语音引擎。")
            }
        }
    }

    private fun finish(id: String, error: String?) {
        val active = playing ?: return
        if (active.id != id) return
        playing = null
        handler.removeCallbacks(active.timeout)
        active.finish(error)
    }

    fun stop() {
        ++playbackEpoch
        val active = playing
        if (active != null) finish(active.id,"朗读已停止")
        try { tts?.stop() } catch (_: Exception) {}
    }

    /** Force a fresh engine/voice list after returning from Android's own settings. */
    private fun reset() {
        stop()
        ++initEpoch
        initialized = false
        initializing = false
        try { tts?.shutdown() } catch (_: Exception) {}
        tts = null
        val callbacks = waiters.toList()
        waiters.clear()
        callbacks.forEach { it(null) }
    }

    fun openSettings(): Boolean {
        reset()
        // Settings first: allows changing preferred engine and opening its voice data controls.
        for (action in listOf("com.android.settings.TTS_SETTINGS", TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)) {
            try {
                context.startActivity(Intent(action))
                return true
            } catch (_: Exception) { /* vendor may expose only one of these */ }
        }
        return false
    }

    fun close() {
        closed = true
        reset()
        handler.removeCallbacksAndMessages(null)
    }
}
