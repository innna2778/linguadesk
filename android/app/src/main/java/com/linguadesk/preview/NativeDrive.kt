package com.linguadesk.preview

import android.net.Uri
import org.json.JSONObject
import org.json.JSONTokener
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import java.io.ByteArrayOutputStream
import java.util.Collections

/** Read-only course access; independently authorized, identity-verified progress-only writes. */
class NativeDrive {
    companion object {
        const val READ_SCOPE = "https://www.googleapis.com/auth/drive.readonly"
        const val PROGRESS_WRITE_SCOPE = "https://www.googleapis.com/auth/drive.file"
        private const val DATA_NAME = "linguadesk-data.json"
        private const val BASE = "https://www.googleapis.com/drive/v3"
        private const val PARENT = "19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV"
        private const val CANONICAL = "1citlNOth7n0P8X1SafmAv7daEjUnEpXJ"
        private const val MANIFEST = "1_YovbEVe1uOuErKOWx6LBSheYKo2NIAd"
        private const val MAX_BYTES = 32 * 1024 * 1024
        private val publicationPrefixes = listOf("ld-v2-pub-","ld-chem-pub-","ld-chem-ext-","ld-ai-pub-","ld-math-module-pub-")
        private val idPattern = Regex("[A-Za-z0-9_-]{8,150}")
    }
    @Volatile private var token: String? = null
    @Volatile private var progressWriteToken: String? = null

    /**
     * AuthorizationResult.toGoogleSignInAccount() is only a nullable hint, not
     * a dependable identity proof. Drive about.get returns the user permissionId
     * under both drive.readonly and drive.file; verify *both* token owners.
     * This check runs on the native IO executor, never on the UI thread.
     */
    private fun driveAboutUser(access:String):String {
        val conn=URL("$BASE/about?fields=user(permissionId)").openConnection() as HttpsURLConnection
        try {
            conn.requestMethod="GET"
            conn.instanceFollowRedirects=false
            conn.connectTimeout=15_000
            conn.readTimeout=20_000
            conn.setRequestProperty("Authorization","Bearer $access")
            conn.setRequestProperty("Accept","application/json")
            val code=conn.responseCode
            require(code in 200..299) { "Google Drive 无法验证授权账号（HTTP $code），已停止上传" }
            val out=ByteArrayOutputStream()
            conn.inputStream.use { input ->
                val buffer=ByteArray(4096)
                while(true) {
                    val count=input.read(buffer)
                    if(count<0)break
                    require(out.size()+count<=16_384) { "Google Drive 账号验证响应异常，已停止上传" }
                    out.write(buffer,0,count)
                }
            }
            return out.toString(Charsets.UTF_8.name())
        } finally { conn.disconnect() }
    }

    internal fun verifySameDriveUser(readInfo:String,writeInfo:String) {
        fun permissionId(info:String):String {
            val id=JSONObject(info).optJSONObject("user")?.optString("permissionId","")?.trim().orEmpty()
            require(id.isNotBlank() && id!="null") { "Google Drive 未返回可验证账号标识，已停止上传" }
            return id
        }
        require(permissionId(readInfo)==permissionId(writeInfo)) {
            "写入授权账号与课程读取账号不一致，已拒绝上传"
        }
    }

