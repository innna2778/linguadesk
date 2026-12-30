package com.linguadesk.preview.clock;

import com.linguadesk.preview.R;

import android.app.Activity;
import android.content.res.Configuration;
import android.content.res.ColorStateList;
import android.graphics.drawable.GradientDrawable;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;

/** Match the main clock and controls to the same wallpaper used by its widget. */
final class AppPalette {
    static int[] forClock(Activity a,ClockSettings cfg){
        boolean night=(a.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                ==Configuration.UI_MODE_NIGHT_YES;
        return Skins.COLORS[cfg.theme*2+(cfg.mode==2?(night?1:0):cfg.mode)];
    }
    static int alpha(int rgb,int a){return (rgb & 0xffffff)|(a<<24);}
    static void apply(Activity activity,ClockSettings cfg){
        int[] rgb=forClock(activity,cfg);
        int dark=rgb[0],tone=rgb[1],accent=rgb[2],pale=rgb[3];
        FrameLayout holder=activity.findViewById(R.id.main_face);
        int layout=Skins.resource(cfg,5);
        if(!Integer.valueOf(layout).equals(holder.getTag())){
            holder.removeAllViews();
            activity.getLayoutInflater().inflate(layout,holder,true);
            holder.setTag(layout);
        }
        float dp=activity.getResources().getDisplayMetrics().density;
        activity.findViewById(R.id.aero_root).setBackground(new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,new int[]{alpha(dark,186),alpha(dark,64),alpha(dark,222)}));
        activity.getWindow().setNavigationBarColor(dark);
        activity.getWindow().setStatusBarColor(dark);
        for(int panel:new int[]{R.id.voice_panel,R.id.lesson_panel}){
            GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                    new int[]{alpha(tone,165),alpha(dark,210)});
            bg.setStroke(Math.round(dp),alpha(pale,94));bg.setCornerRadius(19*dp);
            activity.findViewById(panel).setBackground(bg);
        }
        for(int text:new int[]{R.id.app_time,R.id.tts_status,R.id.tv_alarm_status,R.id.scope_note,
                R.id.tv_quiz_title,R.id.tv_quiz_result,R.id.practice_note}){
            ((TextView)activity.findViewById(text)).setTextColor(pale);
        }
        ((TextView)activity.findViewById(R.id.tv_quiz_phrase)).setTextColor(0xffffffff);
        GradientDrawable field=new GradientDrawable();
        field.setColor(alpha(dark,182));field.setCornerRadius(dp*12);field.setStroke(Math.round(dp),accent);
        TextView answer=activity.findViewById(R.id.et_answer);
        answer.setBackground(field);answer.setTextColor(0xffffffff);answer.setHintTextColor(alpha(pale,210));
        ColorStateList textColors=new ColorStateList(new int[][]{{-android.R.attr.state_enabled},{}},
                new int[]{alpha(pale,136),0xffffffff});
        for(int id:new int[]{R.id.scope,R.id.scene,R.id.language,R.id.btn_format,R.id.btn_speak,R.id.btn_reading,
                R.id.btn_listening,R.id.btn_exact_alarm,R.id.btn_tts_settings,R.id.btn_play_quiz,
                R.id.btn_reveal_quiz,R.id.btn_next,R.id.btn_check}){
            Button key=activity.findViewById(id);
            key.setBackgroundResource(Skins.resource(cfg,6));
            key.setTextColor(textColors);key.setShadowLayer(3*dp,0,dp,dark);
        }
    }
}
