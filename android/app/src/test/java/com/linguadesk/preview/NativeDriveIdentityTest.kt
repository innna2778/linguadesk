package com.linguadesk.preview

import org.junit.Test
import org.junit.Assert.assertThrows

class NativeDriveIdentityTest {
    private val drive=NativeDrive()

    @Test fun identicalGoogleUserAcrossSeparateScopesPasses() {
        drive.verifySameDriveUser(
            """{"user":{"permissionId":"12345678901234567890"}}""",
            """{"user":{"permissionId":"12345678901234567890"}}"""
        )
    }

    @Test fun differentGoogleUsersAreRejected() {
        assertThrows(IllegalArgumentException::class.java) {
            drive.verifySameDriveUser(
                """{"user":{"permissionId":"11111111111111111111"}}""",
                """{"user":{"permissionId":"22222222222222222222"}}"""
            )
        }
    }

    @Test fun missingOrNullUserIdentityIsRejected() {
        val valid="""{"user":{"permissionId":"12345678901234567890"}}"""
        for (invalid in listOf("{}", """{"user":{}}""", """{"user":{"permissionId":null}}""")) {
            assertThrows(IllegalArgumentException::class.java) {
                drive.verifySameDriveUser(valid,invalid)
            }
            assertThrows(IllegalArgumentException::class.java) {
                drive.verifySameDriveUser(invalid,valid)
            }
        }
    }
}