    @Synchronized fun connectProgressWrite(value:String) {
        require(value.isNotBlank()) { "缺少学习进度写入授权" }
        val readAccess=token ?: error("请先完成 Google Drive 课程读取授权")
        // Never trust a cached email or a nullable GoogleSignInAccount hint.
        val readUser=java.util.concurrent.FutureTask<String> { driveAboutUser(readAccess) }
        Thread(readUser,"DriveReadIdentity").start()
        val writeUser=driveAboutUser(value)
        val reader=try { readUser.get() } catch(e:java.util.concurrent.ExecutionException) { throw (e.cause ?: e) }
        verifySameDriveUser(reader,writeUser)
        progressWriteToken=value
    }
    fun canWriteProgress():Boolean = !progressWriteToken.isNullOrBlank()
    private val allowed = Collections.synchronizedSet(mutableSetOf(CANONICAL, MANIFEST))
    @Synchronized fun connect(value:String) {
        require(value.isNotBlank()) { "缺少 Google Drive 读取令牌" }
        allowed.clear();allowed.addAll(listOf(CANONICAL,MANIFEST))
        // A new read session must revalidate any separate write token.
        progressWriteToken=null
        token=value
    }
    @Synchronized fun disconnect() { token=null; progressWriteToken=null; allowed.clear(); allowed.addAll(listOf(CANONICAL,MANIFEST)) }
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
    /**
     * Write ONLY monotonic learning progress to the fixed legacy learning archive.
     * OAuth scope is requested separately, on the user's direct click. Course bodies,
     * publisher indexes and user settings are never accepted from the phone upload.
     * A verified Drive copy is created before every patch.
     */
    @Synchronized fun syncProgress(progressRaw:String,includeState:Boolean=false):JSONObject {
        val access=progressWriteToken ?: error("请先明确授权学习进度上传")
        val offered=SandboxProgress.parse(progressRaw)
        fun request(path:String,method:String="GET",content:String?=null):String {
            require(path.startsWith("https://www.googleapis.com/drive/v3/files/$CANONICAL")
                || path.startsWith("https://www.googleapis.com/upload/drive/v3/files/$CANONICAL")
                || path.startsWith("https://www.googleapis.com/drive/v3/files/"))
            val conn=URL(path).openConnection() as HttpsURLConnection
            try {
                conn.requestMethod=if(method=="PATCH") "POST" else method
                if(method=="PATCH")conn.setRequestProperty("X-HTTP-Method-Override","PATCH")
                conn.instanceFollowRedirects=false
                conn.connectTimeout=15_000
                conn.readTimeout=45_000
                conn.setRequestProperty("Authorization","Bearer $access")
                conn.setRequestProperty("Accept","application/json")
                if(content!=null) {
                    val bytes=content.toByteArray(Charsets.UTF_8)
                    require(bytes.size<=MAX_BYTES)
                    conn.doOutput=true
                    conn.setRequestProperty("Content-Type","application/json; charset=UTF-8")
                    conn.setFixedLengthStreamingMode(bytes.size)
                    conn.outputStream.use { it.write(bytes) }
                }
                val code=conn.responseCode
                if(code==401 && progressWriteToken==access)progressWriteToken=null
                require(code in 200..299) {
                    if(code==403) "当前 Google 授权未允许编辑固定主档；保留本机记录，不扩大权限"
                    else "Google Drive 进度请求失败（$code），未确认上传"
                }
                require(conn.contentLengthLong<=MAX_BYTES)
                val out=ByteArrayOutputStream()
                conn.inputStream.use { input ->
                    val buffer=ByteArray(16384)
                    while(true) {
                        val n=input.read(buffer); if(n<0)break
                        require(out.size()+n<=MAX_BYTES)
                        out.write(buffer,0,n)
                    }
                }
                return out.toString(Charsets.UTF_8.name())
            } finally { conn.disconnect() }
        }
        val media="$BASE/files/$CANONICAL?alt=media"
        val metaUrl="$BASE/files/$CANONICAL?fields=id,name,size,modifiedTime,parents"
        val originalText=request(media)
        val original=JSONObject(originalText)
        require(original.optString("app")=="LinguaDesk" && original.optInt("schemaVersion")==1)
        val originalState=original.getJSONObject("state")
        require(originalState.optJSONArray("customLessons")!=null && original.optJSONArray("lessonArchive")!=null)
        val progress=JSONObject().put("version",1)
            .put("updatedAt",originalState.optLong("updatedAt").coerceAtLeast(0L))
            .put("completed",originalState.optJSONObject("completed") ?: JSONObject())
            .put("answers",originalState.optJSONObject("answers") ?: JSONObject())
            .put("flashcards",originalState.optJSONArray("flashcards") ?: org.json.JSONArray())
        val prior=SandboxProgress.parse(progress.toString())
        val merged=SandboxProgress.merge(prior,offered)
        fun substantive(p:JSONObject):String=SandboxProgress.stable(
            JSONObject().put("completed",p.getJSONObject("completed"))
                .put("answers",p.getJSONObject("answers"))
                .put("flashcards",p.getJSONArray("flashcards")))
        val changed=substantive(merged)!=substantive(prior)
        if(!changed) return JSONObject().put("uploaded",false).put("alreadyCurrent",true).apply { if(includeState) put("verifiedState",originalState) }
            .put("completed",prior.getJSONObject("completed").length())
        // Never advance only a timestamp, and never downgrade course/quiz state.
        val draftState=JSONObject(originalState.toString())
        draftState.put("completed",merged.getJSONObject("completed"))
            .put("answers",merged.getJSONObject("answers"))
            .put("flashcards",merged.getJSONArray("flashcards"))
            .put("updatedAt",maxOf(System.currentTimeMillis(),originalState.optLong("updatedAt")))
        val next=JSONObject(original.toString()).put("state",draftState)
        val originalMetadata=JSONObject(request(metaUrl))
        require(originalMetadata.optString("name")==DATA_NAME && originalMetadata.optString("id")==CANONICAL)
        val parents=originalMetadata.getJSONArray("parents")
        require(parents.length()==1 && parents.getString(0).isNotBlank())
        val backupName="linguadesk-data.backup-before-progress-"+System.currentTimeMillis()+".json"
        val copy=JSONObject(request("$BASE/files/$CANONICAL/copy?fields=id,name,parents","POST",
            JSONObject().put("name",backupName).put("parents",parents).toString()))
        val backupId=copy.getString("id")
        require(idPattern.matches(backupId) && copy.getString("name")==backupName)
        require(SandboxProgress.stable(JSONObject(request("$BASE/files/$backupId?alt=media")))==
            SandboxProgress.stable(original)) { "备份回读不一致，已中止上传" }
        val currentMetadata=JSONObject(request(metaUrl))
        require(currentMetadata.optString("modifiedTime")==originalMetadata.optString("modifiedTime")
            && currentMetadata.optString("size")==originalMetadata.optString("size")) {
            "云端档案同步期间被修改；保留备份，请重试"
        }
        val url="https://www.googleapis.com/upload/drive/v3/files/$CANONICAL?uploadType=media&fields=id"
        request(url,"PATCH",next.toString())
        val checked=JSONObject(request(media))
        require(SandboxProgress.stable(checked)==SandboxProgress.stable(next)){
            "上传后完整回读不一致，备份已保留，禁止继续覆盖"
        }
        // Verify the reader-visible course and publication data are unchanged.
        require(SandboxProgress.stable(checked.getJSONObject("state").getJSONArray("customLessons"))==
            SandboxProgress.stable(originalState.getJSONArray("customLessons"))
            && SandboxProgress.stable(checked.getJSONArray("lessonArchive"))==
            SandboxProgress.stable(original.getJSONArray("lessonArchive")))
        return JSONObject().put("uploaded",true).put("backupId",backupId).apply { if(includeState) put("verifiedState",checked.getJSONObject("state")) }
            .put("completed",merged.getJSONObject("completed").length())
            .put("answers",merged.getJSONObject("answers").length())
            .put("flashcards",merged.getJSONArray("flashcards").length())
    }

}

