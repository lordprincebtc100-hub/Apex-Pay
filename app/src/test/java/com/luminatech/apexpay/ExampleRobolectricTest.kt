package com.luminatech.apexpay

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleRobolectricTest {
    @Test
    fun appNameIsApexPay() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        assertEquals("Apex Pay", context.getString(R.string.app_name))
    }
}
