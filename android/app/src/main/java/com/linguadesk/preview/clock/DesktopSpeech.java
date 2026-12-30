package com.linguadesk.preview.clock;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.media.AudioAttributes;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.widget.Toast;

/** One short user-initiated utterance. All ownership changes happen on the main looper. */
final class DesktopSpeech {
    private static DesktopSpeech current;
    private static final String ID="desktop-clock";
    private final Context app;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final BroadcastReceiver.PendingResult ticket;
    private TextToSpeech tts;
    private boolean closed;
    private DesktopSpeech(Context c,BroadcastReceiver.PendingResult ticket){
        this.app=c.getApplicationContext();this.ticket=ticket;
    }
    static void play(Context c,BroadcastReceiver.PendingResult ticket,ClockLanguage lang,String text){
        if(current!=null)current.finish(null);
        DesktopSpeech next=new DesktopSpeech(c,ticket);
        current=next;
        next.start(lang,text);
    }
    private void start(ClockLanguage lang,String text){
        main.postDelayed(()->finish("朗读超时，请检查系统语音包"),8500L);
        try{
            tts=new TextToSpeech(app,status->main.post(()->ready(status,lang,text)));
        }catch(RuntimeException e){finish("无法连接系统语音引擎");}
    }
    private void ready(int status,ClockLanguage lang,String text){
        if(closed)return;
        if(status!=TextToSpeech.SUCCESS||tts==null){finish("系统语音引擎未启动");return;}
        try{
            if(tts.isLanguageAvailable(lang.locale())<0 || tts.setLanguage(lang.locale())<0){
                finish("请安装"+lang.title+"语音包（"+lang.tag+"）");return;
            }
            tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            tts.setSpeechRate(.86f);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                @Override public void onStart(String id){}
                @Override public void onDone(String id){main.post(()->finish(null));}
                @Override public void onError(String id){main.post(()->finish(lang.title+"朗读失败，请检查语音包"));}
                @Override public void onStop(String id,boolean interrupted){main.post(()->finish(null));}
            });
            if(tts.speak(text,TextToSpeech.QUEUE_FLUSH,null,ID)!=TextToSpeech.SUCCESS)
                finish("朗读失败，请检查系统语音引擎");
        }catch(RuntimeException e){finish("系统语音服务暂时不可用");}
    }
    private void finish(String message){
        if(closed)return;
        closed=true;
        if(current==this)current=null;
        main.removeCallbacksAndMessages(null);
        try{
            if(tts!=null){
                try{tts.stop();}catch(RuntimeException ignored){}
                try{tts.shutdown();}catch(RuntimeException ignored){}
                tts=null;
            }
            if(message!=null)Toast.makeText(app,message,Toast.LENGTH_SHORT).show();
        }finally{ticket.finish();}
    }
}
