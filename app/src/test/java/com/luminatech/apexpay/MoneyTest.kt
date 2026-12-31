/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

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
