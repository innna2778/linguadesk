package com.linguadesk.preview

import android.app.*
import android.content.*
import android.media.*
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.IBinder
import android.os.PowerManager
import org.json.JSONObject

/** An isolated, non-sticky media service. No renderer, learning data or networking. */
class ThemeMusicService : Service() {
    companion object {
        private const val CHANNEL = "linguadesk_theme_music"
        private const val ID = 823
        private const val SET = "com.linguadesk.music.SET"
        private const val STOP = "com.linguadesk.music.STOP"
        private const val PAUSE = "com.linguadesk.music.PAUSE"
        private const val PLAY = "com.linguadesk.music.PLAY"
        val names = mapOf("frutiger" to "绿洲晨露", "fluent" to "极光浮梦", "aero" to "晴空海岸",
            "ancient-forest" to "森林秘境", "volcanic-lava" to "余烬之歌", "golden-autumn" to "秋日暖阳",
            "lunar-surface" to "月面静默", "christmas-eve" to "雪夜星愿", "starry-universe" to "星海巡游", "holy-light-temple" to "圣光神殿")
        private var current: ThemeMusicService? = null
        private var explicitlyStopped = false
        var foregroundUi = false
            set(value) { field = value; current?.applyPlayback() }
        fun state(): JSONObject = current?.snapshot() ?: JSONObject().put("running",false).put("wanted",!explicitlyStopped)
        fun configure(context: Context, args: JSONObject) {
            val theme=args.getString("theme")
            require(theme in names)
            val volume=args.optDouble("volume",.35)
            require(volume.isFinite() && volume in 0.0..1.0)
            val wanted=args.optBoolean("wanted")
            if (!wanted) { explicitlyStopped=true; current?.stopNow(); return }
            val edition=MusicEdition.parse(args.optString("edition","classic"))
            val background=args.optBoolean("background",true)
            val speaking=args.optBoolean("speaking")
            if (current != null) {
                val force=args.optBoolean("force")
                if(force)explicitlyStopped=false
                current?.configure(theme,edition,volume.toFloat(),background,speaking,force); return
            }
            if(explicitlyStopped&&!args.optBoolean("force"))return
            // Android 15 only grants media audio focus once a foreground service exists.
            require(foregroundUi) { "请返回学习台以启动音乐" }
            explicitlyStopped=false
            context.startForegroundService(Intent(context,ThemeMusicService::class.java).setAction(SET)
                .putExtra("theme",theme).putExtra("edition",edition.id).putExtra("volume",volume.toFloat()).putExtra("background",background).putExtra("speaking",speaking))
        }
    }
    private lateinit var media: MediaSession
    private lateinit var audio: AudioManager
    private var player: MediaPlayer?=null
    private var prepared=false
    private var theme="frutiger"
    private var edition=MusicEdition.EXTENDED
    private var volume=.35f
    private var background=true
    private var speaking=false
    private var wanted=true
    private var hasFocus=false
    private var focusRequested=false
    private var focusDuck=false
    private val attrs=AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()
    private val focusRequest by lazy { AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(attrs).setWillPauseWhenDucked(false).setOnAudioFocusChangeListener { change ->
            when(change){
                AudioManager.AUDIOFOCUS_GAIN -> {hasFocus=true;focusDuck=false}
                AudioManager.AUDIOFOCUS_LOSS -> {hasFocus=false;focusRequested=false;wanted=false;explicitlyStopped=true}
                AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {hasFocus=false}
                AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {focusDuck=true}
            }
            applyPlayback(false)
        }.build() }
    private val noisy=object:BroadcastReceiver(){override fun onReceive(c:Context?,i:Intent?){wanted=false;explicitlyStopped=true;applyPlayback()}}
    override fun onCreate(){
        super.onCreate(); current=this
        audio=getSystemService(AudioManager::class.java)
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CHANNEL,"主题音乐",NotificationManager.IMPORTANCE_LOW))
        media=MediaSession(this,"LinguaDesk music")
        media.setCallback(object:MediaSession.Callback(){
            override fun onPlay(){wanted=true;explicitlyStopped=false;applyPlayback()}
            override fun onPause(){wanted=false;explicitlyStopped=true;applyPlayback()}
            override fun onStop(){stopNow()}
        })
        media.isActive=true
        if(android.os.Build.VERSION.SDK_INT>=33)registerReceiver(noisy,IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),Context.RECEIVER_NOT_EXPORTED)
        else { @Suppress("UnspecifiedRegisterReceiverFlag", "DEPRECATION")
            registerReceiver(noisy,IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)) }
    }
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
        when(intent?.action){
            SET -> {
                // Meet the foreground deadline before decoding or seeking.
                startForeground(ID, notification())
                val key=intent.getStringExtra("theme").orEmpty()
                if(key !in names){stopNow();return START_NOT_STICKY}
                configure(key,MusicEdition.parse(intent.getStringExtra("edition") ?: "classic"),intent.getFloatExtra("volume",.35f).coerceIn(0f,1f),intent.getBooleanExtra("background",true),intent.getBooleanExtra("speaking",false))
            }
            PAUSE -> {wanted=false;explicitlyStopped=true;applyPlayback()}
            PLAY -> {wanted=true;explicitlyStopped=false;applyPlayback()}
            STOP -> stopNow()
            else -> stopNow()
        }
        return START_NOT_STICKY
    }
    private fun configure(key:String,mode:MusicEdition,v:Float,bg:Boolean,duck:Boolean,force:Boolean=true){
        volume=v;background=bg;speaking=duck;if(force)wanted=true
        if(player==null||theme!=key||edition!=mode){
            releasePlayer();theme=key;edition=mode
            try{
                val p=MediaPlayer();player=p;p.setAudioAttributes(attrs)
                p.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK)
                assets.openFd(edition.assetPath(key)).use { p.setDataSource(it.fileDescriptor,it.startOffset,it.length) }
                p.isLooping=true;p.setOnErrorListener { _,_,_->if(player===p)stopNow();true };p.setOnPreparedListener { if(player===p){prepared=true;applyPlayback()} };p.prepareAsync()
                media.setMetadata(MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,names[key]).putString(MediaMetadata.METADATA_KEY_ARTIST,"LinguaDesk").putString(MediaMetadata.METADATA_KEY_ALBUM,edition.label).build())
            }catch(_:Exception){stopNow();return}
        }
        applyPlayback()
    }
    private fun applyPlayback(request:Boolean=true){
        val p=player ?: return
        if(!prepared)return
        val eligible=wanted&&(background||foregroundUi)
        if(eligible && !focusRequested && request){
            focusRequested=audio.requestAudioFocus(focusRequest)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED
            hasFocus=focusRequested
        }
        if(!eligible && focusRequested){audio.abandonAudioFocusRequest(focusRequest);focusRequested=false;hasFocus=false;focusDuck=false}
        try{
            val gain=volume*.36f*(if(speaking&&foregroundUi).035f else 1f)*(if(focusDuck).2f else 1f)
            p.setVolume(gain,gain)
            if(eligible&&hasFocus){if(!p.isPlaying)p.start()}else if(p.isPlaying)p.pause()
            val state=if(p.isPlaying)PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED
            media.setPlaybackState(PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_STOP)
                .setState(state,p.currentPosition.toLong(),if(p.isPlaying)1f else 0f).build())
            getSystemService(NotificationManager::class.java).notify(ID,notification())
        }catch(_:Exception){stopNow()}
    }
    private fun snapshot()=JSONObject().put("running",true).put("wanted",wanted).put("playing",runCatching{player?.isPlaying==true}.getOrDefault(false)).put("theme",theme).put("edition",edition.id)
    private fun action(action:String)=PendingIntent.getService(this,action.hashCode(),Intent(this,ThemeMusicService::class.java).setAction(action),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    private fun notification():Notification{
        val playing=runCatching{player?.isPlaying==true}.getOrDefault(false)
        val open=PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_media_play).setContentTitle(names[theme])
            .setContentText("LinguaDesk · "+edition.label).setContentIntent(open).setOnlyAlertOnce(true).setOngoing(playing)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(Notification.Action.Builder(if(playing)android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play,if(playing)"暂停" else "播放",action(if(playing)PAUSE else PLAY)).build())
            .addAction(Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,"停止",action(STOP)).build())
            .setStyle(Notification.MediaStyle().setMediaSession(media.sessionToken).setShowActionsInCompactView(0,1)).build()
    }
    private fun releasePlayer(){prepared=false;runCatching{player?.release()};player=null}
    private fun stopNow(){explicitlyStopped=true;wanted=false;releasePlayer();if(focusRequested){audio.abandonAudioFocusRequest(focusRequest);focusRequested=false;hasFocus=false};stopForeground(STOP_FOREGROUND_REMOVE);stopSelf()}
    override fun onTaskRemoved(rootIntent:Intent?){stopNow();super.onTaskRemoved(rootIntent)}
    override fun onDestroy(){releasePlayer();if(focusRequested)audio.abandonAudioFocusRequest(focusRequest);unregisterReceiver(noisy);media.release();current=null;super.onDestroy()}
    override fun onBind(intent:Intent?):IBinder?=null
}

