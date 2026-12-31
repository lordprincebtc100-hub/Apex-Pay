/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

package com.luminatech.apexpay.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.luminatech.apexpay.ApiClient
import com.luminatech.apexpay.Money
import com.luminatech.apexpay.SessionStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

@Composable
fun ApexApp(
    store: SessionStore,
    signedIn: Boolean,
    onSignedIn: () -> Unit,
    onSignedOut: () -> Unit,
) {
    if (!signedIn) {
        LoginScreen(store = store, onSignedIn = onSignedIn)
    } else {
        WalletScreen(store = store, onSignedOut = onSignedOut)
    }
}

@Composable
private fun LoginScreen(store: SessionStore, onSignedIn: () -> Unit) {
    var baseUrl by remember { mutableStateOf(store.baseUrl) }
    var handle by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("Alice Demo") }
    var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp).verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text("Apex Pay", style = MaterialTheme.typography.headlineMedium)
        Text("A Lumina Tech sandbox client. Sign in with a sandbox handle.")
        OutlinedTextField(baseUrl, { baseUrl = it }, label = { Text("API base URL") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(handle, { handle = it }, label = { Text("Handle") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(
            password,
            { password = it },
            label = { Text("Password") },
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(displayName, { displayName = it }, label = { Text("Display name") }, modifier = Modifier.fillMaxWidth())
        if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error)
        Button(onClick = {
            scope.launch {
                error = runCatching {
                    store.baseUrl = baseUrl
                    val api = ApiClient(store.baseUrl) { store.accessToken }
                    val result = withContext(Dispatchers.IO) { api.login(handle, password) }
                    store.accessToken = result.getString("token")
                    store.refreshToken = result.getString("refresh_token")
                    onSignedIn()
                }.exceptionOrNull()?.message.orEmpty()
            }
        }) { Text("Sign in") }
        TextButton(onClick = {
            scope.launch {
                error = runCatching {
                    store.baseUrl = baseUrl
                    val api = ApiClient(store.baseUrl) { store.accessToken }
                    val result = withContext(Dispatchers.IO) { api.register(handle, password, displayName) }
                    store.accessToken = result.getString("token")
                    store.refreshToken = result.getString("refresh_token")
                    onSignedIn()
                }.exceptionOrNull()?.message.orEmpty()
            }
        }) { Text("Create sandbox account") }
        Text("Create a sandbox handle or sign in. Test money only. Payouts are not available.")
    }
}

@Composable
private fun WalletScreen(store: SessionStore, onSignedOut: () -> Unit) {
    var status by remember { mutableStateOf("Loading…") }
    var wallets by remember { mutableStateOf(listOf<Pair<String, Long>>()) }
    var activity by remember { mutableStateOf(listOf<String>()) }
    var amount by remember { mutableStateOf("10.00") }
    var recipient by remember { mutableStateOf("bob") }
    val scope = rememberCoroutineScope()
    val api = remember { ApiClient(store.baseUrl) { store.accessToken } }

    fun reload() {
        scope.launch {
            runCatching {
                val walletJson = withContext(Dispatchers.IO) { api.wallets() }
                val txJson = withContext(Dispatchers.IO) { api.transactions() }
                val walletArray = walletJson.getJSONArray("wallets")
                wallets = (0 until walletArray.length()).map { index ->
                    val item = walletArray.getJSONObject(index)
                    item.getString("currency") to item.getLong("balance_minor")
                }
                val txArray = txJson.getJSONArray("transactions")
                activity = (0 until txArray.length()).map { index ->
                    val item = txArray.getJSONObject(index)
                    "${item.getString("kind")} ${Money.format(item.getLong("amount_minor"), item.getString("currency"))}"
                }
                status = "Balances come from the server ledger."
            }.onFailure {
                status = it.message ?: "Could not load wallet"
            }
        }
    }

    LaunchedEffect(Unit) { reload() }

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp).verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Sandbox wallet", style = MaterialTheme.typography.headlineSmall)
            TextButton(onClick = onSignedOut) { Text("Sign out") }
        }
        Text(status)
        wallets.forEach { (currency, minor) ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Text(Money.format(minor, currency), modifier = Modifier.padding(16.dp))
            }
        }
        OutlinedTextField(amount, { amount = it }, label = { Text("Amount") }, modifier = Modifier.fillMaxWidth())
        Button(onClick = {
            scope.launch {
                status = runCatching {
                    withContext(Dispatchers.IO) { api.fund("GBP", Money.parseMajorToMinor(amount)) }
                    reload()
                    "Test funds added."
                }.exceptionOrNull()?.message ?: "Test funds added."
            }
        }) { Text("Add GBP test funds") }
        OutlinedTextField(recipient, { recipient = it }, label = { Text("Recipient handle") }, modifier = Modifier.fillMaxWidth())
        Button(onClick = {
            scope.launch {
                status = runCatching {
                    withContext(Dispatchers.IO) { api.transfer(recipient, "GBP", Money.parseMajorToMinor(amount)) }
                    reload()
                    "Sandbox transfer posted."
                }.exceptionOrNull()?.message ?: "Sandbox transfer posted."
            }
        }) { Text("Send GBP") }
        Spacer(Modifier.height(8.dp))
        Text("Activity", style = MaterialTheme.typography.titleMedium)
        activity.take(20).forEach { Text(it) }
        Text("Loans, BNPL, CBDC, DeFi, cheques, gift cards and live KYC: not available.")
    }
}
