package com.linguadesk.preview

import android.content.Context
import android.graphics.*
import kotlin.math.*

/** Static, alpha-composited artwork. No launcher wallpaper access or capture. */
internal object WidgetGlass {
    private fun alpha(rgb: Int, opacity: Int) = (rgb and 0x00ffffff) or (opacity shl 24)
    private fun decode(c:Context, theme:String, mode:String):Bitmap? {
        val key="$theme/$mode"
        // Same atomically validated local cache as the WebView, then its RC12 fallback.
        WallpaperStore(c).widgetBitmap(key)?.let { return it }
        return try { c.assets.open(WidgetArtwork.asset(theme,mode)).use {
            BitmapFactory.decodeStream(it,null,BitmapFactory.Options().apply{inSampleSize=2})
        } } catch(_:Exception){ null }
    }
    private fun mask(c:Canvas, w:Float,h:Float, colors:IntArray, stops:FloatArray, paint:Paint) {
        paint.shader=LinearGradient(0f,0f,0f,h,colors,stops,Shader.TileMode.CLAMP)
        paint.xfermode=PorterDuffXfermode(PorterDuff.Mode.DST_IN)
        c.drawRect(0f,0f,w,h,paint)
        paint.xfermode=null;paint.shader=null
    }
    fun render(context:Context, frame:WidgetFrame, theme:String, mode:String, tint:Int):Bitmap {
        val (iw,ih)=frame.pixels(context.resources.displayMetrics.density)
        val w=iw.toFloat();val h=ih.toFloat()
        val rect=RectF(0f,0f,w,h)
        val result=Bitmap.createBitmap(iw,ih,Bitmap.Config.ARGB_8888)
        result.density=Bitmap.DENSITY_NONE
        val c=Canvas(result);val p=Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        val image=decode(context,theme,mode)
        if(image!=null){
            val crop=Bitmap.createBitmap(iw,ih,Bitmap.Config.ARGB_8888)
            val scale=max(w/image.width,h/image.height)
            val dw=image.width*scale;val dh=image.height*scale
            // Keep the image's hero area centered (never distort the original aspect).
            Canvas(crop).drawBitmap(image,null,RectF((w-dw)/2,(h-dh)*.42f,(w+dw)/2,(h-dh)*.42f+dh),p)
            image.recycle()
            // Two low-pass levels, progressively mixed from clear upper artwork to frost below.
            val layer=c.saveLayer(rect,null)
            c.drawBitmap(crop,null,rect,p)
            for((factor,start,end) in listOf(Triple(9f,.22f,.76f),Triple(23f,.43f,.99f))) {
                val blur=Bitmap.createScaledBitmap(crop,max(1,(w/factor).roundToInt()),max(1,(h/factor).roundToInt()),true)
                val l=c.saveLayer(rect,null)
                c.drawBitmap(blur,null,rect,p)
                mask(c,w,h,intArrayOf(0,0,Color.WHITE,Color.WHITE),floatArrayOf(0f,start,end,1f),p)
                c.restoreToCount(l);blur.recycle()
            }
            // Alpha drops independently of defocus: lower glass exposes the real desktop.
            mask(c,w,h,intArrayOf(Color.WHITE,Color.WHITE,0xAFFFFFFF.toInt(),0x10FFFFFF),
                floatArrayOf(0f,.19f,.50f,1f),p)
            c.restoreToCount(layer);crop.recycle()
        }
        val dark=mode=="dark"
        p.shader=LinearGradient(0f,0f,0f,h,
            intArrayOf(alpha(tint,if(image==null) 150 else 14),alpha(tint,32),alpha(tint,if(dark) 91 else 66),alpha(tint,if(dark) 112 else 73)),
            floatArrayOf(0f,.32f,.70f,1f),Shader.TileMode.CLAMP);c.drawRect(rect,p)
        // Pearlescent highlight, satin lower reflection: no opaque colour curtain.
        p.shader=LinearGradient(0f,0f,w*.60f,h,intArrayOf(0x36FFFFFF,0x08FFFFFF,0x1BFFFFFF),floatArrayOf(0f,.36f,1f),Shader.TileMode.CLAMP)
        c.drawRect(rect,p);p.shader=null
        return result
    }
}
