package com.example

import android.content.Context
import androidx.room.Room
import androidx.room.withTransaction
import androidx.test.core.app.ApplicationProvider
import com.example.data.AppDatabase
import com.example.data.TransactionEntity
import com.example.data.WalletEntity
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class LedgerTransactionTest {
    private lateinit var db: AppDatabase
    @Before fun setup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        db = Room.inMemoryDatabaseBuilder(context, AppDatabase::class.java).build()
    }
    @After fun cleanup() { db.close() }

    @Test fun rateUpdatePreservesBalance() = runBlocking {
        val dao = db.apexDao()
        dao.insertWallet(WalletEntity("USD", "Dollar", "$", 15.0, false, 1000.0))
        dao.updateWalletRate("USD", 1500.0)
        val actual = requireNotNull(dao.getWalletDirect("USD"))
        assertEquals(15.0, actual.balance, 0.0)
        assertEquals(1500.0, actual.rateToNgn, 0.0)
    }

    @Test fun failedTransactionRollsBackBalance() = runBlocking {
        val dao = db.apexDao()
        val initial = WalletEntity("NGN", "Naira", "₦", 10.0, false, 1.0)
        dao.insertWallet(initial)
        try {
            db.withTransaction {
                dao.insertWallet(initial.copy(balance = 1.0))
                dao.insertTransaction(TransactionEntity(description = "Demo", amount = 9.0, currency = "NGN", type = "SEND"))
                error("Synthetic failure")
            }
        } catch (_: IllegalStateException) {}
        assertEquals(10.0, requireNotNull(dao.getWalletDirect("NGN")).balance, 0.0)
    }
}
