package com.linguadesk.preview

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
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
    private fun accent(snapshot: StudySnapshot?): Int = Color.parseColor(when(snapshot?.theme) {
        "volcanic-lava" -> "#FFAB81"; "golden-autumn" -> "#FFD58B"; "ancient-forest" -> "#A7E6AF"
        "lunar-surface" -> "#D0DDF7"; "starry-universe" -> "#D2C5FF"; "christmas-eve" -> "#FFDA92"
        "fluent" -> "#D5CCFF"; "aero" -> "#B1E0FF"; else -> "#81ECD2"
    })
    fun renderProgress(c: Context, m: AppWidgetManager, id: Int) {
        val s = today(c)
        val v = RemoteViews(c.packageName, R.layout.widget_progress)
        v.setTextViewText(R.id.widget_count, if(s==null||s.total==0) "— / —" else "${s.completed} / ${s.total}")
        v.setTextColor(R.id.widget_count, accent(s))
        v.setProgressBar(R.id.widget_progress, s?.total?.coerceAtLeast(1) ?: 1, s?.completed ?: 0, false)
        v.setTextViewText(R.id.widget_hint, if(s==null||s.total==0) c.getString(R.string.widget_empty) else if(s.completed==s.total) "今日建议课程已完成" else "点击继续今日学习")
        v.setOnClickPendingIntent(R.id.widget_root, launcher(c,id,s?.rows?.firstOrNull{!it.done}?.id))
        m.updateAppWidget(id, v)
    }
    fun renderCourses(c: Context, m: AppWidgetManager, id: Int) {
        val s = today(c)
        val v = RemoteViews(c.packageName, R.layout.widget_courses)
        val views = intArrayOf(R.id.course_0,R.id.course_1,R.id.course_2,R.id.course_3)
        v.setTextViewText(R.id.widget_hint, if(s==null||s.total==0) c.getString(R.string.widget_empty) else "${s.completed} / ${s.total} · 今日建议")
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
