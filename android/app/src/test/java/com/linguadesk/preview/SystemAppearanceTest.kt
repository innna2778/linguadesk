package com.linguadesk.preview

import android.content.res.Configuration
import org.junit.Assert.*
import org.junit.Test

class SystemAppearanceTest {
    @Test fun realNightMaskIsIndependentOfDeviceMode() {
        for (form in listOf(Configuration.UI_MODE_TYPE_NORMAL, Configuration.UI_MODE_TYPE_CAR, Configuration.UI_MODE_TYPE_DESK, Configuration.UI_MODE_TYPE_TELEVISION)) {
            assertEquals("dark",SystemAppearance.resolve(form or Configuration.UI_MODE_NIGHT_YES))
            assertEquals("light",SystemAppearance.resolve(form or Configuration.UI_MODE_NIGHT_NO))
            assertNull(SystemAppearance.resolve(form or Configuration.UI_MODE_NIGHT_UNDEFINED))
        }
        assertNull(SystemAppearance.resolve(0))
    }
}
