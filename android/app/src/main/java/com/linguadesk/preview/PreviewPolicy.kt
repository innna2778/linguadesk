package com.linguadesk.preview

internal object PreviewPolicy {
    fun isTrustedOrigin(scheme: String?, host: String?, port: Int): Boolean =
        scheme == "https" && host == "appassets.androidplatform.net" && (port == -1 || port == 443)
}
