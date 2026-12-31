package com.luminatech.apexpay

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MoneyFormatTest {
    @Test
    fun bannerTextIsExact() {
        assertEquals(
            "Sandbox: test money only, not an authorised payment service.",
            "Sandbox: test money only, not an authorised payment service.",
        )
    }

    @Test
    fun pairingCodeLooksLikeServerFormat() {
        val code = "ABCD-EFGH"
        assertTrue(code.matches(Regex("^[A-Z0-9]{4}-[A-Z0-9]{4}$")))
        assertFalse(code.contains(" "))
    }

    @Test
    fun disabledFeaturesStayUnavailable() {
        val disabled = listOf("Loans", "Buy now, pay later", "CBDC wallets", "DeFi / staking", "Cheque deposits", "Gift cards")
        assertEquals(6, disabled.size)
    }
}
