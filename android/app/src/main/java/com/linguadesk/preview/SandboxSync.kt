package com.linguadesk.preview

import android.accounts.Account
import android.content.Context
import android.net.Uri
import android.util.AtomicFile
import androidx.work.*
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import com.google.android.gms.tasks.Tasks
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.URL
import java.util.UUID
import java.util.concurrent.TimeUnit
import javax.net.ssl.HttpsURLConnection

/** Separate private Drive appDataFolder. Production files are never written. */
internal object SandboxSync {
    const val SCOPE="https://www.googleapis.com/auth/drive.appdata"
    private const val PREF="ld_android_sandbox_v1"
    private const val PERIODIC="ld_android_sandbox_periodic"
    private const val NOW="ld_android_sandbox_now"
    private fun prefs(c:Context)=c.getSharedPreferences(PREF,Context.MODE_PRIVATE)
    private fun file(c:Context)=AtomicFile(File(c.noBackupFilesDir,"ld-sandbox-progress-v1.json"))
    @Synchronized fun account(c:Context):String?=prefs(c).getString("account",null)
    @Synchronized fun enable(c:Context,name:String) {
        val prior=account(c)
        require(prior==null||prior==name){"请先关闭测试同步，再切换账号"}
        require(name.isNotBlank())
        if(prior==null){file(c).delete();prefs(c).edit().putString("account",name).putString("device",UUID.randomUUID().toString()).putString("status","已授权，待本机进度").commit()}
        schedule(c)
    }
    @Synchronized fun disable(c:Context) {
        prefs(c).edit().clear().commit();file(c).delete()
        WorkManager.getInstance(c).cancelUniqueWork(PERIODIC)
        WorkManager.getInstance(c).cancelUniqueWork(NOW)
    }
    @Synchronized fun status(c:Context)=JSONObject().put("enabled",account(c)!=null)
        .put("status",prefs(c).getString("status","未启用（生产云端保持只读）"))
        .put("lastSync",prefs(c).getLong("lastSync",0))
    @Synchronized fun setStatus(c:Context,name:String,message:String,success:Boolean=false){
        if(account(c)!=name)return
        val edit=prefs(c).edit().putString("status",message)
        if(success)edit.putLong("lastSync",System.currentTimeMillis())
        edit.apply()
    }
    @Synchronized fun device(c:Context,name:String):String {
        check(account(c)==name){"测试同步已关闭"}
        return prefs(c).getString("device",null) ?: error("缺少设备标识")
    }
    @Synchronized fun progress(c:Context):JSONObject {
        if(account(c)==null)return SandboxProgress.empty()
        val f=file(c)
        return if(f.baseFile.exists())SandboxProgress.parse(f.readFully().toString(Charsets.UTF_8)) else SandboxProgress.empty()
    }
    @Synchronized fun offer(c:Context,raw:String,name:String?=null):JSONObject {
        val current=account(c) ?: return SandboxProgress.empty()
        check(name==null||name==current){"测试同步账号已改变"}
        val combined=SandboxProgress.merge(progress(c),SandboxProgress.parse(raw))
        val content=SandboxProgress.stable(combined)
        val f=file(c);val stream=f.startWrite()
        try{stream.write(content.toByteArray(Charsets.UTF_8));f.finishWrite(stream)}catch(e:Exception){f.failWrite(stream);throw e}
        return combined
    }
    fun schedule(c:Context){
        val network=Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        val periodic=PeriodicWorkRequestBuilder<SandboxWorker>(30,TimeUnit.MINUTES).setConstraints(network).build()
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(PERIODIC,ExistingPeriodicWorkPolicy.KEEP,periodic)
    }
    fun now(c:Context){
        if(account(c)==null)return
        val work=OneTimeWorkRequestBuilder<SandboxWorker>().setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
        WorkManager.getInstance(c).enqueueUniqueWork(NOW,ExistingWorkPolicy.KEEP,work)
    }
}

