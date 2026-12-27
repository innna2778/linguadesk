package com.linguadesk.preview

import android.content.Context
import android.graphics.BitmapFactory
import android.os.SystemClock
import android.util.AtomicFile
import android.webkit.WebResourceResponse
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** Non-executable public assets only. No account, lesson, or Drive data enters this policy. */
internal object WallpaperPolicy {
    private val themes = setOf("frutiger", "fluent", "aero", "ancient-forest", "volcanic-lava",
        "golden-autumn", "lunar-surface", "christmas-eve", "starry-universe", "holy-light-temple")
    const val MAX_BYTES = 6 * 1024 * 1024
    const val MAX_MANIFEST_BYTES = 32 * 1024
    const val BASE = "https://raw.githubusercontent.com/innna2778/linguadesk/wallpapers-live/"
    private val hashPattern = Regex("[0-9a-f]{64}")
    data class Entry(val sha256: String, val bytes: Int)

    fun validKey(key: String): Boolean {
        val parts = key.split('/')
        return parts.size == 2 && parts[0] in themes && parts[1] in setOf("light", "dark")
    }
    fun validHash(hash: String) = hashPattern.matches(hash)
    fun entry(manifest: JSONObject, key: String): Entry? {
        require(validKey(key))
        require(manifest.optInt("schema", -1) == 1)
        val value = manifest.optJSONObject("images")?.optJSONObject(key) ?: return null
        val sha = value.getString("sha256")
        val length = value.getInt("bytes")
        require(validHash(sha) && length in 1..MAX_BYTES)
        return Entry(sha, length)
    }
    fun sha256(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256").digest(bytes)
        .joinToString("") { "%02x".format(it.toInt() and 255) }
    fun isWebP(bytes: ByteArray): Boolean = bytes.size >= 12 &&
        String(bytes, 0, 4, Charsets.US_ASCII) == "RIFF" &&
        String(bytes, 8, 4, Charsets.US_ASCII) == "WEBP"
    fun acceptableDimensions(width: Int, height: Int): Boolean =
        width in 720..4096 && height in 720..4096 &&
        maxOf(width, height) >= 1280 && width.toLong() * height <= 16_000_000
    fun matches(entry: Entry, bytes: ByteArray): Boolean =
        bytes.size == entry.bytes && isWebP(bytes) && sha256(bytes) == entry.sha256
    fun readLimited(input: InputStream, max: Int): ByteArray {
        val result = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            require(result.size() + count <= max) { "Wallpaper exceeds size limit" }
            result.write(buffer, 0, count)
        }
        return result.toByteArray()
    }
}

/** Exact downloaded bytes are atomically stored per theme/mode in app-private storage. */
internal class WallpaperStore(context: Context) {
    private val dir = File(context.filesDir, "wallpapers-v1")
    private val lastCheck = mutableMapOf<String, Long>()

    private fun file(key: String): AtomicFile {
        require(WallpaperPolicy.validKey(key))
        return AtomicFile(File(dir, key.replace('/', '-') + ".webp"))
    }
    @Synchronized
    private fun read(key: String): ByteArray? = try {
        file(key).openRead().use { WallpaperPolicy.readLimited(it, WallpaperPolicy.MAX_BYTES) }
            .takeIf(WallpaperPolicy::isWebP)?.takeIf(::hasQuality)
    } catch (_: Exception) { null }

    @Synchronized
    private fun save(key: String, bytes: ByteArray) {
        require(dir.isDirectory || dir.mkdirs())
        val target = file(key)
        val stream = target.startWrite()
        try { stream.write(bytes); target.finishWrite(stream) }
        catch (e: Exception) { target.failWrite(stream); throw e }
    }
    @Synchronized
    private fun shouldCheck(key: String): Boolean {
        val now = SystemClock.elapsedRealtime()
        val last = lastCheck[key]
        if (last != null && now - last < 60_000L) return false
        lastCheck[key] = now
        return true
    }
    /** The launcher only consumes the same validated, app-private image; never network I/O. */
    fun widgetBitmap(key: String): android.graphics.Bitmap? {
        if(!WallpaperPolicy.validKey(key)) return null
        val bytes=read(key) ?: return null
        return BitmapFactory.decodeByteArray(bytes,0,bytes.size,BitmapFactory.Options().apply{inSampleSize=2})
    }
    fun cached(key: String): JSONObject? {
        require(WallpaperPolicy.validKey(key))
        val data = read(key) ?: return null
        return JSONObject().put("sha256", WallpaperPolicy.sha256(data))
    }
    private fun fetch(path: String, limit: Int): ByteArray {
        // The only two callers use literal manifest.json or a validated hash.
        val connection = URL(WallpaperPolicy.BASE + path).openConnection() as HttpURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 7000
            connection.readTimeout = 7000
            connection.requestMethod = "GET"
            connection.useCaches = false
            connection.setRequestProperty("Cache-Control", "no-cache")
            require(connection.responseCode == 200)
            require(connection.contentLengthLong <= limit)
            return connection.inputStream.use { WallpaperPolicy.readLimited(it, limit) }
        } finally { connection.disconnect() }
    }
    private fun hasQuality(data: ByteArray): Boolean {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(data, 0, data.size, bounds)
        return bounds.outMimeType == "image/webp" && WallpaperPolicy.acceptableDimensions(bounds.outWidth, bounds.outHeight)
    }
    private fun decodable(data: ByteArray): Boolean {
        if (!hasQuality(data)) return false
        val sample = BitmapFactory.Options().apply { inSampleSize = 4 }
        val bitmap = BitmapFactory.decodeByteArray(data, 0, data.size, sample) ?: return false
        bitmap.recycle()
        return true
    }
    fun refresh(key: String): JSONObject? {
        require(WallpaperPolicy.validKey(key))
        if (!shouldCheck(key)) return cached(key)
        try {
            val manifest = JSONObject(String(fetch("manifest.json", WallpaperPolicy.MAX_MANIFEST_BYTES), Charsets.UTF_8))
            val entry = WallpaperPolicy.entry(manifest, key) ?: return cached(key)
            if (cached(key)?.optString("sha256") == entry.sha256) return cached(key)
            val data = fetch("images/" + entry.sha256 + ".webp", entry.bytes)
            require(WallpaperPolicy.matches(entry, data) && decodable(data))
            save(key, data)
        } catch (_: Exception) {
            // Failed/offline/invalid download: never remove the last good local image.
        }
        return cached(key)
    }
    fun serve(path: String): WebResourceResponse? {
        val parts = path.split('/')
        if (parts.size != 3 || !parts[2].endsWith(".webp")) return null
        val key = parts[0] + "/" + parts[1]
        val hash = parts[2].removeSuffix(".webp")
        if (!WallpaperPolicy.validKey(key) || !WallpaperPolicy.validHash(hash)) return null
        val bytes = read(key) ?: return null
        if (WallpaperPolicy.sha256(bytes) != hash) return null
        return WebResourceResponse("image/webp", null, 200, "OK",
            mapOf("Cache-Control" to "private, max-age=31536000, immutable", "X-Content-Type-Options" to "nosniff"),
            ByteArrayInputStream(bytes))
    }
}
