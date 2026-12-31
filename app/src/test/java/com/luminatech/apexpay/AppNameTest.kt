package com.luminatech.apexpay

import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class AppNameTest {
    @Test
    fun appNameIsApexPay() {
        val strings = File("src/main/res/values/strings.xml").readText()
        assertTrue(strings.contains(">Apex Pay<"))
    }
}
