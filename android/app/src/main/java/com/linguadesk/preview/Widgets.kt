package com.linguadesk.preview

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.*
import android.net.Uri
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
    private val themes = setOf("frutiger","fluent","aero","ancient-forest","volcanic-lava","golden-autumn","lunar-surface","christmas-eve","starry-universe")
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
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString("snapshot", json).apply()
        refresh(context)
    }
    fun today(context: Context): StudySnapshot? = try {
        val source = context.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString("snapshot", null)
        source?.let { parse(it) }?.takeIf { it.date == LocalDate.now().toString() }
    } catch(_: Exception) { null }
    fun refresh(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        manager.getAppWidgetIds(ComponentName(context, ProgressWidget::class.java)).forEach { renderProgress(context, manager, it) }
        manager.getAppWidgetIds(ComponentName(context, CourseWidget::class.java)).forEach { renderCourses(context, manager, it) }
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
        "starry-universe" -> Palette("#55458B","#1A1B43","#DCD1FF","🪐")
        else -> Palette("#24887B","#113955","#A6FFF0","💧")
    }
    private fun accent(s:StudySnapshot?) = Color.parseColor(palette(s).accent)
    private fun background(c:Context,s:StudySnapshot?,courses:Boolean):Bitmap {
        // Local assets only; never fetch remote wallpaper URLs from the launcher.
        val w=480; val h=if(courses) 392 else 216
        val result=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
        val canvas=Canvas(result); val p=Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        val rect=RectF(0f,0f,w.toFloat(),h.toFloat());val clip=Path()
        clip.addRoundRect(rect,31f,31f,Path.Direction.CW);canvas.clipPath(clip)
        val colors=palette(s); val top=Color.parseColor(colors.top); val bottom=Color.parseColor(colors.bottom)
        p.shader=LinearGradient(0f,0f,w.toFloat(),h.toFloat(),top,bottom,Shader.TileMode.CLAMP);canvas.drawRect(rect,p);p.shader=null
        val asset=when{
            s?.theme=="fluent"&&s.mode=="light" -> "www/release-166/assets/wallpapers/fluent-aurora-day.webp"
            s?.theme=="frutiger"&&s.mode=="dark" -> "www/release-166/assets/wallpapers/frutiger-midnight-city.webp"
            else -> null
        }
        if(asset!=null)try{
            val photo=c.assets.open(asset).use{BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply{inSampleSize=2})}
            if(photo!=null){
                val scale=maxOf(w.toFloat()/photo.width,h.toFloat()/photo.height)
                val width=photo.width*scale;val height=photo.height*scale
                canvas.drawBitmap(photo,null,RectF((w-width)/2,(h-height)/2,(w+width)/2,(h+height)/2),p)
                photo.recycle()
                p.color=0xBF10243E.toInt();canvas.drawRect(rect,p)
            }
        }catch(_:Exception){}
        // Frutiger-style frosted sheen and reflected ambient light.
        p.shader=RadialGradient(w*.92f,h*.10f,w*.78f,intArrayOf(0x67FFFFFF,0x00FFFFFF),null,Shader.TileMode.CLAMP);canvas.drawRect(rect,p)
        p.shader=LinearGradient(0f,0f,0f,h*.65f,intArrayOf(0x3DFFFFFF,0x00FFFFFF),null,Shader.TileMode.CLAMP);canvas.drawRect(rect,p);p.shader=null
        p.style=Paint.Style.STROKE;p.strokeWidth=2f;p.color=0x80FFFFFF.toInt();canvas.drawRoundRect(RectF(1f,1f,w-1f,h-1f),30f,30f,p)
        return result
    }
    private fun ring(s:StudySnapshot?):Bitmap {
        val result=Bitmap.createBitmap(160,160,Bitmap.Config.ARGB_8888)
        val c=Canvas(result);val p=Paint(Paint.ANTI_ALIAS_FLAG)
        val bounds=RectF(13f,13f,147f,147f)
        p.style=Paint.Style.STROKE;p.strokeWidth=12f;p.strokeCap=Paint.Cap.ROUND;p.color=0x45FFFFFF
        c.drawArc(bounds,-90f,360f,false,p)
        val progress=if(s==null||s.total==0)0f else s.completed.toFloat()/s.total
        p.color=accent(s);if(progress>0)c.drawArc(bounds,-90f,360f*progress,false,p)
        return result
    }
    private fun style(c:Context,v:RemoteViews,s:StudySnapshot?,courses:Boolean) {
        v.setImageViewBitmap(R.id.widget_bg_image,background(c,s,courses))
        v.setTextViewText(R.id.widget_motif,palette(s).motif)
        v.setTextColor(R.id.widget_title,Color.WHITE)
    }
    fun renderProgress(c: Context, m: AppWidgetManager, id: Int) {
        val s = today(c)
        val v = RemoteViews(c.packageName, R.layout.widget_progress)
        v.setTextViewText(R.id.widget_count, if(s==null||s.total==0) "— / —" else "${s.completed} / ${s.total}")
        v.setTextColor(R.id.widget_count, accent(s))
        style(c,v,s,false)
        v.setImageViewBitmap(R.id.widget_ring,ring(s))
        v.setTextViewText(R.id.widget_percent,if(s==null||s.total==0) "—" else "${s.completed*100/s.total}%")
        v.setTextViewText(R.id.widget_hint, if(s==null||s.total==0) c.getString(R.string.widget_empty) else if(s.completed==s.total) "今日建议课程已完成" else "点击继续今日学习")
        v.setOnClickPendingIntent(R.id.widget_root, launcher(c,id,s?.rows?.firstOrNull{!it.done}?.id))
        m.updateAppWidget(id, v)
    }
    fun renderCourses(c: Context, m: AppWidgetManager, id: Int) {
        val s = today(c)
        val v = RemoteViews(c.packageName, R.layout.widget_courses)
        style(c,v,s,true)
        v.setTextColor(R.id.widget_open,accent(s))
        val views = intArrayOf(R.id.course_0,R.id.course_1,R.id.course_2,R.id.course_3)
        v.setTextViewText(R.id.widget_hint, if(s==null||s.total==0) c.getString(R.string.widget_empty) else "${s.completed} / ${s.total} 已完成 · ${s.total-s.completed} 待学习")
        views.forEachIndexed { i, view ->
            val row=s?.rows?.getOrNull(i)
            v.setViewVisibility(view, if(row==null) View.GONE else View.VISIBLE)
            if(row!=null) {
                v.setTextViewText(view, (if(row.done) "✓ " else "○ ") + row.language + " · " + row.title)
                v.setTextColor(view, if(row.done) accent(s) else Color.parseColor("#DDF7FF"))
                v.setOnClickPendingIntent(view, launcher(c,id,row.id))
            }
        }
        v.setOnClickPendingIntent(R.id.widget_open, launcher(c,id,s?.rows?.firstOrNull{!it.done}?.id))
        v.setOnClickPendingIntent(R.id.widget_title, launcher(c,id))
        m.updateAppWidget(id,v)
    }
}
class ProgressWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
        ids.forEach { WidgetStore.renderProgress(context,manager,it) }
}
class CourseWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
        ids.forEach { WidgetStore.renderCourses(context,manager,it) }
}
