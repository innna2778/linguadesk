package com.linguadesk.preview.clock;

import android.content.Context;
import android.content.SharedPreferences;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;

/** Independent overrides. Unset fields always inherit the current global values. */
final class ClockSettings {
    static final String LANG="language", FORMAT="is_24h";
    final int id;
    final ClockLanguage lang;
    final int theme, mode;
    final boolean full;
    private final SharedPreferences prefs;
    private String k(String name){return id>0 ? "widget."+id+"."+name : name;}
    static int[] ids(Context ctx) {
        return AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx,ClockWidgetProvider.class));
    }
    static int verified(Context ctx, int id) {
        if(id>0) for(int current:ids(ctx)) if(id==current)return id;
        return 0;
    }
    ClockSettings(Context c,int widget) {
        prefs=c.getSharedPreferences("clock_prefs",Context.MODE_PRIVATE);
        id=widget;
        lang=ClockLanguage.find(prefs.getString(k(LANG),prefs.getString(LANG,"ro-RO")));
        com.linguadesk.preview.StudySnapshot appearance =
                com.linguadesk.preview.WidgetStore.INSTANCE.latest(c);
        theme = ClockThemes.index(appearance == null ? "" : appearance.getTheme());
        mode = appearance != null && "dark".equals(appearance.getMode()) ? 1 : 0;
        full=prefs.getBoolean(k(FORMAT),prefs.getBoolean(FORMAT,true));
    }
    void language(ClockLanguage value){prefs.edit().putString(k(LANG),value.tag).apply();}
    void toggle(){prefs.edit().putBoolean(k(FORMAT),!full).apply();}
    boolean custom(){return id>0&&(prefs.contains(k(LANG))||prefs.contains(k(FORMAT)));}
    DeskQuiz quiz(){return DeskQuiz.read(prefs.getString(k("quiz"),null),System.currentTimeMillis());}
    void setQuiz(DeskQuiz q){
        if(q==null)prefs.edit().remove(k("quiz")).apply();
        else prefs.edit().putString(k("quiz"),q.save()).apply();
    }
    void reset(){if(id>0)prefs.edit().remove(k("quiz")).remove(k(LANG)).remove(k(FORMAT)).apply();}
}
