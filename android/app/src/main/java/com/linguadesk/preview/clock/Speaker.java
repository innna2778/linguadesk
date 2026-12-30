package com.linguadesk.preview.clock;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.widget.TextView;

/** All state transitions occur on the main looper. Ignore callbacks from replaced engines. */
final class Speaker {
    final Activity host;
    final TextView status;
    final View settings;
    final Handler ui=new Handler(Looper.getMainLooper());
    TextToSpeech engine;
    ClockLanguage language;
    boolean ready, starting;
    String pending, active;
    int version,serial;
    Speaker(Activity host,TextView status,View settings) {
        this.host=host; this.status=status; this.settings=settings;
    }
    void close(){
        version++;ui.removeCallbacksAndMessages(null);
        active=null;pending=null;ready=starting=false;
        if(engine!=null){engine.stop();engine.shutdown();engine=null;}
    }
    private void message(String s,boolean bad){
        status.setText(s);
        settings.setVisibility(bad?View.VISIBLE:View.GONE);
    }
    private void fail(String text){
        starting=ready=false;pending=active=null;message(text,true);
    }
    void prepare(ClockLanguage next){
        close();language=next;starting=true;
        int token=version;
        message("准备"+next.title+"语音…",false);
        try {
            engine=new TextToSpeech(host.getApplicationContext(),result->ui.post(()->{
                if(token!=version||!starting)return;
                if(result!=TextToSpeech.SUCCESS || engine==null){
                    fail("语音引擎未启动。可继续阅读或点朗读重试。");return;
                }
                if(engine.isLanguageAvailable(next.locale())<0||engine.setLanguage(next.locale())<0){
                    fail("请在系统引擎里安装"+next.title+"语音（"+next.tag+"）。文字与阅读测验仍可用。");return;
                }
                engine.setSpeechRate(.86f);
                engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                    @Override public void onStart(String id){}
                    @Override public void onDone(String id){}
                    @Override public void onError(String id){onError(id,TextToSpeech.ERROR);}
                    @Override public void onError(String id,int code){
                        ui.post(()->{
                            if(token==version && id!=null && id.equals(active))
                                fail(next.title+"播放失败（"+code+"），请检查语音包或重试。");
                        });
                    }
                });
                ready=true;starting=false;
                message(next.title+"语音已就绪，点钟面即可朗读。",false);
                String sentence=pending;pending=null;
                if(sentence!=null)speak(sentence);
            }));
            ui.postDelayed(()->{
                if(token==version && starting)fail("语音初始化超时。点朗读重试或检查系统语音设置。");
            },10000L);
        }catch(RuntimeException ex){fail("无法连接系统语音服务。请检查引擎设置。");}
    }
    void stop(){
        active=null;pending=null;
        if(engine!=null && ready)engine.stop();
    }
    void speak(String text){
        if(!ready){
            if(!starting)prepare(language);
            if(starting)pending=text;
            return;
        }
        active="clock-"+version+"-"+(++serial);
        if(engine.speak(text,TextToSpeech.QUEUE_FLUSH,null,active)==TextToSpeech.ERROR)
            fail("播放请求失败。点朗读重试或检查引擎设置。");
    }
}
