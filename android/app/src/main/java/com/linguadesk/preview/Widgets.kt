package com.linguadesk.preview

import android.app.Activity
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.*
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.util.TypedValue
import java.util.concurrent.Executors
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.time.LocalDate

data class CourseRow(val id: String, val language: String, val title: String, val done: Boolean)
data class StudySnapshot(val date: String, val rows: List<CourseRow>, val theme: String, val mode: String) {
    val completed get() = rows.count { it.done }
    val total get() = rows.size
}
object WidgetStore {
    private const val PREF = "linguadesk_widget_v1"
    private val idPattern = Regex("[A-Za-z0-9_-]{1,120}")
    private val themes = setOf("frutiger","fluent","aero","ancient-forest","volcanic-lava","golden-autumn","lunar-surface","christmas-eve","starry-universe","holy-light-temple")
    fun parse(json: String): StudySnapshot {
        require(json.toByteArray().size <= 24_000)
        val o = JSONObject(json)
        require(o.optInt("version") == 1)
        val date = o.getString("date"); LocalDate.parse(date)
        val array = o.getJSONArray("rows"); require(array.length() <= 8)
        val ids = HashSet<String>()
        val rows = (0 until array.length()).map { i ->
            val r = array.getJSONObject(i); val id = r.getString("id")
            require(idPattern.matches(id) && ids.add(id))
            CourseRow(id, r.getString("language").take(12), r.getString("title").take(110), r.getBoolean("done"))
        }
        return StudySnapshot(date, rows, o.optString("theme").takeIf { it in themes } ?: "frutiger",
            if(o.optString("mode")=="dark") "dark" else "light")
    }
    fun save(context: Context, json: String) {
        parse(json) // Reject malformed and oversized snapshots before writing.
        val prefs=context.getSharedPreferences(PREF,Context.MODE_PRIVATE)
        if(prefs.getString("snapshot",null)==json)return
        prefs.edit().putString("snapshot",json).apply()
        refresh(context)
    }
    fun latest(context: Context): StudySnapshot? = try {
        val source = context.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString("snapshot", null)
        source?.let {
            val snapshot=parse(it)
            if(!JSONObject(it).optBoolean("followSystem",false)) snapshot
            else {
                val night=context.resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK
                snapshot.copy(mode=if(night==android.content.res.Configuration.UI_MODE_NIGHT_YES)"dark" else "light")
            }
        }
    } catch(_: Exception) { null }
    fun today(context: Context): StudySnapshot? = latest(context)?.takeIf { it.date==LocalDate.now().toString() }
    private val worker=Executors.newSingleThreadExecutor()
    private val refreshQueued=AtomicBoolean(false)
    internal fun runWidgetJob(work:()->Unit) { worker.execute(work) }
    private val resizes=ConcurrentHashMap<Int,BroadcastReceiver.PendingResult>()
    internal fun resize(c:Context,m:AppWidgetManager,id:Int,courses:Boolean,pending:BroadcastReceiver.PendingResult?) {
        if(pending==null){runWidgetJob{render(c,m,id,courses)};return}
        val old=resizes.put(id,pending)
        old?.finish()
        if(old!=null)return
        runWidgetJob {
            val current=resizes.remove(id)
            try{render(c,m,id,courses)}finally{current?.finish()}
        }
    }
    fun refresh(context: Context) {
        val c=context.applicationContext
        if(!refreshQueued.compareAndSet(false,true))return
        runWidgetJob {
            refreshQueued.set(false)
            val m=AppWidgetManager.getInstance(c)
            com.linguadesk.preview.clock.ClockWidgetProvider.refreshAll(c)
            m.getAppWidgetIds(ComponentName(c,ProgressWidget::class.java)).forEach { render(c,m,it,false) }
            m.getAppWidgetIds(ComponentName(c,CourseWidget::class.java)).forEach { render(c,m,it,true) }
        }
    }
    fun refreshWallpaper(c:Context,key:String) {
        val snap=latest(c) ?: return
        if(key=="${snap.theme}/${snap.mode}"){
            synchronized(clockArt){clockArt.evictAll()}
            refresh(c)
        }
    }
    // Bound the number of backgrounds across all widget sizes and minute updates.
    private val clockArt=android.util.LruCache<String,Bitmap>(5)
    private val clockFrames=listOf(WidgetFrame(120f,300f),WidgetFrame(160f,244f),
        WidgetFrame(200f,200f),WidgetFrame(280f,154f),WidgetFrame(320f,100f))
    fun clockGlass(c:Context,theme:String,mode:String,bucket:Int):Bitmap = synchronized(clockArt){
        val key="$theme/$mode/$bucket"
        clockArt.get(key) ?: run {
            val colors=palette(StudySnapshot("",emptyList(),theme,mode))
            val tint=Color.parseColor(if(mode=="dark")colors.bottom else colors.top)
            WidgetGlass.render(c,clockFrames[bucket],theme,mode,tint).also{clockArt.put(key,it)}
        }
    }
    fun loadClockWallpaper(activity:Activity,view:android.widget.ImageView,theme:String,mode:String) {
        val key="$theme/$mode"
        if(view.tag==key)return
        view.tag=key
        val context=activity.applicationContext
        runWidgetJob {
            val bitmap=runCatching { WidgetGlass.decode(context,theme,mode) }.getOrNull()
            activity.runOnUiThread {
                if(!activity.isDestroyed && view.tag==key)view.setImageBitmap(bitmap)
            }
        }
    }
    private fun launcher(context: Context, widget: Int, lesson: String? = null): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse("linguadesk-preview://widget/$widget/" + (lesson ?: "home"))
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("widgetLesson", lesson ?: "")
        }
        return PendingIntent.getActivity(context, widget, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    private data class Palette(val top:String,val bottom:String,val accent:String,val motif:String)
    private fun palette(s:StudySnapshot?)=when(s?.theme){
        "fluent" -> Palette("#345B82","#171E48","#B6EAFE","🌌")
        "aero" -> Palette("#1C7994","#102B55","#8BE8FF","🌊")
        "ancient-forest" -> Palette("#396E47","#112F24","#C8FFA1","🦌")
        "volcanic-lava" -> Palette("#864032","#291721","#FFCA9A","🔥")
        "golden-autumn" -> Palette("#8A693D","#40292D","#FFE29C","🍂")
        "lunar-surface" -> Palette("#5A687B","#1D253D","#E0E8FF","🌙")
        "christmas-eve" -> Palette("#325A57","#181F36","#FFE6AB","🎁")
        "holy-light-temple" -> Palette("#92753F","#182746","#FFE4A0","🏛️")
        "starry-universe" -> Palette("#55458B","#1A1B43","#DCD1FF","🪐")
        else -> Palette("#24887B","#113955","#A6FFF0","💧")
    }
    private fun accent(s:StudySnapshot?) = Color.parseColor(palette(s).accent)
    private fun ring(s:StudySnapshot?,appearance:StudySnapshot?):Bitmap {
        val result=Bitmap.createBitmap(160,160,Bitmap.Config.ARGB_8888)
        val c=Canvas(result);val p=Paint(Paint.ANTI_ALIAS_FLAG)
        val bounds=RectF(13f,13f,147f,147f)
        p.style=Paint.Style.STROKE;p.strokeWidth=12f;p.strokeCap=Paint.Cap.ROUND;p.color=0x45FFFFFF
        c.drawArc(bounds,-90f,360f,false,p)
        val progress=if(s==null||s.total==0)0f else s.completed.toFloat()/s.total
        p.color=accent(appearance);if(progress>0)c.drawArc(bounds,-90f,360f*progress,false,p)
        return result
    }
    private fun percent(s:StudySnapshot?)=if(s==null||s.total==0) "—" else "${s.completed*100/s.total}%"
    private fun count(s:StudySnapshot?)=if(s==null||s.total==0) "— / —" else "${s.completed} / ${s.total}"
    private fun style(c:Context,v:RemoteViews,appearance:StudySnapshot?,size:WidgetFrame) {
        val theme=appearance?.theme ?: "frutiger"
        val mode=appearance?.mode ?: "light"
        val tint=Color.parseColor(if(mode=="dark")palette(appearance).bottom else palette(appearance).top)
        v.setImageViewBitmap(R.id.widget_bg_image,WidgetGlass.render(c,size,theme,mode,tint))
        v.setTextViewText(R.id.widget_motif,palette(appearance).motif)
        v.setTextColor(R.id.widget_title,Color.WHITE)
        val pad=(size.paddingDp*c.resources.displayMetrics.density+.5f).toInt()
        v.setViewPadding(R.id.widget_content,pad,pad,pad,pad)
    }
    private fun compact(c:Context,id:Int,s:StudySnapshot?,appearance:StudySnapshot?,size:WidgetFrame,courses:Boolean):RemoteViews {
        val v=RemoteViews(c.packageName,R.layout.widget_compact)
        style(c,v,appearance,size)
        val veryNarrow=size.safeWidth<86f
        val littleHeight=size.safeHeight<82f
        v.setTextViewText(R.id.widget_title,if(veryNarrow) "今日" else if(courses) "今日课程" else "今日学习")
        v.setViewVisibility(R.id.widget_motif,if(veryNarrow) View.GONE else View.VISIBLE)
        v.setTextViewText(R.id.widget_count,when{
            courses -> count(s)
            veryNarrow -> percent(s)
            littleHeight -> "${count(s)} · ${percent(s)}"
            else -> percent(s)
        })
        v.setTextViewTextSize(R.id.widget_count,TypedValue.COMPLEX_UNIT_SP,when{
            size.safeHeight<63f -> 17f
            veryNarrow -> 21f
            littleHeight -> 18f
            else -> 25f
        })
        val row=s?.rows?.firstOrNull{!it.done}
        v.setTextViewText(R.id.widget_hint,if(courses) row?.let{"○ ${it.language} · ${it.title}"} ?: "点击查看课程" else "${count(s)} · 已完成")
        v.setViewVisibility(R.id.widget_hint,if(littleHeight) View.GONE else View.VISIBLE)
        v.setOnClickPendingIntent(R.id.widget_root,launcher(c,id,row?.id))
        return v
    }
    private fun progress(c:Context,id:Int,s:StudySnapshot?,appearance:StudySnapshot?,size:WidgetFrame):RemoteViews {
        if(size.progressCompact)return compact(c,id,s,appearance,size,false)
        val v=RemoteViews(c.packageName,R.layout.widget_progress)
        style(c,v,appearance,size)
        v.setTextViewText(R.id.widget_count,count(s))
        v.setTextColor(R.id.widget_count,accent(appearance))
        // Ring uses the current day's progress, but preserves theme even after rollover.
        v.setImageViewBitmap(R.id.widget_ring,ring(s,appearance))
        v.setTextViewText(R.id.widget_percent,percent(s))
        v.setTextViewText(R.id.widget_hint,if(s==null||s.total==0)c.getString(R.string.widget_empty) else if(s.completed==s.total) "今日课程已完成" else "点击继续学习")
        if(size.safeHeight<125f)v.setTextViewTextSize(R.id.widget_count,TypedValue.COMPLEX_UNIT_SP,24f)
        v.setOnClickPendingIntent(R.id.widget_root,launcher(c,id,s?.rows?.firstOrNull{!it.done}?.id))
        return v
    }
    private fun courses(c:Context,id:Int,s:StudySnapshot?,appearance:StudySnapshot?,size:WidgetFrame):RemoteViews {
        if(size.courseCompact)return compact(c,id,s,appearance,size,true)
        val v=RemoteViews(c.packageName,R.layout.widget_courses)
        style(c,v,appearance,size)
        val views=intArrayOf(R.id.course_0,R.id.course_1,R.id.course_2,R.id.course_3,R.id.course_4,R.id.course_5,R.id.course_6,R.id.course_7)
        val count=minOf(size.courseRows,s?.total ?: 0)
        v.setTextViewText(R.id.widget_hint,if(s==null||s.total==0)c.getString(R.string.widget_empty) else "${s.completed} / ${s.total} 已完成 · ${s.total-s.completed} 待学")
        views.forEachIndexed { i,view ->
            val row=if(i<count)s?.rows?.getOrNull(i) else null
            v.setViewVisibility(view,if(row==null)View.GONE else View.VISIBLE)
            if(row!=null){
                v.setTextViewText(view,(if(row.done)"✓ " else "○ ")+row.language+" · "+row.title)
                v.setTextColor(view,if(row.done)accent(appearance)else Color.WHITE)
                v.setInt(view,"setMaxLines",if(size.courseTwoLines)2 else 1)
                v.setOnClickPendingIntent(view,launcher(c,id,row.id))
            }
        }
        val more=(s?.total?:0)-count
        v.setTextViewText(R.id.widget_open,if(more>0) "还有 ${more} 节 · 查看全部" else c.getString(R.string.widget_open))
        v.setTextColor(R.id.widget_open,accent(appearance))
        v.setOnClickPendingIntent(R.id.widget_open,launcher(c,id,if(more>0)null else s?.rows?.firstOrNull{!it.done}?.id))
        v.setOnClickPendingIntent(R.id.widget_title,launcher(c,id))
        v.setOnClickPendingIntent(R.id.widget_root,launcher(c,id))
        return v
    }
    private fun frame(options:Bundle,w:String,h:String,defaultHeight:Float)=WidgetFrame(
        options.getInt(w,180).takeIf{it>0}?.toFloat()?:180f,
        options.getInt(h,defaultHeight.toInt()).takeIf{it>0}?.toFloat()?:defaultHeight)
    @Suppress("DEPRECATION")
    internal fun render(c:Context,m:AppWidgetManager,id:Int,isCourses:Boolean) {
        try {
            val appearance=latest(c)
            val s=appearance?.takeIf{it.date==LocalDate.now().toString()}
            val o=m.getAppWidgetOptions(id)
            fun view(f:WidgetFrame)=if(isCourses)courses(c,id,s,appearance,f) else progress(c,id,s,appearance,f)
            val v=if(Build.VERSION.SDK_INT>=31) {
                val sizes=o.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
                    .orEmpty().filter{it.width.isFinite()&&it.height.isFinite()&&it.width>0&&it.height>0}.distinct().take(4)
                if(sizes.isNotEmpty())RemoteViews(sizes.associateWith{view(WidgetFrame(it.width,it.height))})
                else legacy(o,isCourses,::view)
            } else legacy(o,isCourses,::view)
            m.updateAppWidget(id,v)
        } catch(e:Exception){android.util.Log.w("LinguaDeskWidget","Widget render failed",e)}
    }
    private fun legacy(o:Bundle,isCourses:Boolean,view:(WidgetFrame)->RemoteViews):RemoteViews {
        val h=if(isCourses)172f else 100f
        val portrait=frame(o,AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,h)
        val landscape=frame(o,AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH,AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,h)
        return if(portrait==landscape)view(portrait)else RemoteViews(view(landscape),view(portrait))
    }
}
class ProgressWidget : AppWidgetProvider() {
    override fun onUpdate(context:Context,manager:AppWidgetManager,ids:IntArray) {
        val pending=goAsync();val c=context.applicationContext
        WidgetStore.runWidgetJob {try{ids.forEach{WidgetStore.render(c,manager,it,false)}}finally{pending?.finish()}}
    }
    override fun onAppWidgetOptionsChanged(context:Context,manager:AppWidgetManager,id:Int,newOptions:Bundle) =
        WidgetStore.resize(context.applicationContext,manager,id,false,goAsync())
}
class CourseWidget : AppWidgetProvider() {
    override fun onUpdate(context:Context,manager:AppWidgetManager,ids:IntArray) {
        val pending=goAsync();val c=context.applicationContext
        WidgetStore.runWidgetJob {try{ids.forEach{WidgetStore.render(c,manager,it,true)}}finally{pending?.finish()}}
    }
    override fun onAppWidgetOptionsChanged(context:Context,manager:AppWidgetManager,id:Int,newOptions:Bundle) =
        WidgetStore.resize(context.applicationContext,manager,id,true,goAsync())
}
