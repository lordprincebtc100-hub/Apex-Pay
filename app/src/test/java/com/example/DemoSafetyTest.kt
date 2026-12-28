package com.example

import com.example.data.DemoSafety
import org.junit.Assert.*
import org.junit.Test

class DemoSafetyTest {
    @Test fun positiveAmountsAccepted() {
        assertTrue(DemoSafety.validAmount(0.01))
        assertTrue(DemoSafety.validAmount(100.0))
    }
    @Test fun invalidAmountsRejected() {
        listOf(0.0, -1.0, Double.NaN, Double.POSITIVE_INFINITY, Double.NEGATIVE_INFINITY).forEach {
            assertFalse(DemoSafety.validAmount(it))
        }
    }
    @Test fun feeValidation() {
        assertTrue(DemoSafety.validFee(0.0))
        assertTrue(DemoSafety.validFee(1.5))
        listOf(-0.01, Double.NaN, Double.POSITIVE_INFINITY).forEach {
            assertFalse(DemoSafety.validFee(it))
        }
    }
    @Test fun balanceGuards() {
        assertTrue(DemoSafety.canDebit(10.0, 10.0))
        assertFalse(DemoSafety.canDebit(10.0, 11.0))
        assertFalse(DemoSafety.canDebit(Double.NaN, 1.0))
        assertFalse(DemoSafety.canDebit(Double.MAX_VALUE, 0.01))
        assertTrue(DemoSafety.canCredit(0.0, 1.0))
        assertFalse(DemoSafety.canCredit(Double.MAX_VALUE, Double.MAX_VALUE))
        assertFalse(DemoSafety.canCredit(Double.MAX_VALUE, 0.01))
        assertFalse(DemoSafety.canCredit(-1.0, 1.0))
    }
}
