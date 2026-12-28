package com.example.ui

import android.app.Application
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import java.io.File
import java.io.FileOutputStream
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.room.withTransaction
import kotlinx.coroutines.CancellationException
import com.example.data.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class ApexViewModel(application: Application) : AndroidViewModel(application) {

    private val db = AppDatabase.getDatabase(application)
    private val repository = ApexRepository(db.apexDao())

    private val sharedPrefs = application.getSharedPreferences("apex_pay_prefs", Context.MODE_PRIVATE)
    private val _isDarkMode = MutableStateFlow(sharedPrefs.getBoolean("dark_mode_enabled", false))
    val isDarkMode: StateFlow<Boolean> = _isDarkMode.asStateFlow()
    fun setDarkMode(enabled: Boolean) {
        _isDarkMode.value = enabled
        sharedPrefs.edit().putBoolean("dark_mode_enabled", enabled).apply()
    }

    // Play Store Launch & Panic Protection State
    private val _isAccountFrozen = MutableStateFlow(sharedPrefs.getBoolean("account_frozen", false))
    val isAccountFrozen: StateFlow<Boolean> = _isAccountFrozen.asStateFlow()

    fun toggleAccountFreeze(frozen: Boolean) {
        _isAccountFrozen.value = frozen
        sharedPrefs.edit().putBoolean("account_frozen", frozen).apply()
    }

    // PDF Receipt Generator
    fun generateTransactionPdf(context: Context, tx: TransactionEntity, onComplete: (File?) -> Unit) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val pdfDocument = PdfDocument()
                val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
                val page = pdfDocument.startPage(pageInfo)
                val canvas = page.canvas

                val titlePaint = Paint().apply {
                    color = Color.parseColor("#101828")
                    textSize = 18f
                    isFakeBoldText = true
                }
                val headerPaint = Paint().apply {
                    color = Color.parseColor("#4F46E5") // Indigo primary
                    textSize = 24f
                    isFakeBoldText = true
                }
                val labelPaint = Paint().apply {
                    color = Color.parseColor("#667085")
                    textSize = 14f
                }
                val valuePaint = Paint().apply {
                    color = Color.parseColor("#1D2939")
                    textSize = 14f
                    isFakeBoldText = true
                }
                val footerPaint = Paint().apply {
                    color = Color.parseColor("#98A2B3")
                    textSize = 10f
                }

                // Header Background
                canvas.drawRect(0f, 0f, 595f, 130f, Paint().apply { color = Color.parseColor("#F8F9FC") })
                canvas.drawText("APEX PAY", 40f, 65f, headerPaint)
                canvas.drawText("Synthetic Demo Record", 40f, 95f, Paint().apply {
                    color = Color.parseColor("#475467")
                    textSize = 12f
                })

                // Top divider
                canvas.drawLine(40f, 160f, 555f, 160f, Paint().apply {
                    color = Color.parseColor("#E4E7EC")
                    strokeWidth = 2f
                })

                var currentY = 200f
                val spacing = 40f

                fun drawField(label: String, value: String) {
                    canvas.drawText(label, 40f, currentY, labelPaint)
                    canvas.drawText(value, 220f, currentY, valuePaint)
                    currentY += spacing
                }

                drawField("Receipt Reference:", "APX-DEMO-${tx.id}-${System.currentTimeMillis() % 100000}")
                drawField("Description:", tx.description)
                drawField("Transaction Type:", tx.type)
                drawField("Amount:", "${tx.currency} ${String.format("%,.2f", tx.amount)}")
                drawField("Category:", tx.category)
                drawField("Date & Time:", java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss", java.util.Locale.getDefault()).format(java.util.Date(tx.timestamp)))
                drawField("Status:", "SUCCESSFUL")

                // Bottom divider
                canvas.drawLine(40f, 550f, 555f, 550f, Paint().apply {
                    color = Color.parseColor("#E4E7EC")
                    strokeWidth = 1f
                })

                // Footer Text
                canvas.drawText("Thank you for using Apex Pay. Your trusted digital finance partner.", 40f, 580f, footerPaint)
                canvas.drawText("SYNTHETIC DEMO RECEIPT - NOT PROOF OF PAYMENT", 40f, 600f, footerPaint)
                canvas.drawText("This is an electronically generated document. No physical signature is required.", 40f, 620f, footerPaint)

                pdfDocument.finishPage(page)

                // Save PDF to Downloads
                val directory = File(context.cacheDir, "demo-receipts").apply { mkdirs() }
                val file = File(directory, "ApexPay_Receipt_${tx.id}.pdf")
                try {
                    FileOutputStream(file).use { pdfDocument.writeTo(it) }
                } finally {
                    pdfDocument.close()
                }

                withContext(Dispatchers.Main) {
                    onComplete(file)
                }
            } catch (e: Exception) {
                e.printStackTrace()
                withContext(Dispatchers.Main) {
                    onComplete(null)
                }
            }
        }
    }

    // UI Live Data Flows (Database backed)
    val userAccount: StateFlow<UserAccount> = repository.userAccount
        .filterNotNull()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = UserAccount()
        )

    val wallets: StateFlow<List<WalletEntity>> = repository.wallets
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    val transactions: StateFlow<List<TransactionEntity>> = repository.transactions
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    val giftCards: StateFlow<List<GiftCardTrade>> = repository.giftCards
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    val chatMessages: StateFlow<List<ChatMessage>> = repository.chatMessages
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    init {
        viewModelScope.launch(Dispatchers.IO) {
            db.withTransaction { initDefaultData() }
            refreshMarketRates()
        }
    }

    // 1. AI-Powered Dynamic Auto-Categorization Engine
    fun autoCategorize(description: String, type: String): String {
        val txs = transactions.value
        // Learn from user corrections: find any past transaction with the same description that has been manually categorized
        val pastCorrection = txs.firstOrNull {
            it.description.equals(description, ignoreCase = true) && it.category != "Uncategorized"
        }?.category

        if (pastCorrection != null) {
            return pastCorrection
        }

        // Heuristic AI rules as fallback
        val descLower = description.lowercase()
        return when {
            descLower.contains("airtime") || descLower.contains("recharge") || descLower.contains("mtn") || descLower.contains("glo") || descLower.contains("airtel") || descLower.contains("9mobile") -> "Utilities"
            descLower.contains("dstv") || descLower.contains("gotv") || descLower.contains("electricity") || descLower.contains("eko") || descLower.contains("ikeja") || descLower.contains("power") || descLower.contains("water") || descLower.contains("bill") -> "Utilities"
            descLower.contains("uber") || descLower.contains("bolt") || descLower.contains("transport") || descLower.contains("fuel") || descLower.contains("filling station") || descLower.contains("ride") -> "Transport"
            descLower.contains("restaurant") || descLower.contains("food") || descLower.contains("eatery") || descLower.contains("supermarket") || descLower.contains("grocery") || descLower.contains("canteen") || descLower.contains("lunch") || descLower.contains("dinner") -> "Food"
            descLower.contains("netflix") || descLower.contains("spotify") || descLower.contains("steam") || descLower.contains("cinema") || descLower.contains("game") || descLower.contains("movie") || descLower.contains("show") -> "Entertainment"
            descLower.contains("crypto") || descLower.contains("btc") || descLower.contains("eth") || descLower.contains("usdt") || descLower.contains("bitcoin") || descLower.contains("ethereum") || descLower.contains("exchange") -> "Investment"
            descLower.contains("gift card") || descLower.contains("amazon") || descLower.contains("itunes") || descLower.contains("steam card") || descLower.contains("razer") || descLower.contains("payout") -> "Gift Cards"
            descLower.contains("reward") || descLower.contains("cashback") || descLower.contains("bonus") || descLower.contains("welcome") || descLower.contains("signup") -> "Rewards"
            descLower.contains("shopping") || descLower.contains("store") || descLower.contains("mall") || descLower.contains("jumia") || descLower.contains("konga") || descLower.contains("amazon order") || descLower.contains("purchase") -> "Shopping"
            type == "BILL" -> "Utilities"
            type == "REWARD" -> "Rewards"
            type == "GIFT_CARD" -> "Gift Cards"
            type == "EXCHANGE" -> "Investment"
            else -> "Others"
        }
    }

    // Method to allow user correction (learning loop)
    fun updateTransactionCategory(txId: Long, newCategory: String) {
        viewModelScope.launch(Dispatchers.IO) {
            val txList = transactions.value
            val found = txList.find { it.id == txId }
            if (found != null) {
                repository.insertTransaction(found.copy(category = newCategory))
            }
        }
    }

    // 2. Real-Time Market Data Feed Integration
    fun refreshMarketRates(onComplete: (Boolean) -> Unit = {}) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                // Fetch live foreign exchange rates from open.er-api.com
                val fxResponse = com.example.network.MarketDataClient.fxService.getUsdRates()
                val ngnPerUsd = requireNotNull(fxResponse.rates["NGN"])

                // Fetch live crypto spot prices from Coinbase
                val btcUsd = com.example.network.MarketDataClient.coinbaseService.getSpotPrice("BTC-USD").data.amount.toDouble()
                val ethUsd = com.example.network.MarketDataClient.coinbaseService.getSpotPrice("ETH-USD").data.amount.toDouble()

                // Update standard wallet rates in database
                val currentWallets = repository.wallets.first()
                val updatedWallets = currentWallets.map { wallet ->
                    when (wallet.currencyCode) {
                        "USD" -> wallet.copy(rateToNgn = ngnPerUsd)
                        "GBP" -> {
                            val gbpPerUsd = requireNotNull(fxResponse.rates["GBP"])
                            wallet.copy(rateToNgn = ngnPerUsd / gbpPerUsd)
                        }
                        "EUR" -> {
                            val eurPerUsd = requireNotNull(fxResponse.rates["EUR"])
                            wallet.copy(rateToNgn = ngnPerUsd / eurPerUsd)
                        }
                        "BTC" -> wallet.copy(rateToNgn = btcUsd * ngnPerUsd)
                        "ETH" -> wallet.copy(rateToNgn = ethUsd * ngnPerUsd)
                        "USDT" -> wallet.copy(rateToNgn = ngnPerUsd) // USDT pegged to USD
                        else -> wallet
                    }
                }
                require(updatedWallets.all { DemoSafety.validAmount(it.rateToNgn) })
                db.withTransaction {
                    updatedWallets.forEach { db.apexDao().updateWalletRate(it.currencyCode, it.rateToNgn) }
                }
                withContext(Dispatchers.Main) { onComplete(true) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                withContext(Dispatchers.Main) { onComplete(false) }
            }
        }
    }

    private suspend fun initDefaultData() {
        val currentUser = repository.getUserAccountDirect()
        if (currentUser == null) {
            // Setup default user
            repository.insertUserAccount(UserAccount())

            // Setup default wallets
            val initialWallets = listOf(
                WalletEntity("NGN", "Nigerian Naira", "₦", 750000.0, false, 1.0),
                WalletEntity("USD", "US Dollar", "$", 1500.0, false, 1500.0),
                WalletEntity("GBP", "British Pound", "£", 0.0, false, 1900.0),
                WalletEntity("EUR", "Euro", "€", 0.0, false, 1650.0),
                WalletEntity("BTC", "Bitcoin", "₿", 0.045, true, 97500000.0),
                WalletEntity("USDT", "Tether Stablecoin", "₮", 250.0, true, 1500.0),
                WalletEntity("ETH", "Ethereum", "Ξ", 0.25, true, 4800000.0)
            )
            repository.insertWallets(initialWallets)

            // Setup default transactions for visual texture
            val sampleTxs = listOf(
                TransactionEntity(description = "Welcome Sign-up Reward", amount = 1000.0, currency = "NGN", type = "REWARD", category = "Rewards"),
                TransactionEntity(description = "Airtime Purchase (MTN)", amount = 2000.0, currency = "NGN", type = "BILL", category = "Utilities"),
                TransactionEntity(description = "Received from SwiftTransfer", amount = 350.0, currency = "USD", type = "RECEIVE", category = "Others"),
                TransactionEntity(description = "Sold Amazon Gift Card", amount = 45000.0, currency = "NGN", type = "GIFT_CARD", category = "Gift Cards")
            )
            for (tx in sampleTxs) {
                repository.insertTransaction(tx)
            }


        }
    }

    private fun ledgerOperation(onResult: (Boolean, String) -> Unit, operation: suspend () -> Pair<Boolean, String>) {
        viewModelScope.launch {
            if (_isAccountFrozen.value) {
                onResult(false, "Demo account is frozen.")
                return@launch
            }
            val result = try {
                db.withTransaction { operation() }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                false to "Demo transaction failed; no partial changes were committed."
            }
            onResult(result.first, result.second)
        }
    }

    // Interactive Transaction Operations
    fun sendMoney(amount: Double, recipient: String, currencyCode: String, onResult: (Boolean, String) -> Unit) {
        if (!DemoSafety.validAmount(amount) || recipient.isBlank()) {
            onResult(false, "Invalid demo transaction input.")
            return
        }
        ledgerOperation(onResult) {
            val wallet = repository.getWalletDirect(currencyCode)
            if (wallet == null) {
                return@ledgerOperation false to "Wallet not found"
            }
            if (!DemoSafety.canDebit(wallet.balance, amount)) {
                return@ledgerOperation false to "Insufficient balance in $currencyCode Wallet"
            }

            // Deduct sender balance
            val updatedWallet = wallet.copy(balance = wallet.balance - amount)
            repository.insertWallet(updatedWallet)

            val desc = "Demo transfer"
            // Create Transaction record
            repository.insertTransaction(
                TransactionEntity(
                    description = desc,
                    amount = amount,
                    currency = currencyCode,
                    type = "SEND",
                    category = autoCategorize(desc, "SEND")
                )
            )

            // Award Loyalty Points for activity (10 points)
            val user = requireNotNull(repository.getUserAccountDirect())
            repository.insertUserAccount(user.copy(points = user.points + 10))

            true to "Successfully sent $currencyCode $amount (simulation)"
        }
    }

    fun sendMoneyAdvanced(
        amount: Double,
        fee: Double = 0.0,
        currencyCode: String,
        customDescription: String,
        category: String = "SEND",
        onResult: (Boolean, String) -> Unit
    ) {
        if (!DemoSafety.validAmount(amount) || !DemoSafety.validFee(fee) || !DemoSafety.validAmount(amount + fee)) {
            onResult(false, "Invalid demo amount or fee.")
            return
        }
        ledgerOperation(onResult) {
            val wallet = repository.getWalletDirect(currencyCode)
            if (wallet == null) {
                return@ledgerOperation false to "Wallet not found for $currencyCode"
            }
            val totalDeduction = amount + fee
            if (!DemoSafety.canDebit(wallet.balance, totalDeduction)) {
                val symbol = wallet.currencySymbol
                return@ledgerOperation false to "Insufficient balance in $currencyCode Wallet. Total needed including fees: $symbol${String.format("%,.2f", totalDeduction)}"
            }

            // Deduct sender balance
            val updatedWallet = wallet.copy(balance = wallet.balance - totalDeduction)
            repository.insertWallet(updatedWallet)

            // Create Transaction record
            repository.insertTransaction(
                TransactionEntity(
                    description = "Demo transfer",
                    amount = amount,
                    currency = currencyCode,
                    type = "SEND",
                    category = autoCategorize("Demo transfer", "SEND")
                )
            )

            if (fee > 0.0) {
                repository.insertTransaction(TransactionEntity(description = "Demo transfer fee", amount = fee, currency = currencyCode, type = "BILL", category = "Fees"))
            }

            // Award Loyalty Points for activity (15 points)
            val user = requireNotNull(repository.getUserAccountDirect())
            repository.insertUserAccount(user.copy(points = user.points + 15))

            true to "Demo transfer recorded."
        }
    }

    fun depositMoney(amount: Double, currencyCode: String, onResult: (Boolean, String) -> Unit = { _, _ -> }) {
        if (!DemoSafety.validAmount(amount)) { onResult(false, "Invalid demo amount"); return }
        ledgerOperation(onResult) {
            val wallet = repository.getWalletDirect(currencyCode)
            if (wallet == null || !DemoSafety.canCredit(wallet.balance, amount)) {
                return@ledgerOperation false to "Invalid demo deposit."
            }
            repository.insertWallet(wallet.copy(balance = wallet.balance + amount))
            repository.insertTransaction(TransactionEntity(description = "Synthetic wallet funding", amount = amount,
                currency = currencyCode, type = "RECEIVE", category = "Demo"))
            true to "Demo deposit recorded."
        }
    }

    fun buyCrypto(ngnAmount: Double, cryptoCode: String, onResult: (Boolean, String) -> Unit) {
        if (!DemoSafety.validAmount(ngnAmount)) {
            onResult(false, "Invalid demo transaction input.")
            return
        }
        ledgerOperation(onResult) {
            val ngnWallet = repository.getWalletDirect("NGN")
            val cryptoWallet = repository.getWalletDirect(cryptoCode)

            if (ngnWallet == null || cryptoWallet == null) {
                return@ledgerOperation false to "Wallets configuration error"
            }
            if (!DemoSafety.canDebit(ngnWallet.balance, ngnAmount)) {
                return@ledgerOperation false to "Insufficient NGN balance"
            }

            // Calculate crypto amount
            val rate = cryptoWallet.rateToNgn
            if (!DemoSafety.validAmount(rate) || !cryptoWallet.isCrypto) {
                return@ledgerOperation false to "Invalid demo exchange rate or asset."
            }
            val cryptoAmount = ngnAmount / rate
            if (!DemoSafety.validAmount(cryptoAmount) || !DemoSafety.canCredit(cryptoWallet.balance, cryptoAmount)) {
                return@ledgerOperation false to "Invalid demo conversion amount."
            }

            // Deduct NGN and credit Crypto
            repository.insertWallet(ngnWallet.copy(balance = ngnWallet.balance - ngnAmount))
            repository.insertWallet(cryptoWallet.copy(balance = cryptoWallet.balance + cryptoAmount))

            val desc = "Exchanged NGN for $cryptoCode"
            // Transaction log
            repository.insertTransaction(
                TransactionEntity(
                    description = desc,
                    amount = ngnAmount,
                    currency = "NGN",
                    type = "EXCHANGE",
                    category = autoCategorize(desc, "EXCHANGE")
                )
            )

            // Award loyalty points
            val user = requireNotNull(repository.getUserAccountDirect())
            repository.insertUserAccount(user.copy(points = user.points + 15))

            true to "Successfully purchased $cryptoCode ${String.format("%.6f", cryptoAmount)}"
        }
    }

    fun sellCrypto(cryptoAmount: Double, cryptoCode: String, onResult: (Boolean, String) -> Unit) {
        if (!DemoSafety.validAmount(cryptoAmount)) {
            onResult(false, "Invalid demo transaction input.")
            return
        }
        ledgerOperation(onResult) {
            val ngnWallet = repository.getWalletDirect("NGN")
            val cryptoWallet = repository.getWalletDirect(cryptoCode)

            if (ngnWallet == null || cryptoWallet == null) {
                return@ledgerOperation false to "Wallets configuration error"
            }
            if (!DemoSafety.canDebit(cryptoWallet.balance, cryptoAmount)) {
                return@ledgerOperation false to "Insufficient $cryptoCode balance"
            }

            // Calculate NGN payout
            val rate = cryptoWallet.rateToNgn
            if (!DemoSafety.validAmount(rate) || !cryptoWallet.isCrypto) {
                return@ledgerOperation false to "Invalid demo exchange rate or asset."
            }
            val ngnPayout = cryptoAmount * rate
            if (!DemoSafety.validAmount(ngnPayout) || !DemoSafety.canCredit(ngnWallet.balance, ngnPayout)) {
                return@ledgerOperation false to "Invalid demo conversion amount."
            }

            // Deduct crypto, credit NGN
            repository.insertWallet(cryptoWallet.copy(balance = cryptoWallet.balance - cryptoAmount))
            repository.insertWallet(ngnWallet.copy(balance = ngnWallet.balance + ngnPayout))

            val desc = "Exchanged $cryptoCode for NGN"
            // Transaction log
            repository.insertTransaction(
                TransactionEntity(
                    description = desc,
                    amount = ngnPayout,
                    currency = "NGN",
                    type = "EXCHANGE",
                    category = autoCategorize(desc, "EXCHANGE")
                )
            )

            // Award loyalty points
            val user = requireNotNull(repository.getUserAccountDirect())
            repository.insertUserAccount(user.copy(points = user.points + 15))

            true to "Successfully sold $cryptoCode and received NGN ${String.format("%.2f", ngnPayout)}"
        }
    }

    fun payBill(billName: String, amount: Double, category: String, onResult: (Boolean, String) -> Unit) {
        if (!DemoSafety.validAmount(amount)) {
            onResult(false, "Invalid demo transaction input.")
            return
        }
        ledgerOperation(onResult) {
            val ngnWallet = repository.getWalletDirect("NGN")
            if (ngnWallet == null || !DemoSafety.canDebit(ngnWallet.balance, amount)) {
                return@ledgerOperation false to "Insufficient Naira balance to complete payment"
            }

            // Deduct Naira
            repository.insertWallet(ngnWallet.copy(balance = ngnWallet.balance - amount))

            val desc = "Demo bill payment"
            // Log Transaction
            repository.insertTransaction(
                TransactionEntity(
                    description = desc,
                    amount = amount,
                    currency = "NGN",
                    type = "BILL",
                    category = autoCategorize(desc, "BILL")
                )
            )

            // Award Points & Gamified cashback
            val user = requireNotNull(repository.getUserAccountDirect())
            repository.insertUserAccount(user.copy(points = user.points + 12))

            true to "Bill payment of ₦$amount completed successfully!"
        }
    }

    fun purchaseAirtime(phone: String, amount: Double, provider: String, onResult: (Boolean, String) -> Unit) {
        if (!DemoSafety.validAmount(amount)) {
            onResult(false, "Invalid demo transaction input.")
            return
        }
        ledgerOperation(onResult) {
            val ngnWallet = repository.getWalletDirect("NGN")
            if (ngnWallet == null || !DemoSafety.canDebit(ngnWallet.balance, amount)) {
                return@ledgerOperation false to "Insufficient balance to purchase airtime"
            }

            val desc = "Airtime Recharge (demo provider)"
            repository.insertTransaction(
                TransactionEntity(
                    description = desc,
                    amount = amount,
                    currency = "NGN",
                    type = "BILL",
                    category = autoCategorize(desc, "BILL")
                )
            )

            // Cashback reward (3%)
            val cashback = amount * 0.03
            repository.insertWallet(ngnWallet.copy(balance = ngnWallet.balance - amount + cashback))
            repository.insertTransaction(TransactionEntity(description = "Demo airtime cashback", amount = cashback, currency = "NGN", type = "REWARD", category = "Rewards"))

            // Award Points
            val user = requireNotNull(repository.getUserAccountDirect())
            repository.insertUserAccount(user.copy(points = user.points + 8))

            true to "Airtime recharge of ₦$amount successful! 3% cashback credited."
        }
    }

    fun resetAllData() {
        viewModelScope.launch(Dispatchers.IO) {
            db.withTransaction {
                db.apexDao().clearAllTransactions()
                db.apexDao().clearAllGiftCards()
                db.apexDao().clearAllWallets()
                db.apexDao().clearAllUsers()
                repository.clearChatHistory()
                initDefaultData()
            }
        }
    }


}

