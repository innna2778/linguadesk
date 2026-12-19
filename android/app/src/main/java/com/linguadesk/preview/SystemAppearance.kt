package com.linguadesk.preview

import android.content.res.Configuration

/** Ignore form-factor and unrelated configuration bits. Undefined is not light. */
internal object SystemAppearance {
    fun resolve(uiMode: Int): String? = when (uiMode and Configuration.UI_MODE_NIGHT_MASK) {
        Configuration.UI_MODE_NIGHT_YES -> "dark"
        Configuration.UI_MODE_NIGHT_NO -> "light"
        else -> null
    }
}
