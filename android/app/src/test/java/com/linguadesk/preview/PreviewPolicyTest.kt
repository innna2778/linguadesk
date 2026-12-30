package com.linguadesk.preview

import org.junit.Assert.*
import org.junit.Test

class PreviewPolicyTest {
    @Test fun onlySecureBundledOriginIsAccepted() {
        assertTrue(PreviewPolicy.isTrustedOrigin("https", "appassets.androidplatform.net", -1))
        assertTrue(PreviewPolicy.isTrustedOrigin("https", "appassets.androidplatform.net", 443))
        assertFalse(PreviewPolicy.isTrustedOrigin("http", "appassets.androidplatform.net", -1))
        assertFalse(PreviewPolicy.isTrustedOrigin("https", "appassets.androidplatform.net", 444))
        assertFalse(PreviewPolicy.isTrustedOrigin("https", "appassets.androidplatform.net.example.com", -1))
        assertFalse(PreviewPolicy.isTrustedOrigin("https", null, -1))
    }
}
