package com.linguadesk.preview.clock;

import com.linguadesk.preview.R;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalTime;
import java.util.Calendar;

/** Native Samsung/Android launcher widget. Uses platform clocks for live hands/digits. */
public final class ClockWidgetProvider extends AppWidgetProvider {
    private static final String PACKAGE = "com.linguadesk.preview.clock";
    public static final String ACTION_REFRESH = PACKAGE + ".REFRESH";
    public static final String ACTION_TOGGLE = PACKAGE + ".TOGGLE_FORMAT";
    private static final int IMMUTABLE_FLAGS = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

    private static PendingIntent broadcast(Context ctx, String action, int requestCode) {
        Intent intent = new Intent(ctx, ClockWidgetProvider.class).setAction(action);
        return PendingIntent.getBroadcast(ctx, requestCode, intent, IMMUTABLE_FLAGS);
    }

    private static RemoteViews question(Context c,ClockSettings cfg,DeskQuiz q,android.graphics.Bitmap art){
        RemoteViews rv=new RemoteViews(c.getPackageName(),Skins.resource(cfg,4));
        rv.setImageViewBitmap(R.id.widget_scenery,art);
        String status=q.choice<0?"选出正确时间":(q.choice==q.winner?"正确！ ":"答案 ")+q.option(q.winner,cfg.full);
        rv.setTextViewText(R.id.q_status,status);
        rv.setTextViewText(R.id.q_phrase,cfg.lang.format(q.time(),cfg.full));
        int[] buttons={R.id.q_a,R.id.q_b,R.id.q_c};
        String[] actions={WidgetAction.A,WidgetAction.B,WidgetAction.C};
        for(int i=0;i<3;i++){
            String prefix=q.choice<0?"":i==q.winner?"✓ ":i==q.choice?"× ":"";
            rv.setTextViewText(buttons[i],prefix+q.option(i,cfg.full));
            rv.setOnClickPendingIntent(buttons[i],WidgetAction.tap(c,cfg.id,actions[i]));
        }
        rv.setOnClickPendingIntent(R.id.q_listen,WidgetAction.tap(c,cfg.id,WidgetAction.LISTEN));
        rv.setOnClickPendingIntent(R.id.q_phrase,WidgetAction.tap(c,cfg.id,WidgetAction.LISTEN));
        rv.setOnClickPendingIntent(R.id.q_next,WidgetAction.tap(c,cfg.id,WidgetAction.QUIZ));
        rv.setOnClickPendingIntent(R.id.q_exit,WidgetAction.tap(c,cfg.id,WidgetAction.EXIT));
        return rv;
    }

