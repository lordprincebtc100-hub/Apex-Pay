package com.example

import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.performClick
import org.junit.Rule
import org.junit.Test

class PilotNavigationTest {
    @get:Rule val compose = createAndroidComposeRule<MainActivity>()
    @Test fun remittanceDoesNotClaimPayout() {
        compose.onNodeWithTag("pilot_remit").performClick()
        compose.onNodeWithText("UK → Nigeria").assertIsDisplayed()
        compose.onNodeWithText("NGN payout").assertIsDisplayed()
    }
    @Test fun walletAndHistoryAccessible() {
        compose.onNodeWithTag("pilot_history").performClick()
        compose.onNodeWithText("Demo activity").assertIsDisplayed()
        compose.onNodeWithTag("pilot_wallet").performClick()
        compose.onNodeWithText("Synthetic wallets").assertIsDisplayed()
    }
}
