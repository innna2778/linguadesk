package com.linguadesk.preview.clock;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import java.time.LocalTime;
import java.util.Random;

/** This private receiver is the only destination for desktop tap actions. */
public final class WidgetAction extends BroadcastReceiver {
    static final String SAY="say",TOGGLE="format",SYNC="sync",QUIZ="question",
            EXIT="exit",LISTEN="listen",A="option0",B="option1",C="option2";
    static PendingIntent tap(Context context,int id,String action){
        Intent i=new Intent(context,WidgetAction.class).setAction(action)
                .setData(Uri.parse("linguaclock://widget/"+id+"/"+action))
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
        return PendingIntent.getBroadcast(context,0,i,
                PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    @Override public void onReceive(Context ctx,Intent intent){
        if(intent==null||intent.getAction()==null)return;
        int id=ClockSettings.verified(ctx,intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,0));
        if(id==0)return;
        ClockSettings cfg=new ClockSettings(ctx,id);
        DeskQuiz q=cfg.quiz();
        String action=intent.getAction();
        String speak=null;
        switch(action){
            case SAY:speak=cfg.lang.format(LocalTime.now(),cfg.full);break;
            case TOGGLE:cfg.toggle();break;
            case SYNC:break;
            case QUIZ:cfg.setQuiz(DeskQuiz.create(new Random(),System.currentTimeMillis()));break;
            case EXIT:cfg.setQuiz(null);break;
            case LISTEN:if(q!=null)speak=cfg.lang.format(q.time(),cfg.full);break;
            case A:case B:case C:
                if(q!=null)cfg.setQuiz(q.answer(A.equals(action)?0:B.equals(action)?1:2));
                break;
            default:return;
        }
        ClockWidgetProvider.refreshOne(ctx,id,speak==null?goAsync():null);
        if(speak!=null)DesktopSpeech.play(ctx,goAsync(),cfg.lang,speak);
    }
}
