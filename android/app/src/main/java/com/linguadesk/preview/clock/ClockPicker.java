package com.linguadesk.preview.clock;

import android.app.Activity;
import android.app.AlertDialog;

final class ClockPicker {
    private final Activity activity;
    private final ClockSettings cfg;
    private final Runnable changed;
    ClockPicker(Activity a, ClockSettings c, Runnable onChange) {
        activity=a; cfg=c; changed=onChange;
    }
    void showLanguages(){
        ClockLanguage[] list=ClockLanguage.values();
        String[] items=new String[list.length];
        for(int i=0;i<list.length;i++)items[i]=list[i].title+"  ·  "+list[i].nativeName;
        new AlertDialog.Builder(activity).setTitle("报时和测验语言")
                .setSingleChoiceItems(items,cfg.lang.ordinal(),(d,i)->{
                    cfg.language(list[i]);d.dismiss();changed.run();
                }).setNegativeButton("取消",null).show();
    }
}
