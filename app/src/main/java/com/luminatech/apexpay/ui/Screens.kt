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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle

private val TABS = listOf("Home", "Send", "Receive", "Activity", "Quotes", "More")

@Composable
fun ApexApp(viewModel: ApexViewModel) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var tab by remember { mutableStateOf("Home") }
    Column(Modifier.fillMaxSize().padding(16.dp).verticalScroll(rememberScrollState())) {
        if (!state.paired) {
            PairScreen(state, viewModel::claim)
            return
        }
        val me = state.me
        if (me == null) {
            Text("Loading sandbox wallet…")
            state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            Button(onClick = viewModel::refresh) { Text("Retry") }
            return
        }
        if (!me.account.onboarded) {
            OnboardScreen(state, viewModel::onboard)
            return
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            TABS.forEach { item ->
                TextButton(onClick = { tab = item }) { Text(item) }
            }
        }
        state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        state.notice?.let { Text(it) }
        when (tab) {
            "Home" -> HomeScreen(state, viewModel)
            "Send" -> SendScreen(state, viewModel)
            "Receive" -> ReceiveScreen(state, viewModel)
            "Activity" -> ActivityScreen(state, viewModel)
            "Quotes" -> QuotesScreen(state)
            else -> MoreScreen(viewModel)
        }
    }
}

@Composable
private fun PairScreen(state: UiState, onClaim: (String) -> Unit) {
    var code by remember { mutableStateOf("") }
    Text("Pair this phone", style = MaterialTheme.typography.headlineSmall)
    Spacer(Modifier.height(8.dp))
    Text("Sign in on the web app, finish onboarding, then create a pairing code in Settings. The server checks the device session on every request.")
    Spacer(Modifier.height(12.dp))
    OutlinedTextField(code, { code = it }, label = { Text("Pairing code") }, modifier = Modifier.fillMaxWidth().testTag("pairing_code"))
    Spacer(Modifier.height(12.dp))
    Button(onClick = { onClaim(code) }, enabled = !state.loading, modifier = Modifier.testTag("claim_button")) {
        Text("Connect")
    }
    state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
}

@Composable
private fun OnboardScreen(state: UiState, onOnboard: (String, String) -> Unit) {
    var name by remember { mutableStateOf(state.me?.account?.displayName.orEmpty()) }
    var handle by remember { mutableStateOf("") }
    Text("Sandbox onboarding", style = MaterialTheme.typography.headlineSmall)
    Text("No identity documents are collected.")
    OutlinedTextField(name, { name = it }, label = { Text("Display name") }, modifier = Modifier.fillMaxWidth())
    OutlinedTextField(handle, { handle = it }, label = { Text("Handle") }, modifier = Modifier.fillMaxWidth())
    Button(onClick = { onOnboard(name, handle) }, enabled = !state.loading) { Text("Create sandbox account") }
}

@Composable
private fun HomeScreen(state: UiState, viewModel: ApexViewModel) {
    val me = state.me ?: return
    var amount by remember { mutableStateOf("1000") }
    Text("Hello, ${me.account.displayName}", style = MaterialTheme.typography.headlineSmall)
    Text("@${me.account.handle}")
    me.wallets.forEach { wallet ->
        Card(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
            Column(Modifier.padding(12.dp)) {
                Text(wallet.name)
                Text("${wallet.symbol}${wallet.display}", style = MaterialTheme.typography.titleLarge)
            }
        }
    }
    OutlinedTextField(amount, { amount = it }, label = { Text("NGN test funds") }, modifier = Modifier.fillMaxWidth().testTag("fund_amount"))
    Button(onClick = { viewModel.fund("NGN", amount) }, modifier = Modifier.testTag("fund_button")) { Text("Add test funds") }
}

@Composable
private fun SendScreen(state: UiState, viewModel: ApexViewModel) {
    var handle by remember { mutableStateOf("sandbox.ada") }
    var amount by remember { mutableStateOf("100") }
    Text("Send test funds", style = MaterialTheme.typography.headlineSmall)
    OutlinedTextField(handle, { handle = it }, label = { Text("Recipient handle") }, modifier = Modifier.fillMaxWidth())
    OutlinedTextField(amount, { amount = it }, label = { Text("NGN amount") }, modifier = Modifier.fillMaxWidth())
    Button(onClick = { viewModel.send(handle, "NGN", amount) }, enabled = !state.loading) { Text("Send") }
}

@Composable
private fun ReceiveScreen(state: UiState, viewModel: ApexViewModel) {
    var amount by remember { mutableStateOf("50") }
    Text("Receive test funds", style = MaterialTheme.typography.headlineSmall)
    Text("Simulated inbound transfer from sandbox.ada. No bank rail is connected.")
    OutlinedTextField(amount, { amount = it }, label = { Text("NGN amount") }, modifier = Modifier.fillMaxWidth())
    Button(onClick = { viewModel.receive("sandbox.ada", "NGN", amount) }, enabled = !state.loading) { Text("Record sandbox receive") }
}

@Composable
private fun ActivityScreen(state: UiState, viewModel: ApexViewModel) {
    Text("Activity", style = MaterialTheme.typography.headlineSmall)
    Button(onClick = viewModel::loadStatement) { Text("Download statement") }
    if (state.statement.isNotBlank()) Text(state.statement.take(400))
    state.activity.forEach { row ->
        Text("${row.type} ${row.display} ${row.currency} · ${row.description}")
    }
}

@Composable
private fun QuotesScreen(state: UiState) {
    Text("Indicative quotes", style = MaterialTheme.typography.headlineSmall)
    Text("Rates are for display only and are not executable.")
    Text(state.quotes.ifBlank { "No quotes loaded yet." })
}

@Composable
private fun MoreScreen(viewModel: ApexViewModel) {
    Text("Not available", style = MaterialTheme.typography.headlineSmall)
    listOf("Loans", "Buy now, pay later", "CBDC wallets", "DeFi / staking", "Cheque deposits", "Gift cards").forEach {
        Text("$it: not available")
    }
    Spacer(Modifier.height(12.dp))
    Text("This app does not claim AES-256 vaulting, MFA, quantum security, AML screening, or live KYC.")
    Button(onClick = viewModel::signOut) { Text("Disconnect this device") }
}
