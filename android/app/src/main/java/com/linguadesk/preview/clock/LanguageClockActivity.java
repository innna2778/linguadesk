package com.linguadesk.preview.clock;

import com.linguadesk.preview.R;

import android.app.Activity;
import android.app.AlarmManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.app.AlertDialog;
import android.widget.ImageView;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextClock;
import android.widget.TextView;
import java.time.LocalTime;

import java.util.Random;

/** The full-screen lesson, Multilingual TTS entry point and randomized read/listen quiz. */
public final class LanguageClockActivity extends Activity {

    private TextClock timeText;
    private TextView timePhrase, ttsStatus, alarmStatus, quizTitle, quizPhrase, quizResult;
    private Button formatButton, ttsSettingsButton, exactAlarmButton, playQuizButton, revealQuizButton;
    private EditText answerInput;
    private ClockSettings cfg;
    private Speaker voice;
    private boolean returningFromTts;
    private boolean revealed=false;
    private LocalTime quizTime;
    private boolean listeningMode = false;
    private final Random rng = new Random();
    private final Handler uiHandler = new Handler(Looper.getMainLooper());
    private final Runnable refreshUi = new Runnable() {
        @Override public void run() {
            updateLiveDisplay();
            uiHandler.postDelayed(this, 60080L-System.currentTimeMillis()%60000L);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.language_clock);
        if (Build.VERSION.SDK_INT >= 35) {
            View root = findViewById(R.id.aero_root);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(
                        android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
            root.requestApplyInsets();
        }
        timeText = findViewById(R.id.app_time);
        timePhrase = findViewById(R.id.app_romanian);
        ttsStatus = findViewById(R.id.tts_status);
        alarmStatus = findViewById(R.id.tv_alarm_status);
        formatButton = findViewById(R.id.btn_format);
        ttsSettingsButton = findViewById(R.id.btn_tts_settings);
        exactAlarmButton = findViewById(R.id.btn_exact_alarm);
        quizTitle = findViewById(R.id.tv_quiz_title);
        quizPhrase = findViewById(R.id.tv_quiz_phrase);
        quizResult = findViewById(R.id.tv_quiz_result);
        answerInput = findViewById(R.id.et_answer);
        playQuizButton = findViewById(R.id.btn_play_quiz);
        revealQuizButton = findViewById(R.id.btn_reveal_quiz);

        voice=new Speaker(this,ttsStatus,ttsSettingsButton);
        int requested=savedInstanceState==null?0:savedInstanceState.getInt("target");
        cfg=new ClockSettings(this,ClockSettings.verified(this,requested));
        findViewById(R.id.clock_back).setOnClickListener(v->finish());
        findViewById(R.id.scope).setOnClickListener(v->chooseScope());
        findViewById(R.id.language).setOnClickListener(v->new ClockPicker(this,cfg,this::changed).showLanguages());
        findViewById(R.id.scene).setOnClickListener(v->{setResult(RESULT_OK);finish();});
        formatButton.setOnClickListener(v->{cfg.toggle();changed();});
        View.OnClickListener announce=v->speakNow();
        findViewById(R.id.btn_speak).setOnClickListener(announce);
        findViewById(R.id.main_face).setOnClickListener(announce);
        timeText.setOnClickListener(announce);
        timePhrase.setOnClickListener(announce);
        ttsSettingsButton.setOnClickListener(v->{returningFromTts=true;openTtsSettings();});
        exactAlarmButton.setOnClickListener(v->requestExactAlarms());
        findViewById(R.id.btn_reading).setOnClickListener(v->newQuestion(false));
        findViewById(R.id.btn_listening).setOnClickListener(v->newQuestion(true));
        playQuizButton.setOnClickListener(v->{if(quizTime!=null)voice.speak(phrase(quizTime));});
        revealQuizButton.setOnClickListener(v->{revealed=true;drawQuestion();});
        findViewById(R.id.btn_check).setOnClickListener(v->checkAnswer());
        findViewById(R.id.btn_next).setOnClickListener(v->newQuestion(listeningMode));
        if(savedInstanceState!=null && savedInstanceState.containsKey("minute")){
            quizTime=LocalTime.ofSecondOfDay(savedInstanceState.getInt("minute")*60L);
            listeningMode=savedInstanceState.getBoolean("listen");
            revealed=savedInstanceState.getBoolean("show");
            quizResult.setText(savedInstanceState.getString("result",""));
        }
        applySettings();
    }

    @Override protected void onSaveInstanceState(Bundle state){
        super.onSaveInstanceState(state);
        state.putInt("target",cfg.id);
        if(quizTime!=null){
            state.putInt("minute",quizTime.toSecondOfDay()/60);
            state.putBoolean("listen",listeningMode);state.putBoolean("show",revealed);
            state.putString("result",quizResult.getText().toString());
        }
    }

    private void chooseScope(){
        int[] ids=ClockSettings.ids(this);
        boolean reset=cfg.custom();
        String[] rows=new String[ids.length+(reset?2:1)];
        rows[0]="全局默认";
        for(int i=0;i<ids.length;i++){
            ClockSettings item=new ClockSettings(this,ids[i]);
            rows[i+1]="组件 #"+item.id+" · "+item.lang.title+" · "+ClockThemes.NAMES[item.theme]+" · "+ClockThemes.MODES[item.mode]
                    +(item.custom()?"":"（默认）");
        }
        if(reset)rows[rows.length-1]="让组件 #"+cfg.id+" 恢复跟随默认";
        new AlertDialog.Builder(this).setTitle("选择要设置的时钟")
                .setItems(rows,(dialog,i)->{
                    if(i>ids.length){cfg.reset();changed();}
                    else select(i==0?0:ids[i-1]);
                }).setNegativeButton("取消",null).show();
    }

    private void changed(){
        select(cfg.id);
        ClockWidgetProvider.refreshAll(this);
    }
    private void select(int id){
        ClockSettings before=cfg;
        cfg=new ClockSettings(this,ClockSettings.verified(this,id));
        if(cfg.lang!=before.lang || cfg.full!=before.full || cfg.id!=before.id){
            voice.stop();quizResult.setText("");answerInput.setText("");
            revealed=false;
        }
        applySettings();
    }

    private void applySettings(){
        AppPalette.apply(this,cfg);
        com.linguadesk.preview.WidgetStore.INSTANCE.loadClockWallpaper(
                this, findViewById(R.id.wallpaper), ClockThemes.KEYS[cfg.theme], cfg.mode==1?"dark":"light");
        ((Button)findViewById(R.id.scope)).setText(cfg.id==0?"全局默认 ▾":"组件 #"+cfg.id+" ▾");
        ((TextView)findViewById(R.id.scope_note)).setText(cfg.id==0?
                "右上角可单独设置每只时钟的语言和小时制。点主题可为所有小组件换肤。":"语言和小时制仅对这只时钟生效，主题随学习台统一切换。");
        ((Button)findViewById(R.id.language)).setText("语言 · "+cfg.lang.title);
        ((Button)findViewById(R.id.scene)).setText(ClockThemes.NAMES[cfg.theme]+" · "+ClockThemes.MODES[cfg.mode]);
        ((TextView)findViewById(R.id.practice_heading)).setText(cfg.lang.title+"时间练习");
        if(voice.language!=cfg.lang)voice.prepare(cfg.lang);
        updateLiveDisplay();drawQuestion();
    }

    private String phrase(LocalTime t){return cfg.lang.format(t,cfg.full);}
    private void speakNow(){voice.speak(phrase(LocalTime.now()));}

    private void openTtsSettings() {
        // Samsung/Android implementations differ; the standard system Settings fallback is safe.
        try {
            startActivity(new Intent("com.android.settings.TTS_SETTINGS"));
        } catch (ActivityNotFoundException e) {
            startActivity(new Intent(Settings.ACTION_SETTINGS));
        }
    }

    private void requestExactAlarms() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager alarm = (AlarmManager) getSystemService(ALARM_SERVICE);
            if (alarm != null && !alarm.canScheduleExactAlarms()) {
                try {
                    Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                            Uri.parse("package:" + getPackageName()));
                    startActivity(i);
                } catch (ActivityNotFoundException e) {
                    alarmStatus.setText("系统没有提供闹钟与提醒授权页面；仍可使用 Widget 的手动刷新。");
                }
                return;
            }
        }
        updateAlarmStatus();
        ClockWidgetProvider.refreshAll(this);
    }

    private void updateAlarmStatus() {
        boolean granted;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            granted = true;
        } else {
            AlarmManager alarm = (AlarmManager) getSystemService(ALARM_SERVICE);
            granted = alarm != null && alarm.canScheduleExactAlarms();
        }
        exactAlarmButton.setVisibility(granted ? View.GONE : View.VISIBLE);
        alarmStatus.setText(granted
                ? "桌面译文按分钟更新，省电时可能延迟。"
                : "译文可能延迟。点桌面时钟的圆箭头可立即刷新。");
    }

    private void updateLiveDisplay() {
        String pattern=cfg.full?"HH:mm":"hh:mm a";
        timeText.setFormat12Hour(pattern);timeText.setFormat24Hour(pattern);
        timePhrase.setText(phrase(LocalTime.now()));
        formatButton.setText(cfg.full?"切换为12小时制":"切换为24小时制");
    }

    private void newQuestion(boolean listen){
        voice.stop();
        quizTime=LocalTime.of(rng.nextInt(24),rng.nextInt(12)*5);
        listeningMode=listen;revealed=false;
        quizResult.setText("");answerInput.setText("");
        drawQuestion();
        if(listen)voice.speak(phrase(quizTime));
    }

    private void drawQuestion(){
        boolean active=quizTime!=null;
        playQuizButton.setEnabled(active);revealQuizButton.setEnabled(active&&listeningMode&&!revealed);
        if(!active)return;
        quizTitle.setText((listeningMode?"听力测验":"阅读测验")+(cfg.full?" · 24 小时制":" · 12 小时制，不填上下午"));
        quizPhrase.setText(listeningMode&&!revealed?"点击「听题」重播，或显示原文。":phrase(quizTime));
    }

    private void checkAnswer(){
        if(quizTime==null){quizResult.setText("请先选择阅读或听力测验。");return;}
        int[] answer=RomanianTime.parseAnswer(answerInput.getText().toString());
        if(answer==null||(!cfg.full&&(answer[0]<1||answer[0]>12))){
            quizResult.setText("请输入有效时间，例如 09:45 或 0945。");return;
        }
        boolean correct=answer[0]==RomanianTime.displayHour(quizTime.getHour(),cfg.full)&&answer[1]==quizTime.getMinute();
        revealed=true;drawQuestion();
        String hint="";
        if(cfg.lang==ClockLanguage.RO){
            int m=quizTime.getMinute();
            if(m==15)hint="\nși un sfert 表示过一刻钟。";
            if(m==30)hint="\nși jumătate 表示过半小时。";
            if(m==45&&phrase(quizTime).contains("fără"))hint="\nfără un sfert 表示差一刻钟。";
        }
        quizResult.setText((correct?"正确！  ":"答案是 ")+RomanianTime.display(quizTime,cfg.full)+hint);
    }

    @Override protected void onResume(){
        super.onResume();
        ClockSettings current=new ClockSettings(this,ClockSettings.verified(this,cfg.id));
        if(current.id!=cfg.id||current.lang!=cfg.lang||current.full!=cfg.full||
                current.theme!=cfg.theme||current.mode!=cfg.mode)select(current.id);
        if(returningFromTts){returningFromTts=false;voice.prepare(cfg.lang);}
        uiHandler.removeCallbacks(refreshUi);uiHandler.post(refreshUi);
        updateAlarmStatus();ClockWidgetProvider.refreshAll(this);
    }
    @Override protected void onPause(){uiHandler.removeCallbacks(refreshUi);voice.stop();super.onPause();}
    @Override protected void onDestroy(){voice.close();super.onDestroy();}
}
