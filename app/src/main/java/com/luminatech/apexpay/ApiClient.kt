/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

package com.luminatech.apexpay

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.TimeUnit

class ApiClient(
    private val baseUrl: String,
    private val tokenProvider: () -> String?,
) {
    private val jsonType = "application/json; charset=utf-8".toMediaType()
    private val http = OkHttpClient.Builder()
        .callTimeout(20, TimeUnit.SECONDS)
        .build()

    fun login(handle: String, password: String): JSONObject =
        post("/api/v1/auth/login", JSONObject().put("handle", handle).put("password", password), auth = false)

    fun register(handle: String, password: String, displayName: String): JSONObject =
        post(
            "/api/v1/auth/register",
            JSONObject().put("handle", handle).put("password", password).put("display_name", displayName),
            auth = false,
        )

    fun refresh(refreshToken: String): JSONObject =
        post("/api/v1/auth/refresh", JSONObject().put("refresh_token", refreshToken), auth = false)

    fun me(): JSONObject = get("/api/v1/me")
    fun wallets(): JSONObject = get("/api/v1/wallets")
    fun transactions(): JSONObject = get("/api/v1/transactions")
    fun features(): JSONObject = get("/api/v1/features")
    fun quote(from: String, to: String, amountMinor: Long): JSONObject =
        get("/api/v1/quotes?from=$from&to=$to&amount_minor=$amountMinor")

    fun fund(currency: String, amountMinor: Long): JSONObject =
        post(
            "/api/v1/sandbox/fund",
            JSONObject()
                .put("currency", currency)
                .put("amount_minor", amountMinor)
                .put("idempotency_key", UUID.randomUUID().toString()),
        )

    fun transfer(toHandle: String, currency: String, amountMinor: Long): JSONObject =
        post(
            "/api/v1/transfers",
            JSONObject()
                .put("to_handle", toHandle)
                .put("currency", currency)
                .put("amount_minor", amountMinor)
                .put("idempotency_key", UUID.randomUUID().toString()),
        )

    fun swap(from: String, to: String, amountMinor: Long): JSONObject =
        post(
            "/api/v1/swaps",
            JSONObject()
                .put("from", from)
                .put("to", to)
                .put("amount_minor", amountMinor)
                .put("idempotency_key", UUID.randomUUID().toString()),
        )

    fun statement(): String {
        val request = authorized(Request.Builder().url(baseUrl.trimEnd('/') + "/api/v1/statements").get())
        http.newCall(request.build()).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw ApiException(response.code, body)
            return body
        }
    }

    private fun get(path: String): JSONObject {
        val request = authorized(Request.Builder().url(baseUrl.trimEnd('/') + path).get())
        return execute(request.build())
    }

    private fun post(path: String, body: JSONObject, auth: Boolean = true): JSONObject {
        val builder = Request.Builder()
            .url(baseUrl.trimEnd('/') + path)
            .post(body.toString().toRequestBody(jsonType))
        val request = if (auth) authorized(builder) else builder
        return execute(request.build())
    }

    private fun authorized(builder: Request.Builder): Request.Builder {
        val token = tokenProvider()
        if (!token.isNullOrBlank()) builder.header("Authorization", "Bearer $token")
        return builder
    }

    private fun execute(request: Request): JSONObject {
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            val json = if (text.isBlank()) JSONObject() else JSONObject(text)
            if (!response.isSuccessful) {
                throw ApiException(response.code, json.optString("error", "Request failed"))
            }
            return json
        }
    }
}

class ApiException(val status: Int, message: String) : RuntimeException(message)
