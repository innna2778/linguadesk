package com.linguadesk.preview

import org.junit.Test
import org.junit.Assert.*
class SandboxProgressTest {
    @Test fun independentRecordsArePreservedAndMergeConverges(){
        val a=SandboxProgress.parse("""{"version":1,"updatedAt":10,"completed":{"ro-1":10},"answers":{"ro-1":{"answer":"a","updatedAt":10}},"flashcards":[{"id":"a","lastReviewed":10}]}""")
        val b=SandboxProgress.parse("""{"version":1,"updatedAt":20,"completed":{"ja-1":20},"answers":{"ro-1":{"answer":"b","updatedAt":20}},"flashcards":[{"id":"b","lastReviewed":20}]}""")
        val ab=SandboxProgress.merge(a,b)
        assertEquals(2,ab.getJSONObject("completed").length())
        assertEquals("b",ab.getJSONObject("answers").getJSONObject("ro-1").getString("answer"))
        assertEquals(2,ab.getJSONArray("flashcards").length())
        assertEquals(SandboxProgress.stable(ab),SandboxProgress.stable(SandboxProgress.merge(b,a)))
        assertEquals(SandboxProgress.stable(ab),SandboxProgress.stable(SandboxProgress.merge(ab,ab)))
    }
    @Test fun correctAnswerSurvivesLaterIncorrectReview(){
        val a=SandboxProgress.parse("""{"version":1,"updatedAt":10,"completed":{},"answers":{"ro-1::0":{"answer":"este","correct":true,"updatedAt":10}},"flashcards":[]}""")
        val b=SandboxProgress.parse("""{"version":1,"updatedAt":20,"completed":{},"answers":{"ro-1::0":{"answer":"bad","correct":false,"updatedAt":20}},"flashcards":[]}""")
        val ab=SandboxProgress.merge(a,b)
        assertEquals("este",ab.getJSONObject("answers").getJSONObject("ro-1::0").getString("answer"))
        assertEquals(SandboxProgress.stable(ab),SandboxProgress.stable(SandboxProgress.merge(b,a)))
    }
    @Test fun contentFingerprintStable(){
        val a=SandboxProgress.parse("""{"version":1,"updatedAt":1,"completed":{"b":2,"a":1},"answers":{},"flashcards":[]}""")
        val b=SandboxProgress.parse("""{"flashcards":[],"answers":{},"completed":{"a":1,"b":2},"updatedAt":1,"version":1}""")
        assertEquals(SandboxProgress.sha(SandboxProgress.stable(a)),SandboxProgress.sha(SandboxProgress.stable(b)))
    }
    @Test(expected=IllegalArgumentException::class) fun invalidSnapshotRejected(){
        SandboxProgress.parse("""{"version":1,"updatedAt":1,"completed":{"a":"bad"},"answers":{},"flashcards":[]}""")
    }
}