    private static RemoteViews frame(Context ctx, int width, int height, ClockSettings cfg, String phrase) {
        boolean use24=cfg.full;
        int layout=Skins.resource(cfg,WidgetFit.layout(width,height).ordinal());
        android.graphics.Bitmap art = com.linguadesk.preview.WidgetStore.INSTANCE.clockGlass(
                ctx, ClockThemes.KEYS[cfg.theme], cfg.mode==1?"dark":"light",
                WidgetFit.scene(width,height).ordinal());
        DeskQuiz q=cfg.quiz();
        if(q!=null)return question(ctx,cfg,q,art);
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), layout);
        rv.setImageViewBitmap(R.id.widget_scenery, art);
        rv.setTextViewText(R.id.widget_romanian, phrase);
        rv.setViewVisibility(R.id.widget_time_24, use24 ? View.VISIBLE : View.GONE);
        rv.setViewVisibility(R.id.widget_time_12, use24 ? View.GONE : View.VISIBLE);
        String toggle = width >= 248 ? (use24 ? "24H ⇄ 12H" : "12H ⇄ 24H")
                                     : (use24 ? "24H" : "12H");
        rv.setTextViewText(R.id.widget_toggle, toggle);
        rv.setContentDescription(R.id.widget_toggle, use24 ? "切换为12小时制" : "切换为24小时制");
        PendingIntent speak=WidgetAction.tap(ctx,cfg.id,WidgetAction.SAY);
        rv.setOnClickPendingIntent(R.id.widget_root,speak);
        rv.setOnClickPendingIntent(R.id.widget_analog, speak);
        rv.setOnClickPendingIntent(R.id.widget_time_24, speak);
        rv.setOnClickPendingIntent(R.id.widget_time_12, speak);
        rv.setOnClickPendingIntent(R.id.widget_romanian, speak);
        rv.setOnClickPendingIntent(R.id.widget_toggle,WidgetAction.tap(ctx,cfg.id,WidgetAction.TOGGLE));
        rv.setOnClickPendingIntent(R.id.widget_refresh,WidgetAction.tap(ctx,cfg.id,WidgetAction.SYNC));
        rv.setOnClickPendingIntent(R.id.widget_quiz,WidgetAction.tap(ctx,cfg.id,WidgetAction.QUIZ));
        return rv;
    }

    private static RemoteViews views(Context ctx, Bundle options, ClockSettings cfg, String phrase) {
        if (Build.VERSION.SDK_INT >= 31) {
            java.util.ArrayList<android.util.SizeF> sizes =
                    options.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if (sizes != null && !sizes.isEmpty() && sizes.size() <= 16) {
                java.util.Map<android.util.SizeF, RemoteViews> frames = new java.util.LinkedHashMap<>();
                for (android.util.SizeF s : sizes) {
                    if (s == null || s.getWidth() < 1 || s.getHeight() < 1) continue;
                    if (frames.size()==4) break;
                    frames.put(s, frame(ctx, (int)s.getWidth(), (int)s.getHeight(), cfg, phrase));
                }
                if (frames.size() > 1) return new RemoteViews(frames);
                if (frames.size() == 1) return frames.values().iterator().next();
            }
        }
        int w = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
        int h = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        int lw = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH);
        int lh = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
        if (w < 1) w = lw > 0 ? lw : 320;
        if (h < 1) h = lh > 0 ? lh : 300;
        RemoteViews portrait = frame(ctx, w, h, cfg, phrase);
        if (lw < 1 || lh < 1 || (w == lw && h == lh)) return portrait;
        return new RemoteViews(frame(ctx, lw, lh, cfg, phrase), portrait);
    }

    private static void render(Context ctx, AppWidgetManager mgr, int[] ids) {
        LocalTime now = LocalTime.now();
        for (int id : ids) {
            ClockSettings cfg=new ClockSettings(ctx,id);
            try {
                mgr.updateAppWidget(id, views(ctx, mgr.getAppWidgetOptions(id), cfg, cfg.lang.format(now,cfg.full)));
            } catch(RuntimeException e) {
                android.util.Log.w("LinguaClock","Widget update failed",e);
            }
        }
    }

    private static final java.util.concurrent.ExecutorService worker =
            java.util.concurrent.Executors.newSingleThreadExecutor();

    static void refreshOne(Context ctx,int id, PendingResult pending) {
        enqueue(ctx,id,pending);
    }
    public static void refreshAll(Context ctx) { enqueue(ctx,0,null); }

    private static void enqueue(Context ctx,int id, PendingResult pending) {
        Context c=ctx.getApplicationContext();
        worker.execute(()->{
            try {
                AppWidgetManager mgr=AppWidgetManager.getInstance(c);
                int[] ids=ClockSettings.ids(c);
                if(ids.length==0){cancelTick(c);return;}
                if(id==0)render(c,mgr,ids);
                else if(ClockSettings.verified(c,id)>0)render(c,mgr,new int[]{id});
                scheduleTick(c);
            } finally { if(pending!=null)pending.finish(); }
        });
    }

    private static PendingIntent tickIntent(Context ctx) {
        return broadcast(ctx, ACTION_REFRESH, 103);
    }

    /**
     * Exact-per-minute requests are optional and require the user's special permission
     * on Android 12+. Without it, a battery-friendly inexact alarm is used.
     * The OS can postpone either while the device is idle; the native clock stays live.
     */
    private static void scheduleTick(Context ctx) {
        AlarmManager alarm = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (alarm == null) return;
        Calendar now = Calendar.getInstance();
        long nextMinute = (now.getTimeInMillis() / 60000L + 1L) * 60000L + 400L;
        PendingIntent pi = tickIntent(ctx);
        alarm.cancel(pi);
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarm.canScheduleExactAlarms()) {
                alarm.setExact(AlarmManager.RTC, nextMinute, pi);
            } else {
                alarm.set(AlarmManager.RTC, nextMinute, pi);
            }
        } catch (SecurityException ex) {
            alarm.set(AlarmManager.RTC, nextMinute, pi);
        }
    }

    private static void cancelTick(Context ctx) {
        AlarmManager alarm = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (alarm != null) alarm.cancel(tickIntent(ctx));
    }

    @Override public void onUpdate(Context ctx,AppWidgetManager manager,int[] ids) {
        enqueue(ctx,0,goAsync());
    }
    @Override public void onAppWidgetOptionsChanged(Context ctx,AppWidgetManager manager,int id,Bundle options) {
        enqueue(ctx,id,goAsync());
    }
    @Override public void onDisabled(Context ctx) { cancelTick(ctx); }
    @Override public void onDeleted(Context ctx,int[] ids) {
        for(int id:ids)new ClockSettings(ctx,id).reset();
    }
    @Override public void onReceive(Context ctx,Intent intent) {
        String action=intent.getAction();
        if(ACTION_REFRESH.equals(action) || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                || AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action)){
            enqueue(ctx,0,goAsync());
        } else super.onReceive(ctx,intent);
    }
}
