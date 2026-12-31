package com.luminatech.apexpay.network

import com.luminatech.apexpay.BuildConfig
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.TimeUnit

class ApexApi(
    private val tokenProvider: () -> String?,
    private val baseUrl: String = BuildConfig.API_BASE_URL,
) {
    private val client = OkHttpClient.Builder()
        .callTimeout(20, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    fun claim(code: String): String {
        val body = JSONObject().put("code", code).put("label", "android")
        val json = request("POST", "/api/devices/claim", body, auth = false)
        return json.getString("token")
    }

    fun me(): MeDto {
        val json = request("GET", "/api/me")
        val account = json.getJSONObject("account")
        return MeDto(
            banner = json.getString("banner"),
            account = AccountDto(
                handle = account.getString("handle"),
                displayName = account.getString("displayName"),
                onboarded = account.getBoolean("onboarded"),
            ),
            wallets = parseWallets(json.getJSONArray("wallets")),
        )
    }

    fun onboard(displayName: String, handle: String) {
        request(
            "POST",
            "/api/onboarding",
            JSONObject().put("displayName", displayName).put("handle", handle),
        )
    }

    fun fund(currency: String, amount: String) {
        request(
            "POST",
            "/api/sandbox/fund",
            JSONObject().put("currency", currency).put("amount", amount),
            idempotent = true,
        )
    }

    fun send(toHandle: String, currency: String, amount: String) {
        request(
            "POST",
            "/api/transfers",
            JSONObject().put("toHandle", toHandle).put("currency", currency).put("amount", amount),
            idempotent = true,
        )
    }

    fun receive(fromHandle: String, currency: String, amount: String) {
        request(
            "POST",
            "/api/sandbox/receive",
            JSONObject().put("fromHandle", fromHandle).put("currency", currency).put("amount", amount),
            idempotent = true,
        )
    }

    fun activity(): List<ActivityDto> {
        val json = request("GET", "/api/activity")
        val rows = json.getJSONArray("activity")
        return buildList {
            for (i in 0 until rows.length()) {
                val row = rows.getJSONObject(i)
                add(
                    ActivityDto(
                        id = row.getString("id"),
                        type = row.getString("type"),
                        description = row.getString("description"),
                        createdAt = row.getString("createdAt"),
                        currency = row.getString("currency"),
                        display = row.getString("display"),
                    ),
                )
            }
        }
    }

    fun quotes(): JSONObject = request("GET", "/api/quotes")

    fun statementCsv(): String {
        val builder = Request.Builder().url(baseUrl.trimEnd('/') + "/api/statements")
        tokenProvider()?.let { builder.header("Authorization", "Bearer $it") }
        client.newCall(builder.build()).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw ApiException(parseMessage(text))
            return text
        }
    }

    private fun parseWallets(rows: JSONArray): List<WalletDto> = buildList {
        for (i in 0 until rows.length()) {
            val row = rows.getJSONObject(i)
            add(
                WalletDto(
                    currency = row.getString("currency"),
                    name = row.getString("name"),
                    symbol = row.getString("symbol"),
                    amountMinor = row.getString("amountMinor"),
                    display = row.getString("display"),
                ),
            )
        }
    }

    private fun request(
        method: String,
        path: String,
        body: JSONObject? = null,
        auth: Boolean = true,
        idempotent: Boolean = false,
    ): JSONObject {
        val builder = Request.Builder().url(baseUrl.trimEnd('/') + path)
        if (auth) tokenProvider()?.let { builder.header("Authorization", "Bearer $it") }
        if (idempotent) builder.header("Idempotency-Key", UUID.randomUUID().toString())
        if (method == "GET") {
            builder.get()
        } else {
            builder.method(method, (body ?: JSONObject()).toString().toRequestBody(jsonType))
        }
        client.newCall(builder.build()).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw ApiException(parseMessage(text))
            return if (text.isBlank()) JSONObject() else JSONObject(text)
        }
    }

    private fun parseMessage(text: String): String = try {
        JSONObject(text).optString("message").ifBlank { "Request failed" }
    } catch (_: Exception) {
        "Request failed"
    }
}

class ApiException(message: String) : RuntimeException(message)
