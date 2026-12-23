package com.linguadesk.preview

import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest

/** Progress-only, monotonic merge. No course content, settings or cloud file IDs. */
internal object SandboxProgress {
    const val MAX_BYTES = 4 * 1024 * 1024
    private const val MAX_ROWS = 30000
    private fun objectField(o:JSONObject,key:String)=o.optJSONObject(key) ?: JSONObject()
    private fun arrayField(o:JSONObject,key:String)=o.optJSONArray(key) ?: JSONArray()
    fun empty()=JSONObject("""{"version":1,"updatedAt":0,"completed":{},"answers":{},"flashcards":[]}""")
    fun parse(raw:String):JSONObject {
        require(raw.toByteArray(Charsets.UTF_8).size<=MAX_BYTES){"学习进度超过 4MB，保留本机"}
        val o=JSONObject(raw)
        require(o.optInt("version")==1 && o.optJSONObject("completed")!=null && o.optJSONObject("answers")!=null && o.optJSONArray("flashcards")!=null)
        val completed=objectField(o,"completed");val answers=objectField(o,"answers");val cards=arrayField(o,"flashcards")
        require(completed.length()<=MAX_ROWS&&answers.length()<=MAX_ROWS&&cards.length()<=MAX_ROWS)
        for(id in completed.keys())require(id.length in 1..200&&completed.opt(id) is Number&&completed.optLong(id)>=0L)
        for(id in answers.keys())require(id.length in 1..220&&answers.optJSONObject(id)!=null)
        for(i in 0 until cards.length())require((cards.optJSONObject(i)?.optString("id")?.length ?: 0) in 1..220)
        return JSONObject().put("version",1).put("updatedAt",o.optLong("updatedAt").coerceAtLeast(0)).put("completed",completed).put("answers",answers).put("flashcards",cards)
    }
    fun stable(v:Any?):String=when(v){
        null,JSONObject.NULL->"null"
        is JSONObject -> v.keys().asSequence().sorted().joinToString(",","{","}"){JSONObject.quote(it)+":"+stable(v.get(it))}
        is JSONArray -> (0 until v.length()).joinToString(",","[","]"){stable(v.get(it))}
        is String -> JSONObject.quote(v)
        is Number -> JSONObject.numberToString(v)
        is Boolean -> v.toString()
        else -> error("Unknown progress value")
    }
    fun sha(raw:String)=MessageDigest.getInstance("SHA-256").digest(raw.toByteArray(Charsets.UTF_8)).joinToString(""){"%02x".format(it.toInt() and 255)}
    private fun latest(a:JSONObject?,b:JSONObject,key:String):JSONObject {
        if(a==null)return b
        val left=a.optLong(key);val right=b.optLong(key)
        return if(right>left||(right==left&&stable(b)>stable(a)))b else a
    }
    private fun earnedAnswer(a:JSONObject?,b:JSONObject):JSONObject {
        if(a==null)return b
        val aPassed=a.opt("correct")==true;val bPassed=b.opt("correct")==true
        return if(aPassed!=bPassed){if(aPassed)a else b} else latest(a,b,"updatedAt")
    }
    fun merge(a:JSONObject,b:JSONObject):JSONObject {
        val done=JSONObject();val answers=JSONObject();val cards=sortedMapOf<String,JSONObject>()
        for(o in listOf(a,b)){
            val src=objectField(o,"completed")
            for(id in src.keys())done.put(id,maxOf(done.optLong(id),src.optLong(id)))
            val responses=objectField(o,"answers")
            for(id in responses.keys())answers.put(id,earnedAnswer(answers.optJSONObject(id),responses.getJSONObject(id)))
            val list=arrayField(o,"flashcards")
            for(i in 0 until list.length()){
                val card=list.getJSONObject(i);val id=card.getString("id")
                cards[id]=latest(cards[id],card,"lastReviewed")
            }
        }
        return parse(stable(JSONObject().put("version",1).put("updatedAt",maxOf(a.optLong("updatedAt"),b.optLong("updatedAt")))
            .put("completed",done).put("answers",answers).put("flashcards",JSONArray(cards.values.toList()))))
    }
}
