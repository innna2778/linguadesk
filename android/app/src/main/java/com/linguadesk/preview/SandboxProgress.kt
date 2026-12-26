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
    // Merge the journal even when two devices reviewed the same card offline.
    // The Android reader replays it after loading, before presenting due cards.
    private fun mergeCard(a:JSONObject?,b:JSONObject):JSONObject {
        val winner=latest(a,b,"lastReviewed")
        if(a==null)return b
        val left=a.optJSONObject("fsrs6") ?: return if(b.has("fsrs6")) b else winner
        val right=b.optJSONObject("fsrs6") ?: return a
        val events=mutableMapOf<String,JSONObject>()
        fun collect(log:JSONObject) {
            val rows=log.getJSONArray("events")
            for(i in 0 until rows.length()){
                val event=rows.getJSONObject(i)
                val id=event.getString("id")
                require(id.length in 1..100 && event.getInt("v")==6 &&
                    event.getInt("g") in 1..4 && event.getLong("at")>0L)
                val existing=events[id]
                require(existing==null || stable(existing)==stable(event)){"复习事件冲突，请保留本机记录"}
                events[id]=event
            }
        }
        collect(left)
        collect(right)
        val ordered=events.values.sortedWith(compareBy<JSONObject> { it.getLong("at") }.thenBy { it.getString("id") })
        val source=listOf(a,b).maxWithOrNull(compareBy<JSONObject>(
            { it.getJSONObject("fsrs6").getJSONArray("events").length() },
            { !it.getJSONObject("fsrs6").optBoolean("pending") },
            { it.optLong("lastReviewed") }, { stable(it) }
        )) ?: winner
        val result=JSONObject(source.toString())
        val journal=result.getJSONObject("fsrs6")
        if(journal.getJSONArray("events").length()!=ordered.size)journal.put("pending",true)
        val seed=listOf(left,right).map { it.optJSONObject("seed") }.sortedWith(
            compareBy<JSONObject?> { it?.optLong("lastReviewed") ?: 0L }
                .thenBy { it?.optDouble("stability") ?: 0.0 }
        ).first()
        journal.put("seed",seed ?: JSONObject.NULL).put("events",JSONArray(ordered))
        if(ordered.isNotEmpty())result.put("lastReviewed",ordered.last().getLong("at"))
        return result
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
                cards[id]=mergeCard(cards[id],card)
            }
        }
        return parse(stable(JSONObject().put("version",1).put("updatedAt",maxOf(a.optLong("updatedAt"),b.optLong("updatedAt")))
            .put("completed",done).put("answers",answers).put("flashcards",JSONArray(cards.values.toList()))))
    }
}
