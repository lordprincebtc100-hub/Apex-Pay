package com.example
import com.example.data.FinancialProjections
import com.example.data.RunRateStatus
import org.junit.Assert.assertEquals
import org.junit.Test

class FinancialProjectionsTest {
    @Test fun scenarioCalculationUsesInputs() {
        val s = FinancialProjections.baseScenario
        assertEquals(s.activeUsers * s.avgMonthlyTxVolume, s.monthlyGtv, 0.001)
        assertEquals(s.monthlyGtv * s.avgCommissionRate + s.monthlySubscriptionRevenue + s.merchantRevenue, s.totalMonthlyGrossRevenue, 0.001)
    }
    @Test fun runRateBoundaries() {
        assertEquals(RunRateStatus.BELOW_TARGET, FinancialProjections.getRunRateAlert(474999.0))
        assertEquals(RunRateStatus.ON_TARGET, FinancialProjections.getRunRateAlert(475000.0))
        assertEquals(RunRateStatus.ABOVE_TARGET, FinancialProjections.getRunRateAlert(550000.0))
    }
}
