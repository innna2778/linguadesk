package com.linguadesk.preview

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ReviewJournalL3Test {
    private fun fixture(id:String,g:Int,at:Long):JSONObject {
        val event=JSONObject().put("id",id).put("v",6).put("g",g).put("at",at)
        val journal=JSONObject().put("events",JSONArray().put(event)).put("seed",JSONObject.NULL)
        val card=JSONObject().put("id","ro:este").put("lastReviewed",at).put("fsrs6",journal)
        return SandboxProgress.empty().put("flashcards",JSONArray().put(card))
            .put("completed",JSONObject().put("ro",9))
    }

    @Test fun concurrentJournalIsOrderedAndIdempotent(){
        val a=fixture("a",3,1000L)
        val b=fixture("b",1,1001L)
        val ab=SandboxProgress.merge(a,b)
        val journal=ab.getJSONArray("flashcards").getJSONObject(0).getJSONObject("fsrs6")
        assertEquals(2,journal.getJSONArray("events").length())
        assertEquals("a",journal.getJSONArray("events").getJSONObject(0).getString("id"))
        assertTrue(journal.getBoolean("pending"))
        assertEquals(9,ab.getJSONObject("completed").getInt("ro"))
        assertEquals(SandboxProgress.stable(ab),SandboxProgress.stable(SandboxProgress.merge(b,a)))
        assertEquals(SandboxProgress.stable(ab),SandboxProgress.stable(SandboxProgress.merge(ab,a)))
    }

    @Test(expected=IllegalArgumentException::class)
    fun sameIdConflictingGradesStopTheMerge(){
        SandboxProgress.merge(fixture("a",1,1000L),fixture("a",4,1000L))
    }
}
