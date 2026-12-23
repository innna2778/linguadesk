package com.linguadesk.preview

import android.net.Uri
import org.json.JSONObject
import org.json.JSONTokener
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import java.io.ByteArrayOutputStream
import java.util.Collections

/** Preview intentionally cannot write to Drive, even if the page requests it. */
class NativeDrive {
    companion object {
        const val READ_SCOPE = "https://www.googleapis.com/auth/drive.readonly"
        private const val BASE = "https://www.googleapis.com/drive/v3"
        private const val PARENT = "19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV"
        private const val CANONICAL = "1citlNOth7n0P8X1SafmAv7daEjUnEpXJ"
        private const val MANIFEST = "1_YovbEVe1uOuErKOWx6LBSheYKo2NIAd"
        private const val MAX_BYTES = 32 * 1024 * 1024
        private val publicationPrefixes = listOf("ld-v2-pub-","ld-chem-pub-","ld-chem-ext-","ld-ai-pub-","ld-math-module-pub-")
        private val idPattern = Regex("[A-Za-z0-9_-]{8,150}")
    }
    @Volatile private var token: String? = null
    private val allowed = Collections.synchronizedSet(mutableSetOf(CANONICAL, MANIFEST))
    @Synchronized fun connect(value: String) {
        require(value.isNotBlank()); allowed.clear(); allowed.addAll(listOf(CANONICAL,MANIFEST)); token=value
    }
    @Synchronized fun disconnect() { token=null; allowed.clear(); allowed.addAll(listOf(CANONICAL,MANIFEST)) }
    fun get(path: String): Any {
        val access=token ?: error("请先连接 Google Drive")
        require(path.startsWith("/files") && path.length<=8000 && !path.contains("#"))
        val url=Uri.parse(BASE+path)
        require(url.scheme=="https" && url.host=="www.googleapis.com")
        val segments=url.pathSegments
        require(segments.size in 3..4 && segments.take(3)==listOf("drive","v3","files"))
        val id=segments.getOrNull(3)
        if(id==null) {
            val query=url.getQueryParameter("q") ?: error("只允许检索 LinguaDesk 档案目录")
            require(query.contains("'$PARENT' in parents") && publicationPrefixes.any { query.contains(it) })
        } else require(idPattern.matches(id) && allowed.contains(id)) { "文件未列入 LinguaDesk 档案索引" }
        val connection=URL(url.toString()).openConnection() as HttpsURLConnection
        try {
            connection.requestMethod="GET"
            connection.instanceFollowRedirects=false
            connection.connectTimeout=15_000; connection.readTimeout=45_000
            connection.setRequestProperty("Authorization","Bearer $access")
            connection.setRequestProperty("Accept","application/json")
            val code=connection.responseCode
            if(code==401) { if(token==access) disconnect(); error("Google 授权已过期，请重新连接") }
            require(code in 200..299) { "Google Drive 读取失败（$code），未修改任何云端数据" }
            require(connection.contentLengthLong<=MAX_BYTES)
            val bytes=ByteArrayOutputStream()
            connection.inputStream.use { source ->
                val buffer=ByteArray(16384)
                while(true) { val n=source.read(buffer); if(n<0)break; require(bytes.size()+n<=MAX_BYTES){"档案超过预览版单文件限制"}; bytes.write(buffer,0,n) }
            }
            val value=JSONTokener(bytes.toString(Charsets.UTF_8.name())).nextValue()
            require(token==access) {"授权已断开"}
            if(value is JSONObject) {
                if(id==null){
                    val files=value.optJSONArray("files")
                    if(files!=null) for(i in 0 until files.length()){
                        val item=files.getJSONObject(i);val name=item.optString("name");val fileId=item.optString("id")
                        val parents=item.optJSONArray("parents")
                        val inFolder=parents!=null && (0 until parents.length()).any{parents.optString(it)==PARENT}
                        if(inFolder && idPattern.matches(fileId) && publicationPrefixes.any{name.startsWith(it)}) allowed.add(fileId)
                    }
                }
                if(id==MANIFEST && value.optString("app")=="LinguaDesk" && value.optInt("schemaVersion")==2 && value.optString("legacyFileId")==CANONICAL){
                    val parts=value.optJSONArray("parts")
                    if(parts!=null) for(i in 0 until parts.length()){
                        val part=parts.getJSONObject(i);val partId=part.optString("fileId")
                        if(idPattern.matches(partId) && part.optString("name").startsWith("ld-v2-")) allowed.add(partId)
                    }
                }
            }
            return value
        } finally { connection.disconnect() }
    }
}

