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

    // Biometric & Session Persistence State
    private val sharedPrefs = application.getSharedPreferences("apex_pay_prefs", Context.MODE_PRIVATE)

    private val _isBiometricAuthenticated = MutableStateFlow(false)
    val isBiometricAuthenticated: StateFlow<Boolean> = _isBiometricAuthenticated.asStateFlow()

    private val _sessionPersistenceEnabled = MutableStateFlow(sharedPrefs.getBoolean("session_persistence", false))
    val sessionPersistenceEnabled: StateFlow<Boolean> = _sessionPersistenceEnabled.asStateFlow()

    private val _isDarkMode = MutableStateFlow(sharedPrefs.getBoolean("dark_mode_enabled", false))
    val isDarkMode: StateFlow<Boolean> = _isDarkMode.asStateFlow()

    private val _isAppBlurred = MutableStateFlow(false)
    val isAppBlurred: StateFlow<Boolean> = _isAppBlurred.asStateFlow()

    private val _screenBlurEnabled = MutableStateFlow(sharedPrefs.getBoolean("security_screen_blur", true))
    val screenBlurEnabled: StateFlow<Boolean> = _screenBlurEnabled.asStateFlow()

    init {
        val persistenceEnabled = sharedPrefs.getBoolean("session_persistence", false)
        val wasAuthenticated = sharedPrefs.getBoolean("was_authenticated", false)
        if (persistenceEnabled && wasAuthenticated) {
            _isBiometricAuthenticated.value = true
        }
    }

    fun setSessionPersistence(enabled: Boolean) {
        _sessionPersistenceEnabled.value = enabled
        sharedPrefs.edit().putBoolean("session_persistence", enabled).apply()
        if (!enabled) {
            sharedPrefs.edit().putBoolean("was_authenticated", false).apply()
        }
    }

    fun authenticateBiometrics() {
        _isBiometricAuthenticated.value = true
        _isAppBlurred.value = false
        if (_sessionPersistenceEnabled.value) {
            sharedPrefs.edit().putBoolean("was_authenticated", true).apply()
        }
    }

    fun lockApp() {
        _isBiometricAuthenticated.value = false
        sharedPrefs.edit().putBoolean("was_authenticated", false).apply()
    }

    fun setAppBlurred(blurred: Boolean) {
        if (_screenBlurEnabled.value) {
            _isAppBlurred.value = blurred
        }
    }

    fun setScreenBlurEnabled(enabled: Boolean) {
        _screenBlurEnabled.value = enabled
        sharedPrefs.edit().putBoolean("security_screen_blur", enabled).apply()
        if (!enabled) {
            _isAppBlurred.value = false
        }
    }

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

    // Fintech Security and Compliance Toggles
    private val _mfaSmsEnabled = MutableStateFlow(sharedPrefs.getBoolean("security_mfa_sms", true))
    val mfaSmsEnabled: StateFlow<Boolean> = _mfaSmsEnabled.asStateFlow()

    private val _mfaAuthAppEnabled = MutableStateFlow(sharedPrefs.getBoolean("security_mfa_auth", true))
    val mfaAuthAppEnabled: StateFlow<Boolean> = _mfaAuthAppEnabled.asStateFlow()

    private val _aes256EncryptionEnabled = MutableStateFlow(sharedPrefs.getBoolean("security_aes_db", true))
    val aes256EncryptionEnabled: StateFlow<Boolean> = _aes256EncryptionEnabled.asStateFlow()

    private val _fieldLevelEncryptionEnabled = MutableStateFlow(sharedPrefs.getBoolean("security_field_enc", true))
    val fieldLevelEncryptionEnabled: StateFlow<Boolean> = _fieldLevelEncryptionEnabled.asStateFlow()

    private val _apiRateLimitingEnabled = MutableStateFlow(sharedPrefs.getBoolean("security_api_limit", true))
    val apiRateLimitingEnabled: StateFlow<Boolean> = _apiRateLimitingEnabled.asStateFlow()

    private val _globalAvailabilityEnabled = MutableStateFlow(sharedPrefs.getBoolean("security_global_jurisdictions", true))
    val globalAvailabilityEnabled: StateFlow<Boolean> = _globalAvailabilityEnabled.asStateFlow()

    fun setMfaSms(enabled: Boolean) {
        _mfaSmsEnabled.value = enabled
        sharedPrefs.edit().putBoolean("security_mfa_sms", enabled).apply()
    }

    fun setMfaAuthApp(enabled: Boolean) {
        _mfaAuthAppEnabled.value = enabled
        sharedPrefs.edit().putBoolean("security_mfa_auth", enabled).apply()
    }

    fun setAes256Encryption(enabled: Boolean) {
        _aes256EncryptionEnabled.value = enabled
        sharedPrefs.edit().putBoolean("security_aes_db", enabled).apply()
    }

    fun setFieldLevelEncryption(enabled: Boolean) {
        _fieldLevelEncryptionEnabled.value = enabled
        sharedPrefs.edit().putBoolean("security_field_enc", enabled).apply()
    }

    fun setApiRateLimiting(enabled: Boolean) {
        _apiRateLimitingEnabled.value = enabled
        sharedPrefs.edit().putBoolean("security_api_limit", enabled).apply()
    }

    fun setGlobalAvailability(enabled: Boolean) {
        _globalAvailabilityEnabled.value = enabled
        sharedPrefs.edit().putBoolean("security_global_jurisdictions", enabled).apply()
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
                canvas.drawText("Official Transaction Receipt", 40f, 95f, Paint().apply {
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

                drawField("Receipt Reference:", "APX-TXN-${tx.id}-${System.currentTimeMillis() % 100000}")
                drawField("Description:", tx.description)
                drawField("Transaction Type:", tx.type)
                drawField("Amount:", "${tx.currency} ${String.format("%,.2f", tx.amount)}")
                drawField("AI Category:", tx.category)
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

    // Admin & Financial Projection States (Local Memory State)
    private val _selectedScenarioName = MutableStateFlow("Base (Realistic)")
    val selectedScenarioName: StateFlow<String> = _selectedScenarioName.asStateFlow()

    private val _simulatedActualMonthlyRevenue = MutableStateFlow(540000.0) // Defaults above target
    val simulatedActualMonthlyRevenue: StateFlow<Double> = _simulatedActualMonthlyRevenue.asStateFlow()

    // Gemini AI Processing States
    private val _aiTypingState = MutableStateFlow<AiTypingState>(AiTypingState.Idle)
    val aiTypingState: StateFlow<AiTypingState> = _aiTypingState.asStateFlow()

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

    // 3. Multi-Step KYC Onboarding Flow & Form Validation
    fun nextKycStep() {
        viewModelScope.launch(Dispatchers.IO) {
            db.withTransaction {
            val user = repository.getUserAccountDirect() ?: return@withTransaction
            if (user.kycStep < 3) {
                repository.insertUserAccount(user.copy(kycStep = user.kycStep + 1))
            }
            }
        }
    }

    fun prevKycStep() {
        viewModelScope.launch(Dispatchers.IO) {
            db.withTransaction {
            val user = repository.getUserAccountDirect() ?: return@withTransaction
            if (user.kycStep > 0) {
                repository.insertUserAccount(user.copy(kycStep = user.kycStep - 1))
            }
            }
        }
    }

    fun updateKycPersonalDetails(fullName: String, bvn: String) {
        viewModelScope.launch {
            db.withTransaction {
            val user = repository.getUserAccountDirect() ?: return@withTransaction
            repository.insertUserAccount(user.copy(fullName = "", bvn = "", kycStep = 1))
            }
        }
    }

    fun updateKycDocumentDetails(idType: String, idNumber: String, docFileName: String) {
        viewModelScope.launch {
            db.withTransaction {
            val user = repository.getUserAccountDirect() ?: return@withTransaction
            repository.insertUserAccount(user.copy(idType = "", idNumber = "",
                docUploaded = false, docFileName = "", kycStep = 2))
            }
        }
    }

    fun submitKycVerification() {
        viewModelScope.launch(Dispatchers.IO) {
            db.withTransaction {
            val user = repository.getUserAccountDirect() ?: return@withTransaction
            repository.insertUserAccount(user.copy(kycStep = 3, kycStatus = "Pending Review"))
            // Demo only: no identity verification provider or automatic approval.
            }
        }
    }

    fun resetKycOnboarding() {
        viewModelScope.launch(Dispatchers.IO) {
            db.withTransaction {
            val user = repository.getUserAccountDirect() ?: return@withTransaction
            repository.insertUserAccount(user.copy(
                kycStep = 0,
                kycStatus = "Unverified",
                fullName = "",
                bvn = "",
                idType = "",
                idNumber = "",
                docUploaded = false,
                docFileName = ""
            ))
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

            // Setup default chat greeting
            repository.insertChatMessage(
                ChatMessage(
                    sender = "AI",
                    text = "Welcome to Apex Pay, an offline demonstration using synthetic data. Do not enter real personal or financial information."
                )
            )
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

    fun depositMoney(amount: Double, currencyCode: String) {
        if (!DemoSafety.validAmount(amount)) return
        ledgerOperation({ _, _ -> }) {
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

    fun submitGiftCardTrade(cardName: String, faceValue: Double, code: String, rate: Double, onResult: (Boolean, String) -> Unit) {
        onResult(false, "Demo only: gift card verification and payouts are not connected. Never enter a real code.")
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

    fun upgradeKycStatus() {
        // No identity verification provider is connected.
    }

    fun selectSubscriptionTier(tier: String) {
        viewModelScope.launch(Dispatchers.IO) {
            db.withTransaction {
            val user = repository.getUserAccountDirect() ?: return@withTransaction
            repository.insertUserAccount(user.copy(tier = tier))
            }
        }
    }

    // Offline educational demonstration
    fun sendChatMessage(text: String) {
        if (text.isBlank()) return
        viewModelScope.launch(Dispatchers.IO) {
            // Offline demonstration only. Do not send or retain user-entered text.
            _aiTypingState.value = AiTypingState.Loading
            try {
                repository.insertChatMessage(ChatMessage(sender = "AI", text =
                    "Offline demo: budgeting and financial education only. " +
                    "Do not enter personal, banking or identity details. " +
                    "No live AI response or financial advice is provided."))
            } finally {
                _aiTypingState.value = AiTypingState.Idle
            }
        }
    }



    fun clearChat() {
        viewModelScope.launch(Dispatchers.IO) {
            repository.clearChatHistory()
            repository.insertChatMessage(
                ChatMessage(sender = "AI", text = "Demo chat history cleared.")
            )
        }
    }

    // Admin Dashboard simulated controllers
    fun selectScenario(name: String) {
        _selectedScenarioName.value = name
        val scenario = FinancialProjections.getScenarioByName(name)
        _simulatedActualMonthlyRevenue.value = scenario.totalMonthlyGrossRevenue
    }

    fun adjustSimulatedRevenue(amount: Double) {
        if (amount.isFinite() && amount >= 0.0) _simulatedActualMonthlyRevenue.value = amount
    }

    fun manualVerifyGiftCard(id: Long) {
        // No verification, admin payout or external settlement is connected.
    }

    // --- NEXT-GEN 2026 FINTECH CAPABILITIES ---
    // 1. AI & Autonomous Banking
    private val _aiLoanApplications = MutableStateFlow<List<AiLoanApplication>>(emptyList())
    val aiLoanApplications: StateFlow<List<AiLoanApplication>> = _aiLoanApplications.asStateFlow()

    private val _aiPortfolioRebalanceEnabled = MutableStateFlow(true)
    val aiPortfolioRebalanceEnabled: StateFlow<Boolean> = _aiPortfolioRebalanceEnabled.asStateFlow()

    fun toggleAiPortfolioRebalance(enabled: Boolean) {
        _aiPortfolioRebalanceEnabled.value = enabled
    }

    fun applyForAiLoan(purpose: String, amount: Double, currency: String, onResult: (Boolean, String) -> Unit) {
        if (!DemoSafety.validAmount(amount)) {
            onResult(false, "Invalid demo amount.")
            return
        }
        onResult(false, "Demo only: no lender, underwriting model or loan payout is connected.")
    }

    // 2. Quantum-Secured Payments
    private val _quantumSecurityEnabled = MutableStateFlow(true)
    val quantumSecurityEnabled: StateFlow<Boolean> = _quantumSecurityEnabled.asStateFlow()

    private val _quantumSessionKey = MutableStateFlow("DEMO - no encryption key")
    val quantumSessionKey: StateFlow<String> = _quantumSessionKey.asStateFlow()

    fun toggleQuantumSecurity(enabled: Boolean) {
        _quantumSecurityEnabled.value = enabled
    }

    fun rotateQuantumKeys() {
        _quantumSessionKey.value = "DEMO - no encryption key"
    }

    // 3. Central Bank Digital Currencies (CBDCs)
    private val _cbdcBalances = MutableStateFlow(
        mapOf(
            "eNaira" to 250000.0,
            "eUSD" to 1500.0,
            "eEUR" to 850.0,
            "eCNY" to 5000.0
        )
    )
    val cbdcBalances: StateFlow<Map<String, Double>> = _cbdcBalances.asStateFlow()

    fun mintOrTransferCbdc(cbdcType: String, amount: Double, isMint: Boolean, onResult: (String) -> Unit) {
        onResult("Demo only: no central bank ledger or settlement gateway is connected.")
    }

    // 4. Embedded Finance
    private val _embeddedActivePolicies = MutableStateFlow<List<EmbeddedPolicy>>(emptyList())
    val embeddedActivePolicies: StateFlow<List<EmbeddedPolicy>> = _embeddedActivePolicies.asStateFlow()

    fun activateEmbeddedBnpl(merchant: String, totalAmount: Double, onResult: (String) -> Unit) {
        onResult("Demo only: no lender or payment provider is connected.")
    }

    // 5. Biometric Authentication Suite
    private val _faceIdActive = MutableStateFlow(true)
    val faceIdActive: StateFlow<Boolean> = _faceIdActive.asStateFlow()

    private val _fingerprintActive = MutableStateFlow(true)
    val fingerprintActive: StateFlow<Boolean> = _fingerprintActive.asStateFlow()

    private val _voicePrintActive = MutableStateFlow(true)
    val voicePrintActive: StateFlow<Boolean> = _voicePrintActive.asStateFlow()

    fun toggleBiometricSetting(type: String, active: Boolean) {
        when (type) {
            "FACE" -> _faceIdActive.value = active
            "FINGER" -> _fingerprintActive.value = active
            "VOICE" -> _voicePrintActive.value = active
        }
    }

    // 6. Blockchain & DeFi Integration
    private val _deFiYieldPools = MutableStateFlow(
        listOf(
            DeFiPool("APEX-USDT LP", "14.2% APY", 1250.0, "₮", "Polygon L2 Protocol"),
            DeFiPool("Aave Collateral Lend", "8.5% APY", 0.15, "ETH", "Arbitrum One"),
            DeFiPool("Solana Liquid Staking", "11.8% APY", 0.0, "SOL", "Solana Network")
        )
    )
    val deFiYieldPools: StateFlow<List<DeFiPool>> = _deFiYieldPools.asStateFlow()

    fun stakeInDeFiPool(poolName: String, amount: Double, onResult: (String) -> Unit) {
        onResult("Demo only: no blockchain transaction or staking provider is connected.")
    }

    // 7. RegTech & Compliance Automation
    private val _regTechAmlScore = MutableStateFlow(0) // Not assessed
    val regTechAmlScore: StateFlow<Int> = _regTechAmlScore.asStateFlow()

    private val _pepSanctionCleared = MutableStateFlow(false)
    val pepSanctionCleared: StateFlow<Boolean> = _pepSanctionCleared.asStateFlow()

    fun runRegTechComplianceAudit(onComplete: (String) -> Unit) {
        viewModelScope.launch {
            _regTechAmlScore.value = 0
            _pepSanctionCleared.value = false
            onComplete("Demo only: no sanctions screening or AML assessment performed.")
        }
    }

    // 8. Mobile Check Deposit Functionality
    private val _checkDeposits = MutableStateFlow<List<CheckDeposit>>(emptyList())
    val checkDeposits: StateFlow<List<CheckDeposit>> = _checkDeposits.asStateFlow()

    fun processMobileCheckDeposit(
        checkNumber: String,
        routingNumber: String,
        accountNumber: String,
        issuingBank: String,
        amount: Double,
        currency: String,
        onResult: (Boolean, String) -> Unit
    ) {
        onResult(false, "Demo only: no check clearing or OCR service is connected.")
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

sealed class AiTypingState {
    object Idle : AiTypingState()
    object Loading : AiTypingState()
    data class Error(val message: String) : AiTypingState()
}
