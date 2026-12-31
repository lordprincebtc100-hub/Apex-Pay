package com.luminatech.apexpay

import org.junit.Assert.assertEquals
import org.junit.Test

class MoneyTest {
    @Test
    fun formatsMinorUnitsWithoutFloatingPoint() {
        assertEquals("GBP 12.05", Money.format(1205, "GBP"))
        assertEquals("-NGN 0.01", Money.format(-1, "NGN"))
    }

    @Test
    fun parsesMajorUnitsToIntegerMinor() {
        assertEquals(2500L, Money.parseMajorToMinor("25.00"))
        assertEquals(199L, Money.parseMajorToMinor("1.99"))
    }
}
