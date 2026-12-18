package com.linguadesk.preview

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.*
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalTime
import java.util.concurrent.TimeUnit

internal object StudyReminder {
    private const val PREF="ld_android_reminder_v1"
    private const val WORK="ld_android_daily_reminder"
    private const val CHANNEL="daily-study"
    private fun prefs(c:Context)=c.getSharedPreferences(PREF,Context.MODE_PRIVATE)
    fun status(c:Context)=JSONObject().put("enabled",prefs(c).getBoolean("enabled",false)).put("time",prefs(c).getString("time","15:00"))
    fun permitted(c:Context)=Build.VERSION.SDK_INT<33||c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED
    fun configure(c:Context,enabled:Boolean,time:String){
        val parsed=LocalTime.parse(time)
        require(time.matches(Regex("[0-9]{2}:[0-9]{2}")))
        if(enabled)require(permitted(c)){"请先允许系统通知"}
        prefs(c).edit().putBoolean("enabled",enabled).putString("time",parsed.toString()).apply()
        if(enabled){
            val req=PeriodicWorkRequestBuilder<ReminderWorker>(15,TimeUnit.MINUTES).build()
            WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK,ExistingPeriodicWorkPolicy.UPDATE,req)
        }else{
            WorkManager.getInstance(c).cancelUniqueWork(WORK)
            c.getSystemService(NotificationManager::class.java).cancel(201)
        }
    }
    @Synchronized fun remind(c:Context) {
        val p=prefs(c)
        if(!p.getBoolean("enabled",false)||!permitted(c))return
        val today=LocalDate.now().toString()
        val target=LocalTime.parse(p.getString("time","15:00")!!)
        // Do not produce delayed notifications in the middle of the night.
        val now=LocalTime.now()
        if(now<target||java.time.Duration.between(target,now).toMinutes()>=180||p.getString("last",null)==today)return
        val snapshot=WidgetStore.today(c)
        if(snapshot!=null&&snapshot.total>0&&snapshot.completed==snapshot.total)return
        val manager=c.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(CHANNEL,"每日学习提醒",NotificationManager.IMPORTANCE_DEFAULT).apply{description="提醒今日尚未完成的建议课程"})
        if(!manager.areNotificationsEnabled())return
        val targetLesson=snapshot?.rows?.firstOrNull{!it.done}?.id ?: ""
        val intent=Intent(c,MainActivity::class.java).apply{
            action="com.linguadesk.OPEN_REMINDER"
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("widgetLesson",targetLesson)
        }
        val pending=PendingIntent.getActivity(c,201,intent,PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val body=if(snapshot!=null&&snapshot.total>0)"今日还剩 ${snapshot.total-snapshot.completed} 节建议课程，准备好继续了吗？" else "打开 LinguaDesk 查看今天的课程安排。"
        if(Build.VERSION.SDK_INT>=33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return
        try{
            manager.notify(201,NotificationCompat.Builder(c,CHANNEL).setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle("今日学习时间").setContentText(body).setContentIntent(pending).setAutoCancel(true)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).build())
            p.edit().putString("last",today).apply()
        }catch(_:SecurityException){}
    }
}
class ReminderWorker(context:Context,params:WorkerParameters):Worker(context,params){
    override fun doWork():Result{
        StudyReminder.remind(applicationContext)
        return Result.success()
    }
}