class SandboxWorker(context:Context,params:WorkerParameters):Worker(context,params) {
    companion object { private val lock=Any() }
    override fun doWork():Result=synchronized(lock){
        val c=applicationContext
        val name=SandboxSync.account(c) ?: return@synchronized Result.success()
        try{
            val req=AuthorizationRequest.builder().setAccount(Account(name,"com.google")).setRequestedScopes(listOf(Scope(SandboxSync.SCOPE))).build()
            val auth=Tasks.await(Identity.getAuthorizationClient(c).authorize(req),35,TimeUnit.SECONDS)
            @Suppress("DEPRECATION")
            val returned=auth.toGoogleSignInAccount()?.account?.name
            val token=auth.accessToken
            if(auth.hasResolution()||token.isNullOrBlank()||returned!=name||!auth.grantedScopes.contains(SandboxSync.SCOPE)){
                SandboxSync.setStatus(c,name,"需在学习台重新授权；已暂停后台同步")
                return@synchronized Result.success()
            }
            val service=SandboxDrive(token)
            val device=SandboxSync.device(c,name)
            val records=service.list()
            var merged=SandboxSync.progress(c)
            // Latest immutable snapshot per device only. No PATCH/DELETE, no production URI.
            records.groupBy{it.device}.values.mapNotNull{it.firstOrNull()}.forEach{
                val remote=service.read(it)
                merged=SandboxProgress.merge(merged,remote)
            }
            if(isStopped||SandboxSync.account(c)!=name||SandboxSync.device(c,name)!=device)return@synchronized Result.success()
            merged=SandboxSync.offer(c,SandboxProgress.stable(merged),name)
            val raw=SandboxProgress.stable(merged)
            val digest=SandboxProgress.sha(raw)
            if(merged.optLong("updatedAt")>0L&&records.none{it.device==device&&it.digest==digest}){
                if(isStopped||SandboxSync.account(c)!=name)return@synchronized Result.success()
                val uploaded=service.create(device,digest,raw)
                require(SandboxProgress.stable(service.read(uploaded))==raw){"测试快照回读不一致"}
            }
            if(SandboxSync.account(c)==name)SandboxSync.setStatus(c,name,"测试进度双向同步完成",true)
            Result.success()
        }catch(_:Exception){
            SandboxSync.setStatus(c,name,"同步暂未完成；原始学习数据保留，将重试")
            Result.retry()
        }
    }
}

private class SandboxDrive(private val token:String){
    data class Record(val id:String,val device:String,val digest:String)
    private val namePattern=Regex("ld-android-progress-v1-([a-f0-9-]{36})-([a-f0-9]{64})\\.json")
    private val idPattern=Regex("[A-Za-z0-9_-]{8,150}")
    private val base="https://www.googleapis.com"
    private fun request(path:String,body:ByteArray?=null,contentType:String?=null,max:Int=SandboxProgress.MAX_BYTES):String{
        val connection=URL(base+path).openConnection() as HttpsURLConnection
        try{
            connection.instanceFollowRedirects=false;connection.connectTimeout=15000;connection.readTimeout=45000
            connection.requestMethod=if(body==null)"GET" else "POST"
            connection.setRequestProperty("Authorization","Bearer $token")
            connection.setRequestProperty("Accept","application/json")
            if(body!=null){connection.doOutput=true;connection.setRequestProperty("Content-Type",contentType!!);connection.setFixedLengthStreamingMode(body.size);connection.outputStream.use{it.write(body)}}
            require(connection.responseCode in 200..299){"测试档案访问失败"}
            require(connection.contentLengthLong<=max)
            val out=ByteArrayOutputStream();connection.inputStream.use{input->val buffer=ByteArray(16384);while(true){val n=input.read(buffer);if(n<0)break;require(out.size()+n<=max);out.write(buffer,0,n)}}
            return out.toString("UTF-8")
        }finally{connection.disconnect()}
    }
    fun list():List<Record>{
        val results=mutableListOf<Record>();var page:String?=null
        repeat(30){
            val query=Uri.Builder().appendQueryParameter("spaces","appDataFolder")
                .appendQueryParameter("q","name contains 'ld-android-progress-v1-' and trashed = false")
                .appendQueryParameter("fields","nextPageToken,files(id,name,createdTime)")
                .appendQueryParameter("orderBy","createdTime desc").appendQueryParameter("pageSize","100")
            page?.let{query.appendQueryParameter("pageToken",it)}
            val response=JSONObject(request("/drive/v3/files?"+query.build().encodedQuery))
            val files=response.getJSONArray("files")
            for(i in 0 until files.length()){
                val f=files.getJSONObject(i);val match=namePattern.matchEntire(f.getString("name")) ?: continue
                val id=f.getString("id");if(idPattern.matches(id))results.add(Record(id,match.groupValues[1],match.groupValues[2]))
            }
            page=response.optString("nextPageToken").takeIf{it.isNotBlank()}
            if(page==null)return results
        }
        error("测试快照过多；停止以保护记录")
    }
    fun read(record:Record):JSONObject{
        require(idPattern.matches(record.id))
        val raw=request("/drive/v3/files/"+record.id+"?alt=media")
        require(SandboxProgress.sha(raw)==record.digest){"快照指纹不匹配"}
        return SandboxProgress.parse(raw)
    }
    fun create(device:String,digest:String,raw:String):Record{
        require(SandboxProgress.sha(raw)==digest)
        val name="ld-android-progress-v1-$device-$digest.json"
        require(namePattern.matches(name))
        val metadata=JSONObject().put("name",name).put("parents",org.json.JSONArray(listOf("appDataFolder"))).put("mimeType","application/json")
        val boundary="ld_"+UUID.randomUUID().toString().replace("-","")
        val content=("--$boundary\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n$metadata\r\n--$boundary\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n$raw\r\n--$boundary--\r\n").toByteArray(Charsets.UTF_8)
        val response=JSONObject(request("/upload/drive/v3/files?uploadType=multipart&fields=id",content,"multipart/related; boundary=$boundary"))
        val id=response.getString("id");require(idPattern.matches(id))
        return Record(id,device,digest)
    }
}
